import type { Question } from '../types/index.js';
import type {
  CorrectionQuestionSummary,
  CorrectionSaveResult,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
  QuestionAnnotationDoc,
  StrokeChunkDoc,
} from '../types/correction.js';
import {
  buildStrokeChunkId,
  clampSolutionHeight,
  computeContentMaxY,
  computeQuestionStemFingerprint,
  DEFAULT_SOLUTION_HEIGHT_PX,
  generateChunkGenerationId,
  hydrateQuestionAnnotation,
  isValidFirestoreDocId,
  MAX_TOTAL_ANNOTATION_BYTES,
  MAX_TOTAL_STROKES_PER_QUESTION,
  measureSerializedPayloadBytes,
  MIN_SOLUTION_HEIGHT_PX,
  partitionStrokesForStorage,
  SAFE_ANNOTATION_DOC_BYTES,
  SAFE_CHUNK_DOC_BYTES,
  toAnnotationDocId,
  VALID_PAPER_STYLES,
  validateStrokesList,
} from './correctionWorkspace.js';

export class CorrectionRevisionConflictError extends Error {
  readonly code = 'revision_conflict' as const;
  readonly expectedRevision: number;
  readonly actualRevision: number;

  constructor(expectedRevision: number, actualRevision: number, message?: string) {
    super(
      message ||
        `Xung đột phiên bản bài giải (kỳ vọng rev ${expectedRevision}, hiện tại rev ${actualRevision}).`
    );
    this.name = 'CorrectionRevisionConflictError';
    this.expectedRevision = expectedRevision;
    this.actualRevision = actualRevision;
  }
}

export interface AtomicCommitResult {
  committedRevision: number;
  previousOverflowChunkCount: number;
}

export interface CorrectionPersistenceAdapter {
  writeStrokeChunk(
    workspaceId: string,
    questionDocId: string,
    chunkDoc: StrokeChunkDoc
  ): Promise<void>;
  /**
   * Atomically commits BOTH the parent QuestionAnnotationDoc and the workspace's
   * questionSummaries[questionDocId] entry (implemented via Firestore runTransaction).
   * Must perform all reads before writes and throw CorrectionRevisionConflictError if
   * `expectedBaseRevision` does not match the current persisted revision.
   */
  commitAnnotationAndSummaryAtomic(
    workspaceId: string,
    annotationDoc: QuestionAnnotationDoc,
    summary: CorrectionQuestionSummary,
    options?: {
      expectedBaseRevision?: number;
    }
  ): Promise<AtomicCommitResult | void>;
  listStrokeChunks(workspaceId: string, questionDocId: string): Promise<StrokeChunkDoc[]>;
  deleteStrokeChunk(
    workspaceId: string,
    questionDocId: string,
    chunkId: string
  ): Promise<void>;
  classifyError?: (err: unknown) => {
    message: string;
    code: CorrectionSaveResult['code'];
    retryable: boolean;
    conflictInfo?: { expectedRevision: number; actualRevision: number };
  };
}

export interface PersistQuestionAnnotationInput {
  teacherId: string;
  workspaceId: string;
  examId: string;
  questionKey: string;
  sourceQuestion?: Partial<Question>;
  sourceQuestionId?: string;
  questionStemFingerprint?: string;
  strokes: InkStroke[];
  areaHeightPx?: number;
  minHeightPx?: number;
  paperStyle?: PaperBackgroundStyle;
  /** Expected persisted revision before this save (0 for brand-new/legacy annotation). Enables OCC. */
  expectedBaseRevision?: number;
  /** Hint from loaded annotation state whether overflow chunks existed prior to this save. */
  hadPreviousChunks?: boolean;
  /** Optional explicit generation token (primarily for deterministic testing) */
  generationOverride?: string;
  /** Optional partition overrides (primarily for testing conservative limits) */
  partitionOptions?: Parameters<typeof partitionStrokesForStorage>[1];
  /** Optional doc byte limits (primarily for testing) */
  docByteLimits?: {
    maxAnnotationDocBytes?: number;
    maxChunkDocBytes?: number;
    maxTotalAnnotationBytes?: number;
  };
}

