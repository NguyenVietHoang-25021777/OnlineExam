import type { Question, SharedStimulusGroup, StandardExamSectionId } from './index';

/**
 * Workspace viewing modes for "Chữa đề" (Exam Solution Workspace).
 * - 'focus': Single-question focus mode (Mode A)
 * - 'notebook': Continuous vertical notebook mode (Mode B)
 */
export type CorrectionViewMode = 'focus' | 'notebook';

/**
 * Paper ruling styles for each independent per-question solution area.
 */
export type PaperBackgroundStyle = 'blank' | 'lined' | 'grid' | 'dot';

/**
 * Supported persisted vector ink & annotation element types.
 * Backward-compatible with Phase B `schemaVersion: 1`.
 */
export type InkToolType =
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'text';

/**
 * Interactive tools available in the Phase C Chữa đề drawing toolbar.
 */
export type CorrectionActiveTool = InkToolType | 'eraser' | 'select' | 'pan';

/**
 * Supported Canvas 2D blend modes for persisted ink elements.
 */
export type InkBlendMode = 'source-over' | 'multiply';

/**
 * Per-question autosave lifecycle state surfaced in the workspace UI.
 */
export type QuestionSaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

/**
 * Current drawing tool preferences controlled by the floating/dockable toolbar.
 */
export interface CorrectionToolSettings {
  activeTool: CorrectionActiveTool;
  penColor: string;
  penWidth: number;
  highlighterColor: string;
  highlighterWidth: number;
  shapeColor: string;
  shapeWidth: number;
  textColor: string;
  textFontSize: number;
  eraserRadius: number;
}

/**
 * Axis-aligned bounding box in logical canvas CSS coordinates.
 */
export interface InkStrokeBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Vector ink stroke / shape / text element representation designed for Firestore-safe persistence
 * (flat numeric array `points` avoids Firestore's prohibition on nested arrays).
 *
 * `points` encodes triples: [x0, y0, p0, x1, y1, p1, ...]
 * where x, y are logical paper coordinates and p is normalized pressure in [0, 1].
 *
 * For geometric shapes (`line`, `arrow`, `rect`, `ellipse`), `points` stores [x0, y0, 0.5, x1, y1, 0.5].
 * For text annotations (`text`), `points` stores the anchor [x, y, 0.5], with `text` and `fontSize`.
 */
export interface InkStroke {
  id: string;
  tool: InkToolType;
  color: string;
  width: number;
  opacity: number;
  points: number[];
  bbox: InkStrokeBBox;
  createdAtMs: number;
  /** Optional last modification timestamp (e.g. after moving or editing text) */
  updatedAtMs?: number;
  /** Text content when `tool === 'text'` (max 2000 chars) */
  text?: string;
  /** Logical font size in px when `tool === 'text'` (10..72) */
  fontSize?: number;
  /** Optional rendering blend mode (e.g. 'multiply' for highlighter) */
  blendMode?: InkBlendMode;
}

/**
 * Lightweight per-question summary stored on the workspace metadata document
 * so the question navigator can display status without loading all stroke documents.
 */
export interface CorrectionQuestionSummary {
  strokeCount: number;
  areaHeightPx: number;
  /** Monotonic annotation revision committed atomically with this summary (required on new writes) */
  revision?: number;
  updatedAt: string;
}

/**
 * Top-level teacher-private correction workspace metadata document.
 * Stored at: `/exam_correction_workspaces/{workspaceId}`
 *
 * Intentionally small and never stores raw stroke arrays.
 */
export interface ExamCorrectionWorkspace {
  id: string;
  teacherId: string;
  examId: string;
  /** Session discriminator enabling future multi-session support without schema migration */
  sessionKey: string;
  sessionLabel?: string;
  examTitleSnapshot: string;
  subjectId: string;
  subjectName: string;
  sourceExamUpdatedAt?: string;
  sourceQuestionCount: number;
  /** Ordered stable question keys recorded when workspace was synced with source exam */
  sourceQuestionKeys: string[];
  viewMode: CorrectionViewMode;
  defaultPaperStyle: PaperBackgroundStyle;
  autoExpandEnabled: boolean;
  palmRejectionEnabled: boolean;
  zoomLevel: number;
  activeQuestionKey?: string;
  questionSummaries: Record<string, CorrectionQuestionSummary>;
  /** Last questionDocId atomically synchronized in questionSummaries (enforced by Firestore Rules getAfter) */
  lastUpdatedQuestionDocId?: string;
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
}

/**
 * Independent per-question annotation document.
 * Stored at: `/exam_correction_workspaces/{workspaceId}/question_annotations/{questionDocId}`
 *
 * Strictly keyed by stable question key (never by array index).
 */
export interface QuestionAnnotationDoc {
  id: string;
  workspaceId: string;
  teacherId: string;
  examId: string;
  /** Canonical stable key resolved from source Question.id / Question.questionId / content hash */
  questionKey: string;
  /** Original raw identifier from the source examination question */
  sourceQuestionId: string;
  /** Short deterministic fingerprint of question stem text to detect source edits without overwriting ink */
  questionStemFingerprint?: string;
  /** Visible solution sheet height in logical pixels (shrinking never deletes strokes below this height) */
  areaHeightPx: number;
  minHeightPx: number;
  paperStyle?: PaperBackgroundStyle;
  /** Inline strokes bounded by conservative serialized UTF-8 byte budget */
  strokes: InkStroke[];
  /** Number of overflow stroke_chunks subcollection documents (0 for standard questions) */
  overflowChunkCount: number;
  /** Copy-on-write chunk generation token ('none' when overflowChunkCount === 0) */
  chunkGeneration: string;
  /** Total stroke count across inline strokes + all overflow chunks */
  strokeCount: number;
  /** Measured UTF-8 byte size of this parent annotation document */
  inlineByteSizeEstimate: number;
  /** Measured total UTF-8 byte size across parent annotation + all active overflow chunks */
  totalByteSizeEstimate: number;
  /** Deepest Y coordinate across all strokes (including strokes hidden below areaHeightPx) */
  contentMaxY: number;
  /** Strictly monotonic optimistic concurrency revision (1 on create, prev + 1 on update) */
  revision?: number;
  schemaVersion: 1;
  updatedAt: string;
}

/**
 * Overflow stroke chunk document used only when a single question's serialized payload
 * exceeds the conservative inline byte budget.
 * Stored at: `/exam_correction_workspaces/{workspaceId}/question_annotations/{questionDocId}/stroke_chunks/{chunkId}`
 */
export interface StrokeChunkDoc {
  id: string;
  workspaceId: string;
  teacherId: string;
  /** Parent examination ID bound to workspace.examId and enforced by Firestore Rules */
  examId?: string;
  questionDocId: string;
  /** Copy-on-write generation token linking this chunk strictly to one committed annotation revision */
  generation: string;
  chunkIndex: number;
  strokes: InkStroke[];
  strokeCount: number;
  /** Client-reported UTF-8 byte estimate (NOT independently proven by Rules; 1 MiB hard cap enforced by Firestore Engine) */
  byteSizeEstimate: number;
  schemaVersion: 1;
  updatedAt: string;
}

/**
 * Fully rehydrated in-memory annotation record for a single question (inline + overflow chunks merged).
 */
export interface HydratedQuestionAnnotation extends Omit<QuestionAnnotationDoc, 'strokes'> {
  strokes: InkStroke[];
  /** Indicates whether all referenced overflow chunks for the committed generation were present */
  integrityStatus?: 'ok' | 'incomplete_chunks';
  /** Missing chunk indexes if integrityStatus === 'incomplete_chunks' */
  missingChunkIndices?: number[];
}

/**
 * Structured persistence result supporting non-destructive error reporting and retry handling.
 */
export interface CorrectionSaveResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  warnings?: string[];
  staleCleanupFailed?: boolean;
  retryable: boolean;
  code?:
    | 'validation_error'
    | 'payload_too_large'
    | 'permission_denied'
    | 'revision_conflict'
    | 'network_or_storage';
  conflictInfo?: {
    expectedRevision: number;
    actualRevision: number;
  };
}

