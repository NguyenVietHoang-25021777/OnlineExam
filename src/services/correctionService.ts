import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import type { Examination, Question } from '../types';
import type {
  CorrectionSaveResult,
  CorrectionViewMode,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction';
import {
  buildCorrectionWorkspaceId,
  computeQuestionStemFingerprint,
  hydrateQuestionAnnotation,
  isValidFirestoreDocId,
  MAX_TOTAL_STROKES_PER_QUESTION,
  resolveStableQuestionKeysForExam,
  toAnnotationDocId,
  VALID_PAPER_STYLES,
  validateStrokesList,
} from '../utils/correctionWorkspace';
import {
  loadCorrectionSourceExaminationsWithAdapter,
  type RawFirestoreDocRecord,
} from '../utils/correctionExamLoader';

// ============================================================================
// DEDICATED TEACHER-PRIVATE CORRECTION COLLECTIONS
// Never reads: exam_answer_keys, /api/exams/:examId/answer-key, exam_attempts,
// homework_submissions.
// Never writes to: examinations, exam_answer_keys, exam_attempts,
// homework_submissions, questions, or student records.
// ============================================================================

export const CORRECTION_WORKSPACES_COLLECTION = 'exam_correction_workspaces';
export const QUESTION_ANNOTATIONS_SUBCOLLECTION = 'question_annotations';
export const STROKE_CHUNKS_SUBCOLLECTION = 'stroke_chunks';

const SOURCE_EXAMINATIONS_COLLECTION = 'examinations';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefinedDeep(val);
      }
    }
    return cleaned as T;
  }
  return value;
}

function classifyFirestoreError(err: unknown): {
  message: string;
  code: CorrectionSaveResult['code'];
  retryable: boolean;
} {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || 'Unknown storage error');

  if (
    rawCode.includes('permission-denied') ||
    rawMessage.toLowerCase().includes('missing or insufficient permissions')
  ) {
    return {
      message: 'Bạn không có quyền truy cập hoặc lưu vào không gian chữa đề này.',
      code: 'permission_denied',
      retryable: false,
    };
  }
  if (
    rawCode.includes('invalid-argument') ||
    rawMessage.toLowerCase().includes('exceeds the maximum allowed size')
  ) {
    return {
      message: 'Dữ liệu chú thích vượt giới hạn lưu trữ an toàn.',
      code: 'payload_too_large',
      retryable: false,
    };
  }
  return {
    message: rawMessage || 'Không thể lưu dữ liệu lúc này. Vui lòng thử lại.',
    code: 'network_or_storage',
    retryable: true,
  };
}

function requireSignedInUid(): string {
  const uid = auth.currentUser?.uid?.trim();
  if (!uid) {
    const err = new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.') as Error & {
      code?: string;
    };
    err.code = 'unauthenticated';
    throw err;
  }
  return uid;
}

// ============================================================================
// 1. READ-ONLY SOURCE EXAMINATIONS (EXPLICIT ALLOWLIST, NO ANSWER KEY READS)
// ============================================================================

/**
 * Verifies administrator status against the authoritative `/admins/{uid}` document
 * used by Firestore Rules `isAdmin()`. Existing rules (`match /admins/{adminId}`)
 * explicitly permit `allow get: if isAdmin() || isOwner(adminId);`.
 */
async function verifyFirestoreAdminDocument(uid: string): Promise<boolean> {
  const cleanUid = uid.trim();
  if (!cleanUid) return false;
  const adminSnap = await getDoc(doc(db, 'admins', cleanUid));
  return adminSnap.exists();
}

