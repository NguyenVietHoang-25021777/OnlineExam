/**
 * Server-authoritative authorization, full-array stroke validation, and fail-closed
 * persistence coordinator for the "Chữa đề" (Exam Solution Workspace) feature.
 *
 * Security boundary:
 * - Firestore Rules deny all direct client create/update/delete writes to
 *   `question_annotations` and `stroke_chunks` (`allow create, update, delete: if false;`),
 *   and prohibit clients from mutating `questionSummaries` on `exam_correction_workspaces`.
 * - Every annotation write and workspace cascade-delete passes through this server boundary,
 *   which validates EVERY stroke (indices 0..N-1), EVERY point triple (x, y, p), EVERY bbox
 *   key/bound, all top-level fields, byte caps, chunk counts, and workspace ownership before
 *   executing copy-on-write generation persistence + atomic parent/summary commits via
 *   trusted Firebase server credentials.
 */
import type {
  CorrectionQuestionSummary,
  CorrectionSaveResult,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction.js';
import type { AuthContext } from './serverAuthPolicy.js';
import {
  DEFAULT_SOLUTION_HEIGHT_PX,
  isValidFirestoreDocId,
  MAX_SOLUTION_HEIGHT_PX,
  MAX_TOTAL_STROKES_PER_QUESTION,
  MIN_SOLUTION_HEIGHT_PX,
  toAnnotationDocId,
  VALID_PAPER_STYLES,
  validateStrokesList,
} from './correctionWorkspace.js';
import {
  type CorrectionPersistenceAdapter,
  persistQuestionAnnotationWithAdapter,
} from './correctionPersistence.js';
import {
  adminCommitFirestoreWrites,
  adminDeleteFirestoreDocumentByPath,
  adminGetFirestoreDocumentByPath,
  adminListFirestoreCollectionByPath,
  adminSetFirestoreDocumentByPath,
  isServerFirestoreAdminConfigured,
} from './firestoreAdminClient.js';

export const CORRECTION_WORKSPACES_COLLECTION = 'exam_correction_workspaces';
export const QUESTION_ANNOTATIONS_SUBCOLLECTION = 'question_annotations';
export const STROKE_CHUNKS_SUBCOLLECTION = 'stroke_chunks';

const ALLOWED_SAVE_REQUEST_KEYS: ReadonlySet<string> = new Set([
  'examId',
  'questionKey',
  'sourceQuestionId',
  'questionStemFingerprint',
  'strokes',
  'areaHeightPx',
  'minHeightPx',
  'paperStyle',
]);

const STEM_FINGERPRINT_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_QUESTION_KEY_LEN = 200;

export interface WorkspaceOwnershipRecord {
  id?: string;
  teacherId?: string;
  examId?: string;
}

export interface CorrectionWorkspaceAuthDecision {
  allowed: boolean;
  statusCode: number;
  error?: string;
  code?: CorrectionSaveResult['code'];
  authoritativeTeacherId?: string;
  authoritativeExamId?: string;
}

/**
 * Authorizes a teacher or admin to mutate annotations/chunks inside a correction workspace.
 * Enforces:
 * - Verified Firebase Auth caller (401)
 * - Teacher or admin role only; students are strictly denied (403)
 * - Valid Firestore workspace ID (400)
 * - Existing workspace document (404)
 * - Strict teacher ownership unless admin (403)
 * - Strict examId binding to workspace.examId when provided (403)
 */
export function authorizeCorrectionWorkspaceWrite(params: {
  caller: AuthContext | null;
  workspaceId: string;
  workspaceDoc: WorkspaceOwnershipRecord | null;
  requestedExamId?: string;
}): CorrectionWorkspaceAuthDecision {
  const { caller, workspaceId, workspaceDoc, requestedExamId } = params;

  if (!caller || !caller.uid) {
    return {
      allowed: false,
      statusCode: 401,
      code: 'permission_denied',
      error: 'Yêu cầu đăng nhập hợp lệ để lưu bài chữa đề.',
    };
  }

  if (caller.role !== 'teacher' && caller.role !== 'admin') {
    return {
      allowed: false,
      statusCode: 403,
      code: 'permission_denied',
      error: 'Truy cập bị từ chối: Chỉ giáo viên hoặc quản trị viên mới có quyền lưu bài chữa đề.',
    };
  }

  if (!isValidFirestoreDocId(workspaceId)) {
    return {
      allowed: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Mã không gian chữa đề không hợp lệ.',
    };
  }

  if (!workspaceDoc || typeof workspaceDoc !== 'object') {
    return {
      allowed: false,
      statusCode: 404,
      code: 'validation_error',
      error: 'Không tìm thấy không gian chữa đề yêu cầu.',
    };
  }

  const authoritativeTeacherId =
    typeof workspaceDoc.teacherId === 'string' ? workspaceDoc.teacherId.trim() : '';
  const authoritativeExamId =
    typeof workspaceDoc.examId === 'string' ? workspaceDoc.examId.trim() : '';

  if (!authoritativeTeacherId || !authoritativeExamId) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'permission_denied',
      error: 'Không gian chữa đề thiếu thông tin quyền sở hữu hợp lệ.',
    };
  }

  if (caller.role !== 'admin' && authoritativeTeacherId !== caller.uid) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'permission_denied',
      error: 'Truy cập bị từ chối: Bạn chỉ có quyền chỉnh sửa không gian chữa đề của chính mình.',
    };
  }

  if (requestedExamId && requestedExamId !== authoritativeExamId) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'permission_denied',
      error: 'Truy cập bị từ chối: Mã đề thi không khớp với không gian chữa đề.',
    };
  }

  return {
    allowed: true,
    statusCode: 200,
    authoritativeTeacherId,
    authoritativeExamId,
  };
}

