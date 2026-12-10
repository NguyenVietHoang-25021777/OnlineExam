import {
  collection,
  deleteDoc,
  doc,
  type Firestore,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import type { Examination, Question } from '../types';
import type {
  CorrectionQuestionSummary,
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
  hydrateQuestionAnnotation,
  isValidFirestoreDocId,
  resolveStableQuestionKeysForExam,
  toAnnotationDocId,
  VALID_PAPER_STYLES,
} from '../utils/correctionWorkspace';
import {
  type AtomicCommitResult,
  classifyCorrectionPersistenceError,
  type CorrectionPersistenceAdapter,
  CorrectionRevisionConflictError,
  persistQuestionAnnotationWithAdapter,
} from '../utils/correctionPersistence';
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
    // Use an owner-scoped list query rather than direct getDoc() on a potentially non-existent
    // workspace document: Firestore Rules deny `resource.data.teacherId == request.auth.uid`
    // when `resource == null`, which would otherwise throw permission-denied before setDoc().
    const ownedWorkspacesQuery = query(
      collection(db, CORRECTION_WORKSPACES_COLLECTION),
      where('teacherId', '==', uid)
    );
    const ownedSnap = await getDocs(ownedWorkspacesQuery);
    const existingSnap = ownedSnap.docs.find((docSnap) => docSnap.id === workspaceId);
    if (existingSnap) {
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
    const sourceQuestionKeys = resolveStableQuestionKeysForExam(sourceQuestions).slice(0, 300);
    const safeTitle = (exam.title || '').trim().slice(0, 500) || 'Đề thi chưa đặt tên';
    const safeSubjectId = (exam.subjectId || '').trim().slice(0, 128) || 'unknown';
    const safeSubjectName = (exam.subjectName || '').trim().slice(0, 200) || 'Môn học';
    const safeSourceUpdatedAt =
      typeof exam.updatedAt === 'string' && exam.updatedAt.trim()
        ? exam.updatedAt.trim().slice(0, 64)
        : undefined;
    const safeActiveKey =
      sourceQuestionKeys[0] && sourceQuestionKeys[0].trim()
        ? sourceQuestionKeys[0].trim().slice(0, 200)
        : undefined;

    const newWorkspace: ExamCorrectionWorkspace = stripUndefinedDeep({
      id: workspaceId,
      teacherId: uid,
      examId: exam.id,
      sessionKey: cleanSession.slice(0, 64),
      examTitleSnapshot: safeTitle,
      subjectId: safeSubjectId,
      subjectName: safeSubjectName,
      ...(safeSourceUpdatedAt ? { sourceExamUpdatedAt: safeSourceUpdatedAt } : {}),
      sourceQuestionCount: Math.min(sourceQuestions.length, 300),
      sourceQuestionKeys,
      viewMode: 'focus' as CorrectionViewMode,
      defaultPaperStyle: 'lined' as PaperBackgroundStyle,
      autoExpandEnabled: true,
      palmRejectionEnabled: false,
      zoomLevel: 1,
      ...(safeActiveKey ? { activeQuestionKey: safeActiveKey } : {}),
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
// 3. PER-QUESTION ANNOTATION LOADING & CLIENT SDK OCC PERSISTENCE (SPARK-SAFE)
// ============================================================================

async function listStrokeChunksClientRead(
  firestoreDb: Firestore,
  workspaceId: string,
  questionDocId: string
): Promise<StrokeChunkDoc[]> {
  const chunksCol = collection(
    firestoreDb,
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
 * Builds a Firebase Client SDK persistence adapter backed directly by Firestore
 * (`setDoc`, `runTransaction`, `getDocs`, `deleteDoc`) + hardened Firestore Security Rules.
 *
 * - Zero Firebase Service Account or Blaze requirement.
 * - Zero stroke payloads sent through Express / Vercel Serverless Functions.
 * - All transaction reads (`question_annotations/{qId}` & `exam_correction_workspaces/{wsId}`)
 *   execute strictly BEFORE any transaction writes, enforcing OCC `revision` matching.
 */
export function createClientFirestoreCorrectionAdapter(
  firestoreDb: Firestore = db
): CorrectionPersistenceAdapter {
  return {
    writeStrokeChunk: async (workspaceId, questionDocId, chunkDoc) => {
      const chunkRef = doc(
        firestoreDb,
        CORRECTION_WORKSPACES_COLLECTION,
        workspaceId,
        QUESTION_ANNOTATIONS_SUBCOLLECTION,
        questionDocId,
        STROKE_CHUNKS_SUBCOLLECTION,
        chunkDoc.id
      );
      await setDoc(chunkRef, stripUndefinedDeep(chunkDoc));
    },

    commitAnnotationAndSummaryAtomic: async (
      workspaceId,
      annotationDoc,
      summary,
      options
    ): Promise<AtomicCommitResult> => {
      return runTransaction(firestoreDb, async (tx) => {
        const wsRef = doc(firestoreDb, CORRECTION_WORKSPACES_COLLECTION, workspaceId);
        const annRef = doc(
          firestoreDb,
          CORRECTION_WORKSPACES_COLLECTION,
          workspaceId,
          QUESTION_ANNOTATIONS_SUBCOLLECTION,
          annotationDoc.id
        );

        // Firestore transaction requirement: read ALL documents before ANY writes.
        const [annSnap, wsSnap] = await Promise.all([tx.get(annRef), tx.get(wsRef)]);

        if (!wsSnap.exists()) {
          const err = new Error('Không tìm thấy không gian chữa đề tương ứng.') as Error & {
            code?: string;
          };
          err.code = 'not-found';
          throw err;
        }

        const wsData = wsSnap.data() as Partial<ExamCorrectionWorkspace>;
        const existingAnn = annSnap.exists()
          ? (annSnap.data() as Partial<QuestionAnnotationDoc>)
          : null;

        const currentRevision =
          existingAnn &&
          typeof existingAnn.revision === 'number' &&
          Number.isInteger(existingAnn.revision) &&
          existingAnn.revision >= 0
            ? existingAnn.revision
            : 0;
        const previousOverflowChunkCount =
          existingAnn && typeof existingAnn.overflowChunkCount === 'number'
            ? Math.max(0, Math.floor(existingAnn.overflowChunkCount))
            : 0;

        // Strict OCC check: NEVER silently overwrite a newer revision from another tab/device.
        if (
          options?.expectedBaseRevision !== undefined &&
          currentRevision !== options.expectedBaseRevision
        ) {
          throw new CorrectionRevisionConflictError(options.expectedBaseRevision, currentRevision);
        }

        const nextRevision = currentRevision + 1;
        // Bind teacherId/examId to the authoritative parent workspace doc so admin edits preserve ownership.
        const authoritativeTeacherId =
          typeof wsData.teacherId === 'string' && wsData.teacherId.trim()
            ? wsData.teacherId.trim()
            : annotationDoc.teacherId;
        const authoritativeExamId =
          typeof wsData.examId === 'string' && wsData.examId.trim()
            ? wsData.examId.trim()
            : annotationDoc.examId;

        const finalAnnotation: QuestionAnnotationDoc = stripUndefinedDeep({
          ...annotationDoc,
          teacherId: authoritativeTeacherId,
          examId: authoritativeExamId,
          revision: nextRevision,
        });

        const finalSummary: CorrectionQuestionSummary = stripUndefinedDeep({
          strokeCount: summary.strokeCount,
          areaHeightPx: summary.areaHeightPx,
          revision: nextRevision,
          updatedAt: finalAnnotation.updatedAt,
        });

        tx.set(annRef, finalAnnotation);
        tx.update(wsRef, {
          [`questionSummaries.${finalAnnotation.id}`]: finalSummary,
          lastUpdatedQuestionDocId: finalAnnotation.id,
          updatedAt: finalAnnotation.updatedAt,
        });

        return {
          committedRevision: nextRevision,
          previousOverflowChunkCount,
        };
      });
    },

    listStrokeChunks: async (workspaceId, questionDocId) => {
      return listStrokeChunksClientRead(firestoreDb, workspaceId, questionDocId);
    },

    deleteStrokeChunk: async (workspaceId, questionDocId, chunkId) => {
      const chunkRef = doc(
        firestoreDb,
        CORRECTION_WORKSPACES_COLLECTION,
        workspaceId,
        QUESTION_ANNOTATIONS_SUBCOLLECTION,
        questionDocId,
        STROKE_CHUNKS_SUBCOLLECTION,
        chunkId
      );
      await deleteDoc(chunkRef);
    },

    classifyError: classifyCorrectionPersistenceError,
  };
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
        chunks = await listStrokeChunksClientRead(db, workspaceId, docSnap.id);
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

/**
 * Loads a single question annotation (and its active-generation overflow stroke chunks if any).
 * Used for lightweight single-question OCC conflict rebase without reloading the whole workspace.
 */
export async function loadSingleQuestionAnnotation(
  workspaceId: string,
  questionKey: string
): Promise<HydratedQuestionAnnotation | null> {
  requireSignedInUid();
  if (!isValidFirestoreDocId(workspaceId) || !questionKey.trim()) return null;

  const questionDocId = toAnnotationDocId(questionKey);
  const annRef = doc(
    db,
    CORRECTION_WORKSPACES_COLLECTION,
    workspaceId,
    QUESTION_ANNOTATIONS_SUBCOLLECTION,
    questionDocId
  );
  const annSnap = await getDoc(annRef);
  if (!annSnap.exists()) return null;

  const annDoc: QuestionAnnotationDoc = {
    ...(annSnap.data() as QuestionAnnotationDoc),
    id: annSnap.id,
  };
  let chunks: StrokeChunkDoc[] = [];
  if (annDoc.overflowChunkCount > 0) {
    chunks = await listStrokeChunksClientRead(db, workspaceId, annSnap.id);
  }
  return hydrateQuestionAnnotation(annDoc, chunks);
}

/**
 * Strictly READ-ONLY loader for students viewing a teacher's published exam correction.
 * - Never creates or updates any workspace or annotation document.
 * - Never reads exam_answer_keys, exam_attempts, or homework_submissions.
 * - Returns `workspace: null` cleanly when the teacher has not created correction notes yet.
 */
export async function loadCorrectionWorkspaceReadOnlyForStudent(
  exam: Examination
): Promise<
  | {
      ok: true;
      workspace: ExamCorrectionWorkspace | null;
      annotations: Record<string, HydratedQuestionAnnotation>;
    }
  | {
      ok: false;
      error: string;
      code: CorrectionSaveResult['code'];
    }
> {
  try {
    requireSignedInUid();
    let workspace: ExamCorrectionWorkspace | null = null;

    // Fast path: direct doc read using the exam's owner teacherId (1 rule read)
    const teacherUid = typeof exam.teacherId === 'string' ? exam.teacherId.trim() : '';
    if (teacherUid) {
      const candidateId = buildCorrectionWorkspaceId(teacherUid, exam.id, 'default');
      if (isValidFirestoreDocId(candidateId)) {
        try {
          const directSnap = await getDoc(doc(db, CORRECTION_WORKSPACES_COLLECTION, candidateId));
          if (directSnap.exists()) {
            const raw = directSnap.data() as Partial<ExamCorrectionWorkspace>;
            workspace = {
              ...(raw as ExamCorrectionWorkspace),
              id: directSnap.id,
              autoExpandEnabled:
                typeof raw.autoExpandEnabled === 'boolean' ? raw.autoExpandEnabled : true,
            };
          }
        } catch (directErr) {
          // If direct get fails (e.g., workspace doesn't exist yet and rules evaluate resource.data),
          // fall through to the examId-scoped query below.
          const msg = directErr instanceof Error ? directErr.message.toLowerCase() : '';
          const code =
            typeof directErr === 'object' && directErr !== null && 'code' in directErr
              ? String((directErr as { code?: unknown }).code || '')
              : '';
          if (!code.includes('permission-denied') && !msg.includes('permission')) {
            throw directErr;
          }
        }
      }
    }

    // Fallback: query by examId (finds workspaces even if created by an admin or custom session)
    if (!workspace) {
      const q = query(
        collection(db, CORRECTION_WORKSPACES_COLLECTION),
        where('examId', '==', exam.id),
        limit(5)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const sortedDocs = snap.docs
          .map((docSnap) => {
            const raw = docSnap.data() as Partial<ExamCorrectionWorkspace>;
            return {
              ...(raw as ExamCorrectionWorkspace),
              id: docSnap.id,
              autoExpandEnabled:
                typeof raw.autoExpandEnabled === 'boolean' ? raw.autoExpandEnabled : true,
            };
          })
          .sort((a, b) => {
            const aTime = Date.parse(a.updatedAt || a.createdAt || '') || 0;
            const bTime = Date.parse(b.updatedAt || b.createdAt || '') || 0;
            return bTime - aTime;
          });
        workspace = sortedDocs[0] || null;
      }
    }

    if (!workspace) {
      return { ok: true, workspace: null, annotations: {} };
    }

    const annotations = await loadWorkspaceQuestionAnnotations(workspace.id);
    return { ok: true, workspace, annotations };
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      code: classified.code,
    };
  }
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
  /** Expected persisted revision before this save (0 for brand-new/legacy annotation). */
  expectedBaseRevision?: number;
  /** Whether the previously loaded annotation had overflow chunks. */
  hadPreviousChunks?: boolean;
}

/**
 * Persists a single question's independent annotation record directly via Firebase Client SDK
 * (`createClientFirestoreCorrectionAdapter`) using copy-on-write immutable chunks + atomic
 * OCC `runTransaction` verified by hardened Firestore Security Rules.
 *
 * Never sends stroke payloads through Express or requires Firebase Service Account / Blaze.
 */
export async function saveQuestionAnnotationSafe(
  params: SaveQuestionAnnotationParams
): Promise<CorrectionSaveResult<HydratedQuestionAnnotation>> {
  let uid: string;
  try {
    uid = requireSignedInUid();
  } catch (err) {
    const classified = classifyFirestoreError(err);
    return {
      ok: false,
      error: classified.message,
      retryable: false,
      code: 'permission_denied',
    };
  }

  const adapter = createClientFirestoreCorrectionAdapter(db);
  return persistQuestionAnnotationWithAdapter(adapter, {
    teacherId: uid,
    workspaceId: params.workspaceId,
    examId: params.examId,
    questionKey: params.questionKey,
    sourceQuestion: params.sourceQuestion,
    sourceQuestionId: params.sourceQuestionId,
    strokes: params.strokes,
    areaHeightPx: params.areaHeightPx,
    minHeightPx: params.minHeightPx,
    paperStyle: params.paperStyle,
    expectedBaseRevision: params.expectedBaseRevision,
    hadPreviousChunks: params.hadPreviousChunks,
  });
}

/**
 * Physical workspace deletion is intentionally locked in Firestore Rules (`allow delete: if false`)
 * under the Client SDK architecture so subcollections (`question_annotations`, `stroke_chunks`)
 * can never be left orphaned without server-side recursive delete credentials.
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

  return {
    ok: false,
    error:
      'Xóa vật lý không gian chữa đề đang bị khóa ở chế độ lưu trực tiếp để tránh để lại dữ liệu mồ côi.',
    code: 'permission_denied',
    retryable: false,
  };
}