/**
 * Fetches existing examinations directly from `/examinations` as read-only sources
 * for the "Chữa đề" workspace.
 *
 * Security & ownership guarantees:
 * - Always defaults to the owner-scoped query `where('teacherId', '==', authenticatedUid)`.
 * - NEVER executes an unfiltered `/examinations` query solely because client-side React
 *   `isAdmin` is true (`PRIMARY_TEACHER_EMAIL`, `/users/{uid}.role`, etc. are not trusted).
 * - Only runs an unfiltered admin query after independently verifying `/admins/{uid}` exists;
 *   if verification fails, returns false, or the admin query returns `permission-denied`,
 *   safely falls back to `where('teacherId', '==', authenticatedUid)`.
 * - Never fetches `/exam_answer_keys`, `/api/exams/:examId/answer-key`,
 *   `/exam_attempts`, or `/homework_submissions`.
 * - Maps every Firestore document through the explicit allowlist sanitizer
 *   `sanitizeExaminationForCorrection()` so no answer keys, explanations, rubrics,
 *   scores, student IDs, or unexpected legacy fields can leak into the workspace.
 */
export async function fetchCorrectionSourceExaminations(
  requestAdminScope: boolean = false
): Promise<Examination[]> {
  const uid = requireSignedInUid();
  const examsCol = collection(db, SOURCE_EXAMINATIONS_COLLECTION);

  const result = await loadCorrectionSourceExaminationsWithAdapter(uid, requestAdminScope, {
    verifyFirestoreAdminDoc: verifyFirestoreAdminDocument,
    queryOwnedExaminations: async (ownerUid: string): Promise<RawFirestoreDocRecord[]> => {
      const ownedQuery = query(examsCol, where('teacherId', '==', ownerUid));
      const snapshot = await getDocs(ownedQuery);
      return snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        data: docSnap.data() as Record<string, unknown>,
      }));
    },
    queryAllExaminations: async (): Promise<RawFirestoreDocRecord[]> => {
      const snapshot = await getDocs(examsCol);
      return snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        data: docSnap.data() as Record<string, unknown>,
      }));
    },
  });

  return result.examinations;
}

// ============================================================================
// 2. WORKSPACE METADATA LIFECYCLE
// ============================================================================

/**
 * Fetches the currently signed-in teacher's private correction workspaces.
 */
export async function fetchTeacherCorrectionWorkspaces(): Promise<ExamCorrectionWorkspace[]> {
  const uid = requireSignedInUid();
  const q = query(
    collection(db, CORRECTION_WORKSPACES_COLLECTION),
    where('teacherId', '==', uid)
  );
  const snapshot = await getDocs(q);
  const list = snapshot.docs.map((docSnap) => {
    const raw = docSnap.data() as Partial<ExamCorrectionWorkspace>;
    return {
      ...(raw as ExamCorrectionWorkspace),
      id: docSnap.id,
      autoExpandEnabled:
        typeof raw.autoExpandEnabled === 'boolean' ? raw.autoExpandEnabled : true,
    };
  });
  return list.sort((a, b) => {
    const aTime = Date.parse(a.updatedAt || a.createdAt || '') || 0;
    const bTime = Date.parse(b.updatedAt || b.createdAt || '') || 0;
    return bTime - aTime;
  });
}

/**
 * Opens an existing correction workspace for `(currentTeacher, exam.id, sessionKey)`
 * or creates a new private workspace document if one does not yet exist.
 *
 * Non-destructive: opening an existing workspace never overwrites saved settings or annotations.
 */