export interface ValidatedAnnotationSavePayload {
  workspaceId: string;
  questionDocId: string;
  examId: string;
  questionKey: string;
  sourceQuestionId: string;
  questionStemFingerprint?: string;
  strokes: InkStroke[];
  areaHeightPx: number;
  minHeightPx: number;
  paperStyle?: PaperBackgroundStyle;
}

export type AnnotationRequestValidationResult =
  | {
      valid: true;
      payload: ValidatedAnnotationSavePayload;
    }
  | {
      valid: false;
      statusCode: number;
      code: 'validation_error' | 'payload_too_large';
      error: string;
    };

/**
 * Strictly validates the HTTP save request body and EVERY stroke element (`0..strokes.length - 1`)
 * including every `(x, y, p)` coordinate triple, bbox key/range, hex color, tool, blendMode,
 * text length, fontSize, and unknown/shadow key rejection.
 */
export function validateCorrectionAnnotationSaveRequest(params: {
  workspaceId: string;
  questionDocIdParam: string;
  body: unknown;
}): AnnotationRequestValidationResult {
  const { workspaceId, questionDocIdParam, body } = params;

  if (!isValidFirestoreDocId(workspaceId)) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Mã không gian chữa đề không hợp lệ.',
    };
  }

  if (!isValidFirestoreDocId(questionDocIdParam)) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Mã tài liệu câu hỏi không hợp lệ.',
    };
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Dữ liệu yêu cầu lưu bài giải phải là một đối tượng JSON hợp lệ.',
    };
  }

  const raw = body as Record<string, unknown>;

  for (const key of Object.keys(raw)) {
    if (!ALLOWED_SAVE_REQUEST_KEYS.has(key)) {
      return {
        valid: false,
        statusCode: 400,
        code: 'validation_error',
        error: `Trường dữ liệu không được phép trong yêu cầu lưu chú thích: ${key}.`,
      };
    }
  }

  const examId = typeof raw.examId === 'string' ? raw.examId.trim() : '';
  if (!isValidFirestoreDocId(examId)) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Mã đề thi (examId) không hợp lệ.',
    };
  }

  const questionKey = typeof raw.questionKey === 'string' ? raw.questionKey.trim() : '';
  if (!questionKey || questionKey.length > MAX_QUESTION_KEY_LEN) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Mã định danh ổn định của câu hỏi (questionKey) không hợp lệ.',
    };
  }

  let derivedDocId: string;
  try {
    derivedDocId = toAnnotationDocId(questionKey);
  } catch {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Không thể ánh xạ mã câu hỏi ổn định sang mã tài liệu hợp lệ.',
    };
  }

  if (derivedDocId !== questionDocIdParam) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Đường dẫn tài liệu câu hỏi không khớp với mã định danh ổn định questionKey.',
    };
  }

  let sourceQuestionId = questionKey;
  if (raw.sourceQuestionId !== undefined) {
    if (
      typeof raw.sourceQuestionId !== 'string' ||
      raw.sourceQuestionId.trim().length === 0 ||
      raw.sourceQuestionId.trim().length > MAX_QUESTION_KEY_LEN
    ) {
      return {
        valid: false,
        statusCode: 400,
        code: 'validation_error',
        error: 'Mã câu hỏi nguồn (sourceQuestionId) không hợp lệ.',
      };
    }
    sourceQuestionId = raw.sourceQuestionId.trim();
  }

  let questionStemFingerprint: string | undefined;
  if (raw.questionStemFingerprint !== undefined) {
    if (
      typeof raw.questionStemFingerprint !== 'string' ||
      !STEM_FINGERPRINT_RE.test(raw.questionStemFingerprint.trim())
    ) {
      return {
        valid: false,
        statusCode: 400,
        code: 'validation_error',
        error: 'Mã dấu vân tay nội dung câu hỏi (questionStemFingerprint) không hợp lệ.',
      };
    }
    questionStemFingerprint = raw.questionStemFingerprint.trim();
  }

  let areaHeightPx = DEFAULT_SOLUTION_HEIGHT_PX;
  if (raw.areaHeightPx !== undefined) {
    if (
      typeof raw.areaHeightPx !== 'number' ||
      !Number.isFinite(raw.areaHeightPx) ||
      raw.areaHeightPx < MIN_SOLUTION_HEIGHT_PX ||
      raw.areaHeightPx > MAX_SOLUTION_HEIGHT_PX
    ) {
      return {
        valid: false,
        statusCode: 400,
        code: 'validation_error',
        error: `Chiều cao vùng giải (areaHeightPx) phải nằm trong khoảng ${MIN_SOLUTION_HEIGHT_PX}..${MAX_SOLUTION_HEIGHT_PX}.`,
      };
    }
    areaHeightPx = Math.round(raw.areaHeightPx);
  }

  let minHeightPx = Math.min(areaHeightPx, MIN_SOLUTION_HEIGHT_PX);
  if (raw.minHeightPx !== undefined) {
    if (
      typeof raw.minHeightPx !== 'number' ||
      !Number.isFinite(raw.minHeightPx) ||
      raw.minHeightPx < 120 ||
      raw.minHeightPx > 2000 ||
      raw.minHeightPx > areaHeightPx
    ) {
      return {
        valid: false,
        statusCode: 400,
        code: 'validation_error',
        error: 'Chiều cao tối thiểu vùng giải (minHeightPx) không hợp lệ.',
      };
    }
    minHeightPx = Math.round(raw.minHeightPx);
  }

  let paperStyle: PaperBackgroundStyle | undefined;
  if (raw.paperStyle !== undefined && raw.paperStyle !== null) {
    if (
      typeof raw.paperStyle !== 'string' ||
      !VALID_PAPER_STYLES.has(raw.paperStyle as PaperBackgroundStyle)
    ) {
      return {
        valid: false,
        statusCode: 400,
        code: 'validation_error',
        error: 'Kiểu nền giấy (paperStyle) không hợp lệ.',
      };
    }
    paperStyle = raw.paperStyle as PaperBackgroundStyle;
  }

  if (!Array.isArray(raw.strokes)) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: 'Danh sách nét vẽ (strokes) phải là một mảng.',
    };
  }

  if (raw.strokes.length > MAX_TOTAL_STROKES_PER_QUESTION) {
    return {
      valid: false,
      statusCode: 413,
      code: 'payload_too_large',
      error: `Số lượng nét vẽ vượt giới hạn an toàn (${MAX_TOTAL_STROKES_PER_QUESTION} nét).`,
    };
  }

  // Authoritative full-array validation covering EVERY stroke 0..N-1 and EVERY point triple
  const strokes = raw.strokes as InkStroke[];
  const strokeValidation = validateStrokesList(strokes);
  if (!strokeValidation.valid) {
    return {
      valid: false,
      statusCode: 400,
      code: 'validation_error',
      error: strokeValidation.errors[0] || 'Dữ liệu nét vẽ không hợp lệ.',
    };
  }

  return {
    valid: true,
    payload: {
      workspaceId,
      questionDocId: questionDocIdParam,
      examId,
      questionKey,
      sourceQuestionId,
      ...(questionStemFingerprint ? { questionStemFingerprint } : {}),
      strokes,
      areaHeightPx,
      minHeightPx,
      ...(paperStyle ? { paperStyle } : {}),
    },
  };
}