export function classifyCorrectionPersistenceError(err: unknown): {
  message: string;
  code: CorrectionSaveResult['code'];
  retryable: boolean;
  conflictInfo?: { expectedRevision: number; actualRevision: number };
} {
  if (err instanceof CorrectionRevisionConflictError) {
    return {
      message:
        'Bài giải của câu hỏi này vừa được cập nhật ở tab hoặc thiết bị khác. Vui lòng tải lại phiên bản mới nhất để tránh ghi đè nét vẽ.',
      code: 'revision_conflict',
      retryable: false,
      conflictInfo: {
        expectedRevision: err.expectedRevision,
        actualRevision: err.actualRevision,
      },
    };
  }

  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err || 'Unknown storage error');

  if (
    rawCode === 'revision_conflict' &&
    typeof err === 'object' &&
    err !== null &&
    'expectedRevision' in err &&
    'actualRevision' in err
  ) {
    const expectedRevision = Number((err as { expectedRevision?: unknown }).expectedRevision ?? 0);
    const actualRevision = Number((err as { actualRevision?: unknown }).actualRevision ?? 0);
    return {
      message:
        'Bài giải của câu hỏi này vừa được cập nhật ở tab hoặc thiết bị khác. Vui lòng tải lại phiên bản mới nhất để tránh ghi đè nét vẽ.',
      code: 'revision_conflict',
      retryable: false,
      conflictInfo: { expectedRevision, actualRevision },
    };
  }

  if (
    rawCode.includes('permission-denied') ||
    rawCode.includes('unauthenticated') ||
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
  if (
    rawCode.includes('resource-exhausted') ||
    rawMessage.toLowerCase().includes('quota exceeded')
  ) {
    return {
      message: 'Hệ thống đang chạm giới hạn lưu trữ Firestore trong ngày. Nét vẽ vẫn được giữ nguyên trên trình duyệt.',
      code: 'network_or_storage',
      retryable: true,
    };
  }
  return {
    message: rawMessage || 'Không thể lưu dữ liệu lúc này. Vui lòng thử lại.',
    code: 'network_or_storage',
    retryable: true,
  };
}

/**
 * Copy-on-write, OCC-protected, failure-safe persistence protocol for independent per-question annotations.
 *
 * Guarantees:
 * 1. Validates every stroke and enforces conservative UTF-8 byte caps on parent doc,
 *    every overflow chunk doc, chunk count, and total payload BEFORE any write.
 *    (Note: client pre-publish validation and `byteSizeEstimate` are client safeguards,
 *    not independent Rules proofs; hard 1 MiB/doc cap is enforced by Firestore Engine.)
 * 2. Writes new overflow chunks under a fresh `chunkGeneration` token so existing committed
 *    chunks are NEVER mutated or deleted before the new revision commits.
 * 3. Atomically commits parent `QuestionAnnotationDoc` + workspace `questionSummaries`
 *    in a single OCC transaction so partial parent/summary divergence or stale overwrites
 *    cannot occur.
 * 4. Rolls back uncommitted chunks on failure (including `revision_conflict`) and never
 *    silently reports success if any required write fails.
 * 5. Sweeps superseded previous-generation chunks ONLY AFTER commit succeeds AND ONLY when
 *    either the previous or new revision actually uses overflow chunks (avoiding wasted
 *    `listStrokeChunks()` reads on inline-only saves). Cleanup failure surfaces a non-fatal
 *    warning without losing the committed revision.
 */