export async function loadOrCreateCorrectionWorkspace(
  exam: Examination,
  sessionKey: string = 'default'
): Promise<CorrectionSaveResult<ExamCorrectionWorkspace>> {
  try {
    const uid = requireSignedInUid();
    const cleanSession = (sessionKey || 'default').trim() || 'default';
    const workspaceId = buildCorrectionWorkspaceId(uid, exam.id, cleanSession);

    if (!isValidFirestoreDocId(workspaceId)) {
      return {
        ok: false,
        error: 'Mã không gian chữa đề không hợp lệ.',
        retryable: false,
        code: 'validation_error',
      };
    }

    const wsRef = doc(db, CORRECTION_WORKSPACES_COLLECTION, workspaceId);
    const existingSnap = await getDoc(wsRef);
    if (existingSnap.exists()) {
      const rawExisting = existingSnap.data() as Partial<ExamCorrectionWorkspace>;
      const existing: ExamCorrectionWorkspace = {
        ...(rawExisting as ExamCorrectionWorkspace),
        id: existingSnap.id,
        autoExpandEnabled:
          typeof rawExisting.autoExpandEnabled === 'boolean'
            ? rawExisting.autoExpandEnabled
            : true,
      };
      return { ok: true, data: existing, retryable: false };
    }

    const now = new Date().toISOString();
    const sourceQuestions = Array.isArray(exam.questions) ? exam.questions : [];
    const sourceQuestionKeys = resolveStableQuestionKeysForExam(sourceQuestions);

    const newWorkspace: ExamCorrectionWorkspace = stripUndefinedDeep({
      id: workspaceId,
      teacherId: uid,
      examId: exam.id,
      sessionKey: cleanSession,
      examTitleSnapshot: (exam.title || 'Đề thi chưa đặt tên').slice(0, 500),
      subjectId: exam.subjectId || 'unknown',
      subjectName: (exam.subjectName || 'Môn học').slice(0, 200),
      ...(exam.updatedAt ? { sourceExamUpdatedAt: exam.updatedAt } : {}),
      sourceQuestionCount: sourceQuestions.length,
      sourceQuestionKeys,
      viewMode: 'focus' as CorrectionViewMode,
      defaultPaperStyle: 'blank' as PaperBackgroundStyle,
      autoExpandEnabled: true,
      palmRejectionEnabled: false,
      zoomLevel: 1,
      ...(sourceQuestionKeys[0] ? { activeQuestionKey: sourceQuestionKeys[0] } : {}),
      questionSummaries: {},
      schemaVersion: 1 as const,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(wsRef, newWorkspace);
    return { ok: true, data: newWorkspace, retryable: false };
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: classified.retryable,
      code: classified.code,
    };
  }
}

export type CorrectionWorkspaceSettingsPatch = Partial<{
  viewMode: CorrectionViewMode;
  defaultPaperStyle: PaperBackgroundStyle;
  autoExpandEnabled: boolean;
  palmRejectionEnabled: boolean;
  zoomLevel: number;
  activeQuestionKey: string;
  sessionLabel: string;
}>;

/**
 * Persists lightweight workspace UI preferences (e.g. Mode A/B toggle, active question).
 */
export async function updateCorrectionWorkspaceSettings(
  workspaceId: string,
  patch: CorrectionWorkspaceSettingsPatch
): Promise<CorrectionSaveResult> {
  try {
    requireSignedInUid();
    if (!isValidFirestoreDocId(workspaceId)) {
      return {
        ok: false,
        error: 'Mã không gian chữa đề không hợp lệ.',
        retryable: false,
        code: 'validation_error',
      };
    }

    const sanitized: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (patch.viewMode !== undefined) {
      if (patch.viewMode !== 'focus' && patch.viewMode !== 'notebook') {
        return {
          ok: false,
          error: 'Chế độ hiển thị không hợp lệ.',
          retryable: false,
          code: 'validation_error',
        };
      }
      sanitized.viewMode = patch.viewMode;
    }

    if (patch.defaultPaperStyle !== undefined) {
      if (!VALID_PAPER_STYLES.has(patch.defaultPaperStyle)) {
        return {
          ok: false,
          error: 'Kiểu giấy không hợp lệ.',
          retryable: false,
          code: 'validation_error',
        };
      }
      sanitized.defaultPaperStyle = patch.defaultPaperStyle;
    }

    if (typeof patch.autoExpandEnabled === 'boolean') {
      sanitized.autoExpandEnabled = patch.autoExpandEnabled;
    }

    if (typeof patch.palmRejectionEnabled === 'boolean') {
      sanitized.palmRejectionEnabled = patch.palmRejectionEnabled;
    }

    if (patch.zoomLevel !== undefined) {
      if (!Number.isFinite(patch.zoomLevel) || patch.zoomLevel < 0.25 || patch.zoomLevel > 4) {
        return {
          ok: false,
          error: 'Mức thu phóng nằm ngoài giới hạn cho phép.',
          retryable: false,
          code: 'validation_error',
        };
      }
      sanitized.zoomLevel = Number(patch.zoomLevel.toFixed(3));
    }

    if (typeof patch.activeQuestionKey === 'string' && patch.activeQuestionKey.trim()) {
      sanitized.activeQuestionKey = patch.activeQuestionKey.trim().slice(0, 200);
    }

    if (typeof patch.sessionLabel === 'string') {
      sanitized.sessionLabel = patch.sessionLabel.trim().slice(0, 200);
    }

    await updateDoc(doc(db, CORRECTION_WORKSPACES_COLLECTION, workspaceId), sanitized);
    return { ok: true, retryable: false };
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: classified.retryable,
      code: classified.code,
    };
  }
}