/**
 * Validates chunk generation invariants on constructed parent & chunk records before persistence.
 */
export function validateChunkGenerationConsistency(
  annotationDoc: QuestionAnnotationDoc,
  chunkDocs: StrokeChunkDoc[]
): { valid: boolean; error?: string } {
  if (annotationDoc.overflowChunkCount !== chunkDocs.length) {
    return { valid: false, error: 'overflowChunkCount does not match chunk count.' };
  }
  if (annotationDoc.overflowChunkCount === 0) {
    if (annotationDoc.chunkGeneration !== 'none') {
      return { valid: false, error: 'chunkGeneration must be "none" when overflowChunkCount is 0.' };
    }
    return { valid: true };
  }
  if (
    !annotationDoc.chunkGeneration ||
    annotationDoc.chunkGeneration === 'none' ||
    !isValidFirestoreDocId(annotationDoc.chunkGeneration)
  ) {
    return { valid: false, error: 'Invalid non-empty chunkGeneration for overflow chunks.' };
  }
  for (let i = 0; i < chunkDocs.length; i++) {
    const ch = chunkDocs[i];
    if (ch.generation !== annotationDoc.chunkGeneration) {
      return { valid: false, error: `Chunk ${i} generation mismatch.` };
    }
    if (ch.chunkIndex !== i) {
      return { valid: false, error: `Chunk ${i} index mismatch.` };
    }
    if (ch.workspaceId !== annotationDoc.workspaceId || ch.questionDocId !== annotationDoc.id) {
      return { valid: false, error: `Chunk ${i} parent reference mismatch.` };
    }
    if (ch.teacherId !== annotationDoc.teacherId) {
      return { valid: false, error: `Chunk ${i} teacher ownership mismatch.` };
    }
  }
  return { valid: true };
}

