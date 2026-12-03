/**
 * Authoritative exam-attempt persistence, merge, and RBAC policy helpers (SEC-005).
 *
 * Supports durable server-authoritative storage in:
 *  1. Supabase Private Storage (`private/exam-attempts/{examId}/{attemptId}.json`) — requires ONLY
 *     existing server-side SUPABASE_URL + SUPABASE_SECRET_KEY (no Firebase Service Account required).
 *  2. Optional Firebase Service Account Firestore Admin write (`FIREBASE_SERVICE_ACCOUNT_JSON`).
 *
 * Strictly fail-closed: if no trusted server storage backend is configured or if durable persistence
 * fails, finalization returns HTTP 503 with zero client-side score fallback and zero secret leakage.
 */
import type { AuthContext, PolicyDecision } from './serverAuthPolicy.js';
import { isValidAttemptIdFormat } from './serverAuthPolicy.js';

export type AuthoritativePersistenceBackend = 'supabase' | 'firestore' | 'supabase+firestore';

export interface AuthoritativeAttemptRecord {
  id: string;
  examId: string;
  studentId?: string;
  studentUid?: string;
  userId?: string;
  teacherId?: string;
  status?: string;
  score?: number;
  totalScore?: number;
  maxScore?: number;
  serverPersisted?: boolean;
  persistenceBackend?: AuthoritativePersistenceBackend;
  gradedAt?: string;
  submitTime?: string;
  submittedAt?: string;
  updatedAt?: string;
  createdAt?: string;
  [key: string]: any;
}

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9_-]{2,128}$/;

export function isValidSafeStorageId(id?: string | null): boolean {
  return typeof id === 'string' && SAFE_SEGMENT_RE.test(id);
}

/**
 * Returns the server-only Supabase private storage path for an authoritative exam attempt.
 * Because this path starts with `private/`, all client download/delete endpoints strictly deny it.
 */
export function getSupabaseAttemptObjectPath(examId: string, attemptId: string): string | null {
  if (!isValidSafeStorageId(examId) || !isValidAttemptIdFormat(attemptId)) {
    return null;
  }
  return `private/exam-attempts/${examId}/${attemptId}.json`;
}

export function isTerminalAttemptStatus(status?: string | null): boolean {
  return status === 'submitted' || status === 'graded' || status === 'timeout';
}

function getAttemptFreshnessMs(a: AuthoritativeAttemptRecord): number {
  const candidates = [a.gradedAt, a.updatedAt, a.submitTime, a.submittedAt, a.createdAt];
  let maxMs = 0;
  for (const ts of candidates) {
    if (typeof ts === 'string' && ts) {
      const ms = Date.parse(ts);
      if (Number.isFinite(ms) && ms > maxMs) {
        maxMs = ms;
      }
    }
  }
  return maxMs;
}

/**
 * Deterministically merges Firestore attempts (active `in_progress` drafts + historical legacy attempts)
 * with authoritative server/Supabase attempts.
 *
 * Precedence for the same `attempt.id`:
 *  1. Terminal/authoritative server attempt (`serverPersisted === true` or completed status) ALWAYS wins
 *     over a stale `in_progress` Firestore draft.
 *  2. If both records are terminal, the one with newer `gradedAt`/`updatedAt` (tie-break: `serverPersisted === true`) wins.
 *  3. Unique attempts from both sources are preserved so no historical production data is ever lost.
 */