/**
 * Updates the workspace's snapshot metadata (`examTitleSnapshot`, `sourceQuestionKeys`,
 * `sourceExamUpdatedAt`) when the teacher explicitly acknowledges source exam changes.
 * Never modifies or deletes any saved `question_annotations` documents or the source exam.
 */
export async function syncWorkspaceSourceSnapshot(
  workspace: ExamCorrectionWorkspace,
  exam: Examination
): Promise<CorrectionSaveResult<ExamCorrectionWorkspace>> {
  try {
    requireSignedInUid();
    const sourceQuestions = Array.isArray(exam.questions) ? exam.questions : [];
    const sourceQuestionKeys = resolveStableQuestionKeysForExam(sourceQuestions);
    const updatedAt = new Date().toISOString();

    const patch: Record<string, unknown> = {
      examTitleSnapshot: (exam.title || workspace.examTitleSnapshot || 'Đề thi').slice(0, 500),
      subjectId: exam.subjectId || workspace.subjectId,
      subjectName: (exam.subjectName || workspace.subjectName || 'Môn học').slice(0, 200),
      sourceQuestionCount: sourceQuestions.length,
      sourceQuestionKeys,
      updatedAt,
    };
    if (exam.updatedAt) {
      patch.sourceExamUpdatedAt = exam.updatedAt;
    }

    await updateDoc(doc(db, CORRECTION_WORKSPACES_COLLECTION, workspace.id), patch);

    return {
      ok: true,
      data: {
        ...workspace,
        ...(patch as Partial<ExamCorrectionWorkspace>),
      },
      retryable: false,
    };
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: classified.retryable,
      code: classified.code,
    };
  }
}

// ============================================================================
// 3. PER-QUESTION ANNOTATION LOADING & SERVER-AUTHORITATIVE PERSISTENCE
// ============================================================================

async function requireAuthBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.uid) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }
  return user.getIdToken();
}

async function listStrokeChunksClientRead(
  workspaceId: string,
  questionDocId: string
): Promise<StrokeChunkDoc[]> {
  const chunksCol = collection(
    db,
    CORRECTION_WORKSPACES_COLLECTION,
    workspaceId,
    QUESTION_ANNOTATIONS_SUBCOLLECTION,
    questionDocId,
    STROKE_CHUNKS_SUBCOLLECTION
  );
  const snap = await getDocs(chunksCol);
  return snap.docs.map((cDoc) => ({
    ...(cDoc.data() as StrokeChunkDoc),
    id: cDoc.id,
  }));
}

/**
 * Loads all saved per-question annotations (plus active-generation overflow stroke chunks)
 * for a workspace, indexed strictly by stable `questionKey`.
 * Direct Firestore reads remain strictly owner-teacher/admin scoped in Firestore Rules.
 */