/**
 * Creates a Firestore Admin REST persistence adapter executing copy-on-write chunks
 * and atomic parent + workspace summary batch commits via `documents:commit`.
 */
export function createAdminFirestoreCorrectionAdapter(
  env: Record<string, string | undefined> = process.env
): CorrectionPersistenceAdapter {
  return {
    async writeStrokeChunk(workspaceId, questionDocId, chunkDoc) {
      const path = `${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}/${questionDocId}/${STROKE_CHUNKS_SUBCOLLECTION}/${chunkDoc.id}`;
      const res = await adminSetFirestoreDocumentByPath(
        path,
        chunkDoc as unknown as Record<string, unknown>,
        env
      );
      if (!res.ok) {
        throw new Error(res.error || `Chunk write failed (HTTP ${res.statusCode})`);
      }
    },

    async commitAnnotationAndSummaryAtomic(
      workspaceId,
      annotationDoc,
      summary: CorrectionQuestionSummary
    ) {
      const annPath = `${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}/${annotationDoc.id}`;
      const wsPath = `${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}`;

      const res = await adminCommitFirestoreWrites(
        [
          {
            type: 'set',
            relativeDocPath: annPath,
            data: annotationDoc as unknown as Record<string, unknown>,
          },
          {
            type: 'update',
            relativeDocPath: wsPath,
            data: {
              questionSummaries: {
                [annotationDoc.id]: summary,
              },
              updatedAt: annotationDoc.updatedAt,
            },
            updateMaskFieldPaths: [
              `questionSummaries.\`${annotationDoc.id}\``,
              'updatedAt',
            ],
          },
        ],
        env
      );

      if (!res.ok) {
        throw new Error(res.error || `Atomic annotation commit failed (HTTP ${res.statusCode})`);
      }
    },

    async listStrokeChunks(workspaceId, questionDocId) {
      const colPath = `${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}/${questionDocId}/${STROKE_CHUNKS_SUBCOLLECTION}`;
      const docs = await adminListFirestoreCollectionByPath(colPath, env);
      return docs.map((d) => ({
        ...(d.data as StrokeChunkDoc),
        id: d.id,
      }));
    },

    async deleteStrokeChunk(workspaceId, questionDocId, chunkId) {
      const path = `${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}/${questionDocId}/${STROKE_CHUNKS_SUBCOLLECTION}/${chunkId}`;
      const res = await adminDeleteFirestoreDocumentByPath(path, env);
      if (!res.ok) {
        throw new Error(res.error || `Chunk delete failed (HTTP ${res.statusCode})`);
      }
    },
  };
}