/**
 * Reconciled question entry ready for read-only rendering in the Chữa đề workspace.
 */
export interface CorrectionResolvedQuestion {
  /** Stable annotation mapping key (never a bare array index) */
  questionKey: string;
  /** Collision-safe Firestore document ID derived from questionKey */
  annotationDocId: string;
  /** 1-based display number in the source examination's preserved order */
  displayNumber: number;
  /** Section ID inferred or explicitly set on the question */
  sectionId?: StandardExamSectionId;
  /** Read-only source question (answer keys stripped) */
  question: Question;
  /** Resolved shared stimulus group if this question belongs to one */
  stimulusGroup?: SharedStimulusGroup;
  /** 1-based position within its shared stimulus group */
  stimulusPosition?: number;
  /** Total linked questions in its shared stimulus group */
  stimulusTotal?: number;
  /** Display numbers of all questions linked to the same shared stimulus group */
  stimulusDisplayNumbers?: number[];
  /** True if this is the first question of a shared stimulus group in continuous notebook order */
  isFirstInStimulusGroup: boolean;
  /** True if the source question stem text changed since the annotation was last saved */
  sourceStemChanged: boolean;
}

/**
 * Result of reconciling live source examination questions with persisted annotations.
 */
export interface ReconciledWorkspaceQuestions {
  items: CorrectionResolvedQuestion[];
  /** Persisted annotations whose source question was removed from the source exam (preserved, never deleted) */
  orphanedAnnotations: HydratedQuestionAnnotation[];
  /** Whether the source exam's question set or update timestamp differs from workspace snapshot */
  sourceExamChanged: boolean;
  changeSummary: {
    addedQuestionKeys: string[];
    removedQuestionKeys: string[];
    reordered: boolean;
    updatedTimestampChanged: boolean;
  };
}

/**
 * Validation result for strokes and annotation payloads.
 */
export interface PayloadValidationResult {
  valid: boolean;
  errors: string[];
}