export function mergeAuthoritativeAttempts<T extends AuthoritativeAttemptRecord>(
  firestoreAttempts: T[],
  serverAttempts: T[]
): T[] {
  const byId = new Map<string, T>();

  for (const fsAtt of firestoreAttempts || []) {
    if (fsAtt && fsAtt.id) {
      byId.set(fsAtt.id, fsAtt);
    }
  }

  for (const srvAtt of serverAttempts || []) {
    if (!srvAtt || !srvAtt.id) continue;
    const existing = byId.get(srvAtt.id);
    if (!existing) {
      byId.set(srvAtt.id, srvAtt);
      continue;
    }

    const existingTerminal = isTerminalAttemptStatus(existing.status);
    const serverTerminal = isTerminalAttemptStatus(srvAtt.status);

    // Authoritative finalized attempt ALWAYS supersedes stale in_progress Firestore draft
    if (serverTerminal && !existingTerminal) {
      byId.set(srvAtt.id, {
        ...existing,
        ...srvAtt,
        // Preserve start/randomization fields if server record lacked any optional UI metadata
        randomizedQuestionIds:
          Array.isArray(srvAtt.randomizedQuestionIds) && srvAtt.randomizedQuestionIds.length > 0
            ? srvAtt.randomizedQuestionIds
            : existing.randomizedQuestionIds,
        randomizedOptionsMap: srvAtt.randomizedOptionsMap || existing.randomizedOptionsMap,
      });
      continue;
    }

    // Never let an in_progress draft overwrite an already finalized attempt
    if (existingTerminal && !serverTerminal) {
      continue;
    }

    // Both terminal (e.g., teacher manually graded) or both in_progress -> pick newest (server wins ties)
    const srvMs = getAttemptFreshnessMs(srvAtt);
    const existingMs = getAttemptFreshnessMs(existing);
    const serverWins =
      srvMs > existingMs ||
      (srvMs === existingMs && (srvAtt.serverPersisted === true || existing.serverPersisted !== true));
    if (serverWins) {
      byId.set(srvAtt.id, { ...existing, ...srvAtt });
    }
  }

  return Array.from(byId.values());
}

export function attemptOwnedByStudent(
  attempt: AuthoritativeAttemptRecord,
  uid: string
): boolean {
  if (!attempt || !uid) return false;
  return (
    attempt.studentUid === uid ||
    attempt.studentId === uid ||
    attempt.userId === uid
  );
}

/**
 * Least-privilege RBAC filter for returning authoritative exam attempts from backend read APIs.
 */
export function filterAttemptsForCaller<T extends AuthoritativeAttemptRecord>(
  attempts: T[],
  caller: AuthContext | null,
  ownedExamIds?: Set<string>
): T[] {
  if (!caller || !caller.uid) return [];
  if (caller.role === 'admin') return [...attempts];
  if (caller.role === 'teacher') {
    return attempts.filter(
      (a) =>
        a &&
        (a.teacherId === caller.uid ||
          (ownedExamIds && a.examId && ownedExamIds.has(a.examId)))
    );
  }
  // Student: strictly own attempts only
  return attempts.filter((a) => attemptOwnedByStudent(a, caller.uid));
}

/**
 * Authorizes a teacher/admin manual grade update on an exam attempt (essay / review grading).
 */
export function authorizeTeacherManualGrade(params: {
  caller: AuthContext | null;
  attemptTeacherId?: string | null;
  examTeacherId?: string | null;
}): PolicyDecision {
  const { caller, attemptTeacherId, examTeacherId } = params;
  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      error: 'Yêu cầu đăng nhập tài khoản giáo viên hoặc quản trị viên để chấm điểm.',
    };
  }
  if (caller.role !== 'teacher' && caller.role !== 'admin') {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Truy cập bị từ chối: Học sinh không có quyền chấm hoặc chỉnh sửa điểm bài thi.',
    };
  }
  if (caller.role === 'admin') {
    return { allowed: true, statusCode: 200 };
  }
  const resolvedOwner = examTeacherId || attemptTeacherId || '';
  if (resolvedOwner && resolvedOwner !== caller.uid) {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Truy cập bị từ chối: Bạn chỉ có thể chấm điểm bài làm thuộc kỳ thi do mình phụ trách.',
    };
  }
  return { allowed: true, statusCode: 200 };
}

export interface UnifiedPersistResult {
  ok: boolean;
  statusCode: number;
  serverPersisted: boolean;
  persistenceBackend?: AuthoritativePersistenceBackend;
  reasonCode?: string;
  error?: string;
}