export interface ServerCorrectionActionOutcome<T = void> {
  statusCode: number;
  body: CorrectionSaveResult<T> & { reasonCode?: string };
}

/**
 * End-to-end server-authoritative handler for saving a question annotation.
 *
 * Security invariants:
 * 1. Authenticates caller (401) and enforces teacher/admin role (403).
 * 2. Strictly validates request keys, doc-ID binding, numeric bounds, and EVERY stroke 0..N-1 (400/413).
 * 3. Fails closed with HTTP 503 if trusted Firebase server credentials are not configured.
 * 4. Reads workspace authoritatively from Firestore and enforces ownership + examId binding (404/403).
 * 5. Executes copy-on-write overflow chunks + atomic parent/summary commit using authoritative teacherId.
 */
export async function executeAuthoritativeAnnotationSave(params: {
  caller: AuthContext | null;
  workspaceId: string;
  questionDocIdParam: string;
  body: unknown;
  serverAdminConfigured?: boolean;
  getWorkspaceDoc?: (workspaceId: string) => Promise<WorkspaceOwnershipRecord | null>;
  adapter?: CorrectionPersistenceAdapter;
  partitionOptions?: Parameters<typeof persistQuestionAnnotationWithAdapter>[1]['partitionOptions'];
  docByteLimits?: Parameters<typeof persistQuestionAnnotationWithAdapter>[1]['docByteLimits'];
  generationOverride?: string;
}): Promise<ServerCorrectionActionOutcome<HydratedQuestionAnnotation>> {
  const { caller, workspaceId, questionDocIdParam, body } = params;

  if (!caller || !caller.uid) {
    return {
      statusCode: 401,
      body: {
        ok: false,
        code: 'permission_denied',
        retryable: false,
        error: 'Yêu cầu đăng nhập hợp lệ để lưu bài chữa đề.',
      },
    };
  }

  if (caller.role !== 'teacher' && caller.role !== 'admin') {
    return {
      statusCode: 403,
      body: {
        ok: false,
        code: 'permission_denied',
        retryable: false,
        error: 'Truy cập bị từ chối: Học sinh không có quyền truy cập hoặc lưu bài chữa đề.',
      },
    };
  }

  const reqValidation = validateCorrectionAnnotationSaveRequest({
    workspaceId,
    questionDocIdParam,
    body,
  });
  if (!reqValidation.valid) {
    return {
      statusCode: reqValidation.statusCode,
      body: {
        ok: false,
        code: reqValidation.code,
        retryable: false,
        error: reqValidation.error,
      },
    };
  }

  const adminConfigured =
    params.serverAdminConfigured !== undefined
      ? params.serverAdminConfigured
      : isServerFirestoreAdminConfigured();

  if (!adminConfigured) {
    return {
      statusCode: 503,
      body: {
        ok: false,
        code: 'network_or_storage',
        reasonCode: 'CORRECTION_SERVER_PERSISTENCE_UNAVAILABLE',
        retryable: true,
        error:
          'Máy chủ lưu trữ bảo mật cho không gian Chữa đề chưa được cấu hình thông tin xác thực Firebase Server. Nét vẽ hiện tại vẫn được giữ an toàn trên trình duyệt để lưu lại sau.',
      },
    };
  }

  const loadWorkspace =
    params.getWorkspaceDoc ||
    ((wsId: string) =>
      adminGetFirestoreDocumentByPath(`${CORRECTION_WORKSPACES_COLLECTION}/${wsId}`));

  const workspaceDoc = await loadWorkspace(workspaceId);
  const authDecision = authorizeCorrectionWorkspaceWrite({
    caller,
    workspaceId,
    workspaceDoc,
    requestedExamId: reqValidation.payload.examId,
  });

  if (!authDecision.allowed || !authDecision.authoritativeTeacherId || !authDecision.authoritativeExamId) {
    return {
      statusCode: authDecision.statusCode,
      body: {
        ok: false,
        code: authDecision.code || 'permission_denied',
        retryable: false,
        error: authDecision.error || 'Truy cập không gian chữa đề bị từ chối.',
      },
    };
  }

  const adapter = params.adapter || createAdminFirestoreCorrectionAdapter();
  const persistRes = await persistQuestionAnnotationWithAdapter(adapter, {
    teacherId: authDecision.authoritativeTeacherId,
    workspaceId: reqValidation.payload.workspaceId,
    examId: authDecision.authoritativeExamId,
    questionKey: reqValidation.payload.questionKey,
    sourceQuestionId: reqValidation.payload.sourceQuestionId,
    questionStemFingerprint: reqValidation.payload.questionStemFingerprint,
    strokes: reqValidation.payload.strokes,
    areaHeightPx: reqValidation.payload.areaHeightPx,
    minHeightPx: reqValidation.payload.minHeightPx,
    paperStyle: reqValidation.payload.paperStyle,
    partitionOptions: params.partitionOptions,
    docByteLimits: params.docByteLimits,
    generationOverride: params.generationOverride,
  });

  if (!persistRes.ok) {
    const statusCode =
      persistRes.code === 'payload_too_large'
        ? 413
        : persistRes.code === 'validation_error'
        ? 400
        : persistRes.code === 'permission_denied'
        ? 403
        : 503;
    return {
      statusCode,
      body: persistRes,
    };
  }

  return {
    statusCode: 200,
    body: persistRes,
  };
}