export async function loadWorkspaceQuestionAnnotations(
  workspaceId: string
): Promise<Record<string, HydratedQuestionAnnotation>> {
  requireSignedInUid();
  if (!isValidFirestoreDocId(workspaceId)) return {};

  const annotationsCol = collection(
    db,
    CORRECTION_WORKSPACES_COLLECTION,
    workspaceId,
    QUESTION_ANNOTATIONS_SUBCOLLECTION
  );
  const snap = await getDocs(annotationsCol);

  const hydratedEntries = await Promise.all(
    snap.docs.map(async (docSnap) => {
      const annDoc = {
        ...(docSnap.data() as QuestionAnnotationDoc),
        id: docSnap.id,
      };
      let chunks: StrokeChunkDoc[] = [];
      if (annDoc.overflowChunkCount > 0) {
        chunks = await listStrokeChunksClientRead(workspaceId, docSnap.id);
      }
      return hydrateQuestionAnnotation(annDoc, chunks);
    })
  );

  const byKey: Record<string, HydratedQuestionAnnotation> = {};
  for (const hydrated of hydratedEntries) {
    if (hydrated.questionKey) {
      byKey[hydrated.questionKey] = hydrated;
    }
  }
  return byKey;
}

export interface SaveQuestionAnnotationParams {
  workspaceId: string;
  examId: string;
  questionKey: string;
  sourceQuestion?: Partial<Question>;
  sourceQuestionId?: string;
  strokes: InkStroke[];
  areaHeightPx?: number;
  minHeightPx?: number;
  paperStyle?: PaperBackgroundStyle;
}

/**
 * Persists a single question's independent annotation record through the server-authoritative
 * validation and persistence endpoint (`POST /api/correction/workspaces/:workspaceId/annotations/:questionDocId`).
 *
 * Security guarantees:
 * - Fast client pre-flight validation avoids wasting bandwidth on malformed local state.
 * - Authoritative server validates EVERY stroke (0..N-1), EVERY point triple, ownership,
 *   and byte limits before executing copy-on-write chunk generation + atomic commit.
 * - Fail-closed: NEVER falls back to direct unvalidated client Firestore writes.
 */