/**
 * Unified fail-closed persistence coordinator for finalized exam attempts.
 *
 * Uses Supabase Private Storage (`SUPABASE_URL` + `SUPABASE_SECRET_KEY`) as primary durable
 * server-authoritative store (works without Firebase Service Account), and optionally also
 * persists to Firestore via Firebase Service Account when configured.
 *
 * Never falls back to client-side score writes and never exposes any secrets or tokens.
 */
export async function persistFinalizedAttemptUnified(params: {
  examId: string;
  attemptId: string;
  finalizedAttempt: AuthoritativeAttemptRecord;
  supabaseConfigured: boolean;
  persistToSupabase?: (
    objectPath: string,
    payload: AuthoritativeAttemptRecord
  ) => Promise<{ persisted: boolean; error?: string }>;
  firestoreConfigured?: boolean;
  firestoreUpsertFn?: (
    collectionName: string,
    docId: string,
    data: Record<string, unknown>
  ) => Promise<{ persisted: boolean; statusCode?: number; error?: string; reasonCode?: string }>;
}): Promise<UnifiedPersistResult> {
  const {
    examId,
    attemptId,
    finalizedAttempt,
    supabaseConfigured,
    persistToSupabase,
    firestoreConfigured = false,
    firestoreUpsertFn,
  } = params;

  const objectPath = getSupabaseAttemptObjectPath(examId, attemptId);
  if (!objectPath) {
    return {
      ok: false,
      statusCode: 400,
      serverPersisted: false,
      reasonCode: 'INVALID_ATTEMPT_PATH',
      error: 'Mã kỳ thi hoặc mã lượt làm bài không hợp lệ.',
    };
  }

  const hasFirestoreBackend = Boolean(firestoreConfigured && firestoreUpsertFn);
  if (!supabaseConfigured && !hasFirestoreBackend) {
    return {
      ok: false,
      statusCode: 503,
      serverPersisted: false,
      reasonCode: 'SERVER_GRADING_PERSISTENCE_UNAVAILABLE',
      error:
        'Máy chủ chấm điểm chưa được cấu hình kho lưu trữ bảo mật (Supabase hoặc Firebase Server). Bài làm của bạn vẫn được giữ nguyên — vui lòng liên hệ quản trị viên.',
    };
  }

  let supabasePersisted = false;
  let firestorePersisted = false;

  if (supabaseConfigured && persistToSupabase) {
    try {
      const supaRes = await persistToSupabase(objectPath, {
        ...finalizedAttempt,
        serverPersisted: true,
        persistenceBackend: hasFirestoreBackend ? 'supabase+firestore' : 'supabase',
      });
      supabasePersisted = supaRes.persisted === true;
    } catch {
      supabasePersisted = false;
    }
  }

  if (hasFirestoreBackend && firestoreUpsertFn) {
    try {
      const fsRes = await firestoreUpsertFn(
        'exam_attempts',
        attemptId,
        {
          ...finalizedAttempt,
          serverPersisted: true,
          persistenceBackend: supabasePersisted ? 'supabase+firestore' : 'firestore',
        }
      );
      firestorePersisted = fsRes.persisted === true;
    } catch {
      firestorePersisted = false;
    }
  }

  if (!supabasePersisted && !firestorePersisted) {
    return {
      ok: false,
      statusCode: 503,
      serverPersisted: false,
      reasonCode: 'SERVER_GRADING_PERSISTENCE_FAILED',
      error:
        'Không thể lưu kết quả chấm điểm lên kho lưu trữ bảo mật của máy chủ. Bài làm của bạn vẫn được giữ nguyên — vui lòng thử nộp lại sau giây lát.',
    };
  }

  const persistenceBackend: AuthoritativePersistenceBackend =
    supabasePersisted && firestorePersisted
      ? 'supabase+firestore'
      : supabasePersisted
      ? 'supabase'
      : 'firestore';

  return {
    ok: true,
    statusCode: 200,
    serverPersisted: true,
    persistenceBackend,
  };
}