/**
 * End-to-end server-authoritative handler for cascade-deleting a correction workspace
 * along with all `question_annotations` and `stroke_chunks` subcollection documents.
 * Never touches the source `examinations` document.
 */
export async function executeAuthoritativeWorkspaceDelete(params: {
  caller: AuthContext | null;
  workspaceId: string;
  serverAdminConfigured?: boolean;
  getWorkspaceDoc?: (workspaceId: string) => Promise<WorkspaceOwnershipRecord | null>;
  listAnnotations?: (workspaceId: string) => Promise<Array<{ id: string }>>;
  listChunks?: (workspaceId: string, questionDocId: string) => Promise<Array<{ id: string }>>;
  deleteDocByPath?: (relativeDocPath: string) => Promise<{ ok: boolean; statusCode: number; error?: string }>;
}): Promise<ServerCorrectionActionOutcome<void>> {
  const { caller, workspaceId } = params;

  if (!caller || !caller.uid) {
    return {
      statusCode: 401,
      body: {
        ok: false,
        code: 'permission_denied',
        retryable: false,
        error: 'Yêu cầu đăng nhập hợp lệ để xóa không gian chữa đề.',
      },
    };
  }

  if (caller.role !== 'teacher' && caller.role !== 'admin') {
    return {
      statusCode: 403,
      body: {
        ok: false,
        code: 'permission_denied',
        retryable: false,
        error: 'Truy cập bị từ chối: Chỉ giáo viên hoặc quản trị viên mới có quyền xóa không gian chữa đề.',
      },
    };
  }

  if (!isValidFirestoreDocId(workspaceId)) {
    return {
      statusCode: 400,
      body: {
        ok: false,
        code: 'validation_error',
        retryable: false,
        error: 'Mã không gian chữa đề không hợp lệ.',
      },
    };
  }

  const adminConfigured =
    params.serverAdminConfigured !== undefined
      ? params.serverAdminConfigured
      : isServerFirestoreAdminConfigured();

  if (!adminConfigured) {
    return {
      statusCode: 503,
      body: {
        ok: false,
        code: 'network_or_storage',
        reasonCode: 'CORRECTION_SERVER_PERSISTENCE_UNAVAILABLE',
        retryable: true,
        error: 'Máy chủ xóa bảo mật cho không gian Chữa đề chưa được cấu hình thông tin xác thực Firebase Server.',
      },
    };
  }

  const loadWorkspace =
    params.getWorkspaceDoc ||
    ((wsId: string) =>
      adminGetFirestoreDocumentByPath(`${CORRECTION_WORKSPACES_COLLECTION}/${wsId}`));

  const workspaceDoc = await loadWorkspace(workspaceId);
  const authDecision = authorizeCorrectionWorkspaceWrite({
    caller,
    workspaceId,
    workspaceDoc,
  });

  if (!authDecision.allowed) {
    return {
      statusCode: authDecision.statusCode,
      body: {
        ok: false,
        code: authDecision.code || 'permission_denied',
        retryable: false,
        error: authDecision.error || 'Truy cập bị từ chối.',
      },
    };
  }

  const listAnnotations =
    params.listAnnotations ||
    ((wsId: string) =>
      adminListFirestoreCollectionByPath(
        `${CORRECTION_WORKSPACES_COLLECTION}/${wsId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}`
      ));

  const listChunks =
    params.listChunks ||
    ((wsId: string, qDocId: string) =>
      adminListFirestoreCollectionByPath(
        `${CORRECTION_WORKSPACES_COLLECTION}/${wsId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}/${qDocId}/${STROKE_CHUNKS_SUBCOLLECTION}`
      ));

  const deleteByPath = params.deleteDocByPath || adminDeleteFirestoreDocumentByPath;

  try {
    const annotations = await listAnnotations(workspaceId);
    for (const ann of annotations) {
      const chunks = await listChunks(workspaceId, ann.id);
      for (const ch of chunks) {
        const chDel = await deleteByPath(
          `${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}/${ann.id}/${STROKE_CHUNKS_SUBCOLLECTION}/${ch.id}`
        );
        if (!chDel.ok) {
          throw new Error(chDel.error || 'Failed to delete stroke chunk.');
        }
      }
      const annDel = await deleteByPath(
        `${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}/${QUESTION_ANNOTATIONS_SUBCOLLECTION}/${ann.id}`
      );
      if (!annDel.ok) {
        throw new Error(annDel.error || 'Failed to delete question annotation.');
      }
    }

    const wsDel = await deleteByPath(`${CORRECTION_WORKSPACES_COLLECTION}/${workspaceId}`);
    if (!wsDel.ok) {
      throw new Error(wsDel.error || 'Failed to delete correction workspace.');
    }

    return {
      statusCode: 200,
      body: { ok: true, retryable: false },
    };
  } catch (err) {
    return {
      statusCode: 503,
      body: {
        ok: false,
        code: 'network_or_storage',
        retryable: true,
        error:
          err instanceof Error
            ? err.message
            : 'Không thể xóa không gian chữa đề lúc này. Vui lòng thử lại.',
      },
    };
  }
}