export async function saveQuestionAnnotationSafe(
  params: SaveQuestionAnnotationParams
): Promise<CorrectionSaveResult<HydratedQuestionAnnotation>> {
  let token: string;
  try {
    token = await requireAuthBearerToken();
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: false,
      code: 'permission_denied',
    };
  }

  if (!isValidFirestoreDocId(params.workspaceId) || !params.questionKey?.trim()) {
    return {
      ok: false,
      error: 'Thiếu mã không gian chữa đề hoặc mã câu hỏi ổn định.',
      retryable: false,
      code: 'validation_error',
    };
  }

  if (!Array.isArray(params.strokes) || params.strokes.length > MAX_TOTAL_STROKES_PER_QUESTION) {
    return {
      ok: false,
      error: `Số lượng nét vẽ vượt giới hạn an toàn (${MAX_TOTAL_STROKES_PER_QUESTION} nét).`,
      retryable: false,
      code: 'payload_too_large',
    };
  }

  const preflight = validateStrokesList(params.strokes);
  if (!preflight.valid) {
    return {
      ok: false,
      error: preflight.errors[0] || 'Dữ liệu nét vẽ không hợp lệ.',
      retryable: false,
      code: 'validation_error',
    };
  }

  let questionDocId: string;
  try {
    questionDocId = toAnnotationDocId(params.questionKey);
  } catch {
    return {
      ok: false,
      error: 'Mã định danh ổn định của câu hỏi không hợp lệ.',
      retryable: false,
      code: 'validation_error',
    };
  }

  const resolvedSourceQuestionId = (
    params.sourceQuestionId ||
    params.sourceQuestion?.id ||
    params.sourceQuestion?.questionId ||
    params.questionKey
  )
    .trim()
    .slice(0, 200);

  const stemFingerprint = params.sourceQuestion
    ? computeQuestionStemFingerprint(params.sourceQuestion)
    : undefined;

  const requestBody: Record<string, unknown> = stripUndefinedDeep({
    examId: params.examId,
    questionKey: params.questionKey.trim(),
    sourceQuestionId: resolvedSourceQuestionId,
    ...(stemFingerprint ? { questionStemFingerprint: stemFingerprint } : {}),
    strokes: params.strokes,
    ...(params.areaHeightPx !== undefined ? { areaHeightPx: params.areaHeightPx } : {}),
    ...(params.minHeightPx !== undefined ? { minHeightPx: params.minHeightPx } : {}),
    ...(params.paperStyle && VALID_PAPER_STYLES.has(params.paperStyle)
      ? { paperStyle: params.paperStyle }
      : {}),
  });

  try {
    const resp = await fetch(
      `/api/correction/workspaces/${encodeURIComponent(params.workspaceId)}/annotations/${encodeURIComponent(questionDocId)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      }
    );

    const parsed = (await resp.json().catch(() => null)) as
      | (CorrectionSaveResult<HydratedQuestionAnnotation> & { error?: string })
      | null;

    if (resp.ok && parsed?.ok) {
      return {
        ok: true,
        data: parsed.data,
        ...(parsed.warnings && parsed.warnings.length > 0 ? { warnings: parsed.warnings } : {}),
        ...(parsed.staleCleanupFailed ? { staleCleanupFailed: true } : {}),
        retryable: false,
      };
    }

    const fallbackCode: CorrectionSaveResult['code'] =
      resp.status === 413
        ? 'payload_too_large'
        : resp.status === 400
        ? 'validation_error'
        : resp.status === 401 || resp.status === 403
        ? 'permission_denied'
        : 'network_or_storage';

    const retryable =
      parsed?.retryable !== undefined
        ? Boolean(parsed.retryable)
        : resp.status >= 500 || resp.status === 429;

    return {
      ok: false,
      error:
        parsed?.error ||
        (resp.status === 401 || resp.status === 403
          ? 'Bạn không có quyền truy cập hoặc lưu vào không gian chữa đề này.'
          : 'Không thể lưu dữ liệu bài chữa đề lúc này. Vui lòng thử lại.'),
      code: parsed?.code || fallbackCode,
      retryable,
    };
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: true,
      code: 'network_or_storage',
    };
  }
}

/**
 * Deletes a teacher-private correction workspace along with its per-question annotations
 * and any overflow stroke chunks through the server-authoritative cascade-delete endpoint.
 * Never touches the source examination.
 */
export async function deleteCorrectionWorkspace(
  workspaceId: string
): Promise<CorrectionSaveResult> {
  if (!isValidFirestoreDocId(workspaceId)) {
    return {
      ok: false,
      error: 'Mã không gian chữa đề không hợp lệ.',
      retryable: false,
      code: 'validation_error',
    };
  }

  let token: string;
  try {
    token = await requireAuthBearerToken();
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: false,
      code: 'permission_denied',
    };
  }

  try {
    const resp = await fetch(
      `/api/correction/workspaces/${encodeURIComponent(workspaceId)}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const parsed = (await resp.json().catch(() => null)) as
      | (CorrectionSaveResult & { error?: string })
      | null;

    if (resp.ok && parsed?.ok) {
      return { ok: true, retryable: false };
    }

    return {
      ok: false,
      error:
        parsed?.error ||
        (resp.status === 401 || resp.status === 403
          ? 'Bạn không có quyền xóa không gian chữa đề này.'
          : 'Không thể xóa không gian chữa đề lúc này. Vui lòng thử lại.'),
      code:
        parsed?.code ||
        (resp.status === 401 || resp.status === 403 ? 'permission_denied' : 'network_or_storage'),
      retryable: resp.status >= 500 || resp.status === 429,
    };
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: true,
      code: 'network_or_storage',
    };
  }
}