export async function persistQuestionAnnotationWithAdapter(
  adapter: CorrectionPersistenceAdapter,
  input: PersistQuestionAnnotationInput
): Promise<CorrectionSaveResult<HydratedQuestionAnnotation>> {
  const classify = adapter.classifyError || classifyCorrectionPersistenceError;
  const { teacherId, workspaceId, examId, questionKey, strokes } = input;

  if (!teacherId?.trim() || !isValidFirestoreDocId(workspaceId) || !questionKey?.trim()) {
    return {
      ok: false,
      error: 'Thiếu mã giáo viên, mã không gian hoặc mã câu hỏi ổn định.',
      retryable: false,
      code: 'validation_error',
    };
  }

  if (!examId?.trim() || !isValidFirestoreDocId(examId.trim())) {
    return {
      ok: false,
      error: 'Mã đề thi liên kết với bài giải không hợp lệ.',
      retryable: false,
      code: 'validation_error',
    };
  }

  if (!Array.isArray(strokes) || strokes.length > MAX_TOTAL_STROKES_PER_QUESTION) {
    return {
      ok: false,
      error: `Số lượng nét vẽ vượt giới hạn an toàn (${MAX_TOTAL_STROKES_PER_QUESTION} nét).`,
      retryable: false,
      code: 'payload_too_large',
    };
  }

  const strokeValidation = validateStrokesList(strokes);
  if (!strokeValidation.valid) {
    return {
      ok: false,
      error: strokeValidation.errors[0] || 'Dữ liệu nét vẽ không hợp lệ.',
      retryable: false,
      code: 'validation_error',
    };
  }

  const partitioned = partitionStrokesForStorage(strokes, input.partitionOptions);
  if (partitioned.exceededMaxChunks) {
    return {
      ok: false,
      error:
        'Bài giải cho câu hỏi này đã vượt quá số mảnh lưu trữ tối đa an toàn. Hãy tách bớt nét vẽ hoặc xóa các nét không cần thiết.',
      retryable: false,
      code: 'payload_too_large',
    };
  }

  const maxAnnotationDocBytes =
    input.docByteLimits?.maxAnnotationDocBytes ?? SAFE_ANNOTATION_DOC_BYTES;
  const maxChunkDocBytes = input.docByteLimits?.maxChunkDocBytes ?? SAFE_CHUNK_DOC_BYTES;
  const maxTotalAnnotationBytes =
    input.docByteLimits?.maxTotalAnnotationBytes ?? MAX_TOTAL_ANNOTATION_BYTES;

  const questionDocId = toAnnotationDocId(questionKey);
  const now = new Date().toISOString();
  const areaHeightPx = clampSolutionHeight(input.areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX);
  const minHeightPx = Math.min(
    areaHeightPx,
    Math.max(120, Math.min(2000, Math.round(input.minHeightPx ?? MIN_SOLUTION_HEIGHT_PX)))
  );
  const contentMaxY = computeContentMaxY(strokes, 0);
  const questionStemFingerprint = input.sourceQuestion
    ? computeQuestionStemFingerprint(input.sourceQuestion)
    : typeof input.questionStemFingerprint === 'string' && input.questionStemFingerprint.trim()
    ? input.questionStemFingerprint.trim().slice(0, 64)
    : undefined;

  const hasOverflow = partitioned.overflowChunks.length > 0;
  const chunkGeneration = hasOverflow
    ? input.generationOverride?.trim() || generateChunkGenerationId()
    : 'none';

  const expectedBaseRevision =
    typeof input.expectedBaseRevision === 'number' &&
    Number.isInteger(input.expectedBaseRevision) &&
    input.expectedBaseRevision >= 0
      ? input.expectedBaseRevision
      : undefined;
  const draftRevision = (expectedBaseRevision ?? 0) + 1;

  // Build and measure every chunk document before performing any write
  const chunkDocs: StrokeChunkDoc[] = [];
  let totalChunksBytes = 0;

  for (let i = 0; i < partitioned.overflowChunks.length; i++) {
    const chunkStrokes = partitioned.overflowChunks[i];
    const chunkId = buildStrokeChunkId(i, chunkGeneration);
    if (!isValidFirestoreDocId(chunkId)) {
      return {
        ok: false,
        error: 'Mã mảnh dữ liệu nét vẽ không hợp lệ.',
        retryable: false,
        code: 'validation_error',
      };
    }

    const draftChunk: StrokeChunkDoc = {
      id: chunkId,
      workspaceId,
      teacherId,
      examId: examId.trim(),
      questionDocId,
      generation: chunkGeneration,
      chunkIndex: i,
      strokes: chunkStrokes,
      strokeCount: chunkStrokes.length,
      byteSizeEstimate: 0,
      schemaVersion: 1,
      updatedAt: now,
    };
    const actualChunkBytes = measureSerializedPayloadBytes(draftChunk);
    if (actualChunkBytes > maxChunkDocBytes) {
      return {
        ok: false,
        error: 'Một mảnh dữ liệu nét vẽ vượt giới hạn dung lượng tài liệu an toàn.',
        retryable: false,
        code: 'payload_too_large',
      };
    }
    draftChunk.byteSizeEstimate = actualChunkBytes;
    totalChunksBytes += actualChunkBytes;
    chunkDocs.push(draftChunk);
  }

  // Build and measure full parent annotation document before performing any write
  const annotationDoc: QuestionAnnotationDoc = {
    id: questionDocId,
    workspaceId,
    teacherId,
    examId: examId.trim(),
    questionKey,
    sourceQuestionId: (
      input.sourceQuestionId ||
      input.sourceQuestion?.id ||
      input.sourceQuestion?.questionId ||
      questionKey
    ).slice(0, 200),
    ...(questionStemFingerprint ? { questionStemFingerprint } : {}),
    areaHeightPx,
    minHeightPx,
    ...(input.paperStyle && VALID_PAPER_STYLES.has(input.paperStyle)
      ? { paperStyle: input.paperStyle }
      : {}),
    strokes: partitioned.inlineStrokes,
    overflowChunkCount: chunkDocs.length,
    chunkGeneration,
    strokeCount: strokes.length,
    inlineByteSizeEstimate: 0,
    totalByteSizeEstimate: 0,
    contentMaxY,
    revision: draftRevision,
    schemaVersion: 1,
    updatedAt: now,
  };

  const inlineDocBytes = measureSerializedPayloadBytes(annotationDoc);
  const totalBytes = inlineDocBytes + totalChunksBytes;
  if (inlineDocBytes > maxAnnotationDocBytes || totalBytes > maxTotalAnnotationBytes) {
    return {
      ok: false,
      error: 'Tổng dung lượng chú thích vượt giới hạn lưu trữ an toàn cho một câu hỏi.',
      retryable: false,
      code: 'payload_too_large',
    };
  }
  annotationDoc.inlineByteSizeEstimate = inlineDocBytes;
  annotationDoc.totalByteSizeEstimate = totalBytes;

  // Phase 1: Write new copy-on-write generation chunks (never mutates existing committed chunks)
  const writtenNewChunkIds: string[] = [];
  try {
    for (const chDoc of chunkDocs) {
      await adapter.writeStrokeChunk(workspaceId, questionDocId, chDoc);
      writtenNewChunkIds.push(chDoc.id);
    }
    // Client pre-publish completeness safeguard (NOT an independent security proof)
    if (writtenNewChunkIds.length !== chunkDocs.length) {
      throw new Error('Không thể xác nhận toàn bộ mảnh dữ liệu nét vẽ trước khi lưu.');
    }
  } catch (err) {
    // Best-effort rollback of uncommitted chunks from this failed generation
    for (const chunkId of writtenNewChunkIds) {
      try {
        await adapter.deleteStrokeChunk(workspaceId, questionDocId, chunkId);
      } catch {
        // Inert: active parent doc still points to the previous committed generation
      }
    }
    const classified = classify(err);
    return {
      ok: false,
      error: classified.message,
      retryable: classified.retryable,
      code: classified.code,
      ...(classified.conflictInfo ? { conflictInfo: classified.conflictInfo } : {}),
    };
  }

  // Phase 2: Atomic OCC transaction commit of parent QuestionAnnotationDoc + workspace questionSummaries
  const summary: CorrectionQuestionSummary = {
    strokeCount: strokes.length,
    areaHeightPx,
    revision: draftRevision,
    updatedAt: now,
  };

  let commitOutcome: AtomicCommitResult | void;
  try {
    commitOutcome = await adapter.commitAnnotationAndSummaryAtomic(
      workspaceId,
      annotationDoc,
      summary,
      expectedBaseRevision !== undefined ? { expectedBaseRevision } : undefined
    );
  } catch (err) {
    // Atomic commit failed (or revision_conflict) -> previous parent doc & summary are 100% intact.
    // Best-effort rollback of newly written uncommitted chunks.
    for (const chunkId of writtenNewChunkIds) {
      try {
        await adapter.deleteStrokeChunk(workspaceId, questionDocId, chunkId);
      } catch {
        // Inert: active parent doc still points to the previous committed generation
      }
    }
    const classified = classify(err);
    return {
      ok: false,
      error: classified.message,
      retryable: classified.retryable,
      code: classified.code,
      ...(classified.conflictInfo ? { conflictInfo: classified.conflictInfo } : {}),
    };
  }

  if (commitOutcome && typeof commitOutcome.committedRevision === 'number') {
    annotationDoc.revision = commitOutcome.committedRevision;
  }

  // Phase 3: Conditional post-commit sweep of superseded previous-generation chunks.
  // Spark quota optimization: SKIP listStrokeChunks() entirely when NEITHER the previous
  // revision NOR the new revision has any overflow chunks.
  const previousHadChunks =
    commitOutcome && typeof commitOutcome.previousOverflowChunkCount === 'number'
      ? commitOutcome.previousOverflowChunkCount > 0
      : input.hadPreviousChunks === true;
  const needsChunkSweep = chunkDocs.length > 0 || previousHadChunks;

  let staleCleanupFailed = false;
  const warnings: string[] = [];

  if (needsChunkSweep) {
    const activeChunkIds = new Set(chunkDocs.map((c) => c.id));
    try {
      const existingChunks = await adapter.listStrokeChunks(workspaceId, questionDocId);
      for (const ch of existingChunks) {
        if (!activeChunkIds.has(ch.id)) {
          try {
            await adapter.deleteStrokeChunk(workspaceId, questionDocId, ch.id);
          } catch {
            staleCleanupFailed = true;
          }
        }
      }
    } catch {
      staleCleanupFailed = true;
    }
  }

  if (staleCleanupFailed) {
    warnings.push(
      'Dữ liệu mới đã được lưu an toàn, nhưng chưa dọn hết các mảnh cũ; hệ thống sẽ tự dọn ở lần lưu tiếp theo.'
    );
  }

  const hydrated = hydrateQuestionAnnotation(annotationDoc, chunkDocs);
  return {
    ok: true,
    data: hydrated,
    ...(warnings.length > 0 ? { warnings } : {}),
    ...(staleCleanupFailed ? { staleCleanupFailed: true } : {}),
    retryable: false,
  };
}
