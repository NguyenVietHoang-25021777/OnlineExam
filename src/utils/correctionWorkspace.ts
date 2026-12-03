import type {
  Examination,
  ExamSectionConfig,
  Question,
  QuestionDiagram,
  QuestionOption,
  SharedStimulusGroup,
  SharedStimulusTable,
} from '../types/index.js';
import type {
  CorrectionResolvedQuestion,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  InkToolType,
  PaperBackgroundStyle,
  PayloadValidationResult,
  QuestionAnnotationDoc,
  ReconciledWorkspaceQuestions,
  StrokeChunkDoc,
} from '../types/correction.js';
import {
  getQuestionStem,
  inferStandardSectionId,
  TRUE_FALSE_STATEMENT_KEYS,
} from './examStandard.js';

// ============================================================================
// 1. STORAGE SAFETY LIMITS & CONSTANTS
// ============================================================================

/** Logical width (CSS px) of the central paper writing sheet */
export const CORRECTION_LOGICAL_SHEET_WIDTH = 900;

/** Default, minimum, and maximum solution sheet heights (logical CSS px) */
export const DEFAULT_SOLUTION_HEIGHT_PX = 360;
export const MIN_SOLUTION_HEIGHT_PX = 220;
export const MAX_SOLUTION_HEIGHT_PX = 12000;

/** Firestore document hard limit is 1,048,576 bytes (1 MiB). We enforce conservative safety margins. */
export const FIRESTORE_HARD_DOC_LIMIT_BYTES = 1_048_576;
export const SAFE_INLINE_ANNOTATION_BYTES = 500_000;
export const SAFE_ANNOTATION_DOC_BYTES = 650_000;
export const SAFE_STROKE_CHUNK_BYTES = 440_000;
export const SAFE_CHUNK_DOC_BYTES = 550_000;
export const MAX_TOTAL_ANNOTATION_BYTES = 15_000_000;

export const MAX_INLINE_STROKES_PER_DOC = 1500;
export const MAX_STROKES_PER_CHUNK = 1200;
export const MAX_OVERFLOW_CHUNKS_PER_QUESTION = 32;
export const MAX_TOTAL_STROKES_PER_QUESTION = 40_000;
export const MAX_POINTS_PER_STROKE = 12000; // 4,000 (x,y,p) vertices
export const MAX_WORKSPACE_QUESTION_SUMMARIES = 300;

export const MAX_TEXT_ANNOTATION_LENGTH = 2000;
export const MIN_TEXT_FONT_SIZE = 10;
export const MAX_TEXT_FONT_SIZE = 72;

export const VALID_INK_TOOLS: ReadonlySet<InkToolType> = new Set([
  'pen',
  'highlighter',
  'line',
  'arrow',
  'rect',
  'ellipse',
  'text',
]);

export const VALID_INK_BLEND_MODES: ReadonlySet<string> = new Set([
  'source-over',
  'multiply',
]);

const ALLOWED_STROKE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'tool',
  'color',
  'width',
  'opacity',
  'points',
  'bbox',
  'createdAtMs',
  'updatedAtMs',
  'text',
  'fontSize',
  'blendMode',
]);

export const VALID_PAPER_STYLES: ReadonlySet<PaperBackgroundStyle> = new Set([
  'blank',
  'lined',
  'grid',
  'dot',
]);

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const FIRESTORE_SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

// ============================================================================
// 2. DETERMINISTIC HASHING & COLLISION-SAFE IDENTIFIERS
// ============================================================================

/**
 * Deterministic 64-bit FNV-1a hash (returned as 16 lowercase hex chars)
 * implemented via two independent 32-bit hashes so it works identically in browser & Node.
 */
export function stableHashHex(input: string): string {
  const str = String(input ?? '');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch ^ ((i & 0xff) + 17);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

function sanitizeIdFragment(raw: string, maxLen: number): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return 'x';
  return cleaned.slice(0, maxLen);
}

/**
 * Builds a deterministic, collision-safe, Firestore-valid workspace document ID
 * for a `(teacherId, examId, sessionKey)` tuple.
 *
 * - Default session (`sessionKey = 'default'`) guarantees one canonical workspace
 *   per teacher + exam (no accidental duplicates).
 * - Passing a distinct `sessionKey` enables future multi-session support with zero migration.
 * - Includes a 64-bit hash of the raw tuple so two distinct IDs that sanitize to the same
 *   slug can never collide.
 */
export function buildCorrectionWorkspaceId(
  teacherId: string,
  examId: string,
  sessionKey: string = 'default'
): string {
  const cleanTeacher = String(teacherId || '').trim();
  const cleanExam = String(examId || '').trim();
  const cleanSession = String(sessionKey || 'default').trim() || 'default';
  if (!cleanTeacher || !cleanExam) {
    throw new Error('teacherId and examId are required to derive a correction workspace ID.');
  }

  const hash = stableHashHex(`${cleanTeacher}\u001f${cleanExam}\u001f${cleanSession}`);
  const tSlug = sanitizeIdFragment(cleanTeacher, 18);
  const eSlug = sanitizeIdFragment(cleanExam, 28);
  const sSlug = cleanSession === 'default' ? '' : `_${sanitizeIdFragment(cleanSession, 16)}`;
  const id = `cw_${tSlug}_${eSlug}${sSlug}_${hash}`;
  return id.slice(0, 128);
}

/**
 * Computes a short deterministic fingerprint of a question's stem text
 * so source text edits can be detected non-destructively.
 */
export function computeQuestionStemFingerprint(question: Partial<Question>): string {
  const stem = getQuestionStem(question).replace(/\s+/g, ' ').trim();
  return stableHashHex(stem).slice(0, 12);
}

/**
 * Resolves a stable identifier for a single question.
 *
 * Priority:
 *  1. `question.id` (trimmed, non-empty)
 *  2. `question.questionId` (trimmed, non-empty)
 *  3. Deterministic content fingerprint (`legacy_<hash>`) — NEVER bare array index.
 */
export function resolveStableQuestionKey(question: Partial<Question>): string {
  const primary = typeof question.id === 'string' ? question.id.trim() : '';
  if (primary) return primary;

  const alias = typeof question.questionId === 'string' ? question.questionId.trim() : '';
  if (alias) return alias;

  const stem = getQuestionStem(question);
  const optionsSig = Array.isArray(question.options)
    ? question.options.map((o) => `${o.label || o.id || ''}:${o.content || o.text || ''}`).join('|')
    : '';
  const typeSig = question.questionType || question.type || 'single_choice';
  return `legacy_${stableHashHex(`${typeSig}\u001f${stem}\u001f${optionsSig}`)}`;
}

/**
 * Resolves stable, unique keys for an ordered list of questions without relying on array index.
 * If a malformed legacy exam contains duplicate IDs, subsequent duplicates receive a deterministic
 * occurrence suffix (`__dup2`, etc.) while keeping the first instance's exact key intact.
 */
export function resolveStableQuestionKeysForExam(questions: Question[]): string[] {
  const seenCounts = new Map<string, number>();
  return (questions || []).map((q) => {
    const base = resolveStableQuestionKey(q);
    const count = (seenCounts.get(base) || 0) + 1;
    seenCounts.set(base, count);
    return count === 1 ? base : `${base}__dup${count}`;
  });
}

/**
 * Converts any stable `questionKey` into a collision-safe Firestore document ID
 * conforming strictly to `^[a-zA-Z0-9_-]{1,128}$`.
 */
export function toAnnotationDocId(questionKey: string): string {
  const clean = String(questionKey || '').trim();
  if (!clean) {
    throw new Error('questionKey is required to derive an annotation document ID.');
  }
  const hash = stableHashHex(clean);
  const slug = sanitizeIdFragment(clean, 48);
  return `qa_${slug}_${hash}`;
}

/**
 * Generates a unique, Firestore-ID-safe copy-on-write generation token for overflow chunks.
 */
export function generateChunkGenerationId(seed?: string): string {
  const timePart = Date.now().toString(36);
  let randPart: string;
  if (seed) {
    randPart = stableHashHex(seed).slice(0, 10);
  } else if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(2);
    crypto.getRandomValues(buf);
    randPart = `${buf[0].toString(16).padStart(8, '0')}${buf[1].toString(16).padStart(2, '0')}`.slice(0, 10);
  } else {
    randPart = Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0');
  }
  return `g_${timePart}_${randPart}`.slice(0, 48);
}

/**
 * Builds a Firestore-safe chunk document ID scoped to a copy-on-write generation token
 * so in-flight saves never overwrite committed chunks from the previous revision.
 */
export function buildStrokeChunkId(chunkIndex: number, generation?: string): string {
  const idx = Math.max(0, Math.floor(chunkIndex));
  const padded = String(idx).padStart(4, '0');
  const cleanGen = generation ? sanitizeIdFragment(generation, 48) : '';
  if (cleanGen && cleanGen !== 'none') {
    return `${cleanGen}_c${padded}`.slice(0, 128);
  }
  return `chunk_${padded}`;
}

export function isValidFirestoreDocId(id: string): boolean {
  return typeof id === 'string' && FIRESTORE_SAFE_ID_RE.test(id);
}

// ============================================================================
// 2B. EXPLICIT ALLOWLIST ANSWER-KEY ISOLATION SANITIZERS
// ============================================================================

function safeString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function safeFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function safeStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const filtered = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  return filtered.length > 0 ? filtered : undefined;
}

/**
 * Allowlist-maps a single diagram/image record for read-only rendering in Chữa đề.
 * Drops any unexpected or sensitive properties.
 */
export function sanitizeDiagramForCorrection(raw: unknown, fallbackIdx: number = 0): QuestionDiagram | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;

  const validSourceTypes = new Set([
    'tikz',
    'pgfplots',
    'svg',
    'uploaded_image',
    'pdf_crop',
    'latex_includegraphics',
    'placeholder',
  ]);
  const validStatuses = new Set(['rendered', 'missing_asset', 'unsupported_tikz', 'needs_review']);
  const validDisplaySizes = new Set(['sm', 'md', 'lg']);

  const sourceType =
    typeof d.sourceType === 'string' && validSourceTypes.has(d.sourceType)
      ? (d.sourceType as QuestionDiagram['sourceType'])
      : 'uploaded_image';
  const status =
    typeof d.status === 'string' && validStatuses.has(d.status)
      ? (d.status as QuestionDiagram['status'])
      : 'rendered';

  const sanitized: QuestionDiagram = {
    id: safeString(d.id)?.trim() || `diag_${fallbackIdx}`,
    sourceType,
    status,
  };

  if (typeof d.svgContent === 'string') sanitized.svgContent = d.svgContent;
  if (typeof d.imageUrl === 'string') sanitized.imageUrl = d.imageUrl;
  if (typeof d.fileId === 'string') sanitized.fileId = d.fileId;
  if (typeof d.storagePath === 'string') sanitized.storagePath = d.storagePath;
  if (typeof d.rawSource === 'string') sanitized.rawSource = d.rawSource;
  if (typeof d.referencedPath === 'string') sanitized.referencedPath = d.referencedPath;
  if (typeof d.caption === 'string') sanitized.caption = d.caption;
  if (typeof d.warning === 'string') sanitized.warning = d.warning;
  if (
    Array.isArray(d.boundingBox) &&
    d.boundingBox.length === 4 &&
    d.boundingBox.every((n) => typeof n === 'number' && Number.isFinite(n))
  ) {
    sanitized.boundingBox = [
      d.boundingBox[0],
      d.boundingBox[1],
      d.boundingBox[2],
      d.boundingBox[3],
    ];
  }
  const pageIndex = safeFiniteNumber(d.pageIndex);
  if (pageIndex !== undefined) sanitized.pageIndex = pageIndex;
  if (typeof d.displaySize === 'string' && validDisplaySizes.has(d.displaySize)) {
    sanitized.displaySize = d.displaySize as QuestionDiagram['displaySize'];
  }

  return sanitized;
}

function sanitizeDiagramsList(raw: unknown): QuestionDiagram[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw
    .map((item, idx) => sanitizeDiagramForCorrection(item, idx))
    .filter((d): d is QuestionDiagram => d !== null);
  return list.length > 0 ? list : undefined;
}

/**
 * Allowlist-maps a single answer option or True/False statement.
 * Explicitly NEVER copies `isCorrect`, `correct`, `isAnswer`, `explanation`, `feedback`, or score fields.
 */
export function sanitizeOptionForCorrection(raw: unknown, fallbackIdx: number = 0): QuestionOption | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const textVal = typeof o.text === 'string' ? o.text : typeof o.content === 'string' ? o.content : '';
  const contentVal = typeof o.content === 'string' ? o.content : textVal;
  const idVal = safeString(o.id)?.trim() || String(fallbackIdx);

  const sanitized: QuestionOption = {
    id: idVal,
    text: textVal,
    content: contentVal,
  };
  if (typeof o.label === 'string' && o.label.trim()) {
    sanitized.label = o.label.trim();
  }
  const diagrams = sanitizeDiagramsList(o.diagrams);
  if (diagrams) {
    sanitized.diagrams = diagrams;
  }
  return sanitized;
}

export function sanitizeStimulusTableForCorrection(
  raw: unknown,
  fallbackIdx: number = 0
): SharedStimulusTable | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const headers = Array.isArray(t.headers) ? t.headers.map((h) => String(h ?? '')) : [];
  const rows = Array.isArray(t.rows)
    ? t.rows
        .filter((r): r is unknown[] => Array.isArray(r))
        .map((r) => r.map((cell) => String(cell ?? '')))
    : [];
  const sanitized: SharedStimulusTable = {
    id: safeString(t.id)?.trim() || `tbl_${fallbackIdx}`,
    headers,
    rows,
  };
  if (typeof t.caption === 'string') sanitized.caption = t.caption;
  return sanitized;
}

export function sanitizeStimulusGroupForCorrection(
  raw: unknown,
  fallbackIdx: number = 0
): SharedStimulusGroup | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  const id = safeString(g.id)?.trim() || `stim_${fallbackIdx}`;
  const title = safeString(g.title) || 'Dữ kiện dùng chung';
  const content = safeString(g.content) || '';
  const linkedQuestionIds = Array.isArray(g.linkedQuestionIds)
    ? g.linkedQuestionIds.filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
    : [];

  const sanitized: SharedStimulusGroup = {
    id,
    title,
    content,
    linkedQuestionIds,
  };
  if (typeof g.introDirective === 'string') sanitized.introDirective = g.introDirective;
  const diagrams = sanitizeDiagramsList(g.diagrams);
  if (diagrams) sanitized.diagrams = diagrams;
  const images = safeStringArray(g.images);
  if (images) sanitized.images = images;
  if (Array.isArray(g.tables)) {
    const tables = g.tables
      .map((tbl, i) => sanitizeStimulusTableForCorrection(tbl, i))
      .filter((tbl): tbl is SharedStimulusTable => tbl !== null);
    if (tables.length > 0) sanitized.tables = tables;
  }
  if (Array.isArray(g.linkedQuestionNumbers)) {
    const nums = g.linkedQuestionNumbers.filter(
      (n): n is number => typeof n === 'number' && Number.isFinite(n)
    );
    if (nums.length > 0) sanitized.linkedQuestionNumbers = nums;
  }
  return sanitized;
}

/**
 * Explicit allowlist mapper for a single source Question rendered in Chữa đề.
 * Returns ONLY safe display & identity fields; drops all answer keys, solutions,
 * rubrics, grading explanations, teacher notes, or unexpected legacy fields.
 */
export function sanitizeQuestionForCorrection(raw: unknown): Question {
  const q = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const validQuestionTypes = new Set([
    'single_choice',
    'multiple_choice',
    'true_false',
    'short_answer',
    'fill_in_the_blank',
    'numeric',
    'essay',
  ]);
  const validDifficulties = new Set(['easy', 'medium', 'hard']);
  const validSectionIds = new Set(['part_1_mcq', 'part_2_tf', 'part_3_short', 'part_4_essay']);

  const rawType =
    typeof q.type === 'string' && validQuestionTypes.has(q.type)
      ? (q.type as Question['questionType'])
      : typeof q.questionType === 'string' && validQuestionTypes.has(q.questionType)
      ? (q.questionType as Question['questionType'])
      : 'single_choice';

  const questionText =
    typeof q.questionText === 'string'
      ? q.questionText
      : typeof q.content === 'string'
      ? q.content
      : '';
  const content = typeof q.content === 'string' ? q.content : questionText;

  const sanitized: Question = {
    id: safeString(q.id)?.trim() || '',
    questionText,
    content,
    subjectId: safeString(q.subjectId) || '',
    questionType: rawType,
    type: rawType,
    options: Array.isArray(q.options)
      ? q.options
          .map((opt, idx) => sanitizeOptionForCorrection(opt, idx))
          .filter((opt): opt is QuestionOption => opt !== null)
      : [],
    difficulty:
      typeof q.difficulty === 'string' && validDifficulties.has(q.difficulty)
        ? (q.difficulty as Question['difficulty'])
        : 'medium',
    points: safeFiniteNumber(q.points) ?? 0,
    createdAt: safeString(q.createdAt) || '',
  };

  if (typeof q.questionId === 'string' && q.questionId.trim()) {
    sanitized.questionId = q.questionId.trim();
  }
  const order = safeFiniteNumber(q.order);
  if (order !== undefined) sanitized.order = order;
  if (typeof q.latexSource === 'string') sanitized.latexSource = q.latexSource;
  if (typeof q.sectionId === 'string' && validSectionIds.has(q.sectionId)) {
    sanitized.sectionId = q.sectionId as Question['sectionId'];
  }
  if (typeof q.subjectName === 'string') sanitized.subjectName = q.subjectName;
  if (typeof q.topicId === 'string') sanitized.topicId = q.topicId;
  if (typeof q.topicName === 'string') sanitized.topicName = q.topicName;
  if (typeof q.skillId === 'string') sanitized.skillId = q.skillId;
  if (typeof q.skillName === 'string') sanitized.skillName = q.skillName;
  if (typeof q.stimulusGroupId === 'string' && q.stimulusGroupId.trim()) {
    sanitized.stimulusGroupId = q.stimulusGroupId.trim();
  }
  const stimIdx = safeFiniteNumber(q.stimulusQuestionIndex);
  if (stimIdx !== undefined) sanitized.stimulusQuestionIndex = stimIdx;
  if (typeof q.updatedAt === 'string') sanitized.updatedAt = q.updatedAt;

  const diagrams = sanitizeDiagramsList(q.diagrams);
  if (diagrams) sanitized.diagrams = diagrams;
  const images = safeStringArray(q.images);
  if (images) sanitized.images = images;

  return sanitized;
}

function sanitizeSectionConfigForCorrection(raw: unknown): ExamSectionConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const validSectionIds = new Set(['part_1_mcq', 'part_2_tf', 'part_3_short', 'part_4_essay']);
  const validQuestionTypes = new Set([
    'single_choice',
    'multiple_choice',
    'true_false',
    'short_answer',
    'fill_in_the_blank',
    'numeric',
    'essay',
  ]);
  if (typeof s.id !== 'string' || !validSectionIds.has(s.id)) return null;
  const questionType =
    typeof s.questionType === 'string' && validQuestionTypes.has(s.questionType)
      ? (s.questionType as ExamSectionConfig['questionType'])
      : 'single_choice';
  return {
    id: s.id as ExamSectionConfig['id'],
    title: safeString(s.title) || '',
    description: safeString(s.description) || '',
    questionType,
    questionCount: safeFiniteNumber(s.questionCount) ?? 0,
    pointsPerQuestion: safeFiniteNumber(s.pointsPerQuestion) ?? 0,
    maxPoints: safeFiniteNumber(s.maxPoints) ?? 0,
    ...(safeFiniteNumber(s.totalPoints) !== undefined
      ? { totalPoints: safeFiniteNumber(s.totalPoints) }
      : {}),
  };
}

/**
 * Explicit allowlist mapper for an Examination loaded into the Chữa đề workspace.
 *
 * Guarantees:
 * - Only safe display, classification, stimulus, and question rendering fields are copied.
 * - No answer keys, explanations, rubrics, scores, averageScore, submissionsCount,
 *   studentIds, or unexpected legacy fields can ever leak into the correction workspace.
 */
export function sanitizeExaminationForCorrection(rawExam: unknown, fallbackId?: string): Examination {
  const e = (rawExam && typeof rawExam === 'object' ? rawExam : {}) as Record<string, unknown>;
  const validStatuses = new Set([
    'draft',
    'scheduled',
    'active',
    'published',
    'completed',
    'closed',
    'archived',
  ]);

  const sanitizedQuestions = Array.isArray(e.questions)
    ? e.questions.map((q) => sanitizeQuestionForCorrection(q))
    : [];

  const sanitizedStimulusGroups = Array.isArray(e.stimulusGroups)
    ? e.stimulusGroups
        .map((g, idx) => sanitizeStimulusGroupForCorrection(g, idx))
        .filter((g): g is SharedStimulusGroup => g !== null)
    : undefined;

  const sanitizedSections = Array.isArray(e.sections)
    ? e.sections
        .map((sec) => sanitizeSectionConfigForCorrection(sec))
        .filter((sec): sec is ExamSectionConfig => sec !== null)
    : undefined;

  const sanitized: Examination = {
    id: safeString(e.id)?.trim() || fallbackId || '',
    teacherId: safeString(e.teacherId) || '',
    title: safeString(e.title) || 'Đề thi chưa đặt tên',
    classIds: [],
    subjectId: safeString(e.subjectId) || '',
    subjectName: safeString(e.subjectName) || '',
    durationMinutes: safeFiniteNumber(e.durationMinutes) ?? 0,
    totalQuestions: safeFiniteNumber(e.totalQuestions) ?? sanitizedQuestions.length,
    totalPoints: safeFiniteNumber(e.totalPoints) ?? 0,
    status:
      typeof e.status === 'string' && validStatuses.has(e.status)
        ? (e.status as Examination['status'])
        : 'draft',
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions: sanitizedQuestions,
    createdAt: safeString(e.createdAt) || '',
    updatedAt: safeString(e.updatedAt) || '',
  };

  if (e.type === 'homework' || e.type === 'examination') sanitized.type = e.type;
  if (typeof e.isHomeworkQuiz === 'boolean') sanitized.isHomeworkQuiz = e.isHomeworkQuiz;
  if (e.practiceCategory === 'classroom_topic' || e.practiceCategory === 'thptqg') {
    sanitized.practiceCategory = e.practiceCategory;
  }
  if (typeof e.gradeLevel === 'string') sanitized.gradeLevel = e.gradeLevel;
  if (typeof e.curriculumChapterId === 'string') {
    sanitized.curriculumChapterId = e.curriculumChapterId;
  }
  if (typeof e.curriculumChapterName === 'string') {
    sanitized.curriculumChapterName = e.curriculumChapterName;
  }
  if (typeof e.curriculumLessonId === 'string') {
    sanitized.curriculumLessonId = e.curriculumLessonId;
  }
  if (typeof e.curriculumLessonName === 'string') {
    sanitized.curriculumLessonName = e.curriculumLessonName;
  }
  if (typeof e.description === 'string') sanitized.description = e.description;
  if (e.templateType === 'standard_10pt' || e.templateType === 'custom') {
    sanitized.templateType = e.templateType;
  }
  if (e.examTemplateType === 'standard_10pt' || e.examTemplateType === 'custom') {
    sanitized.examTemplateType = e.examTemplateType;
  }
  if (sanitizedSections && sanitizedSections.length > 0) {
    sanitized.sections = sanitizedSections;
  }
  if (sanitizedStimulusGroups && sanitizedStimulusGroups.length > 0) {
    sanitized.stimulusGroups = sanitizedStimulusGroups;
  }

  return sanitized;
}

/**
 * Returns 4 read-only True/False statements (a, b, c, d) with NO `isCorrect` property.
 */
export function getReadOnlyTrueFalseStatements(options?: QuestionOption[]): QuestionOption[] {
  return TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
    const existing =
      options?.find(
        (o) =>
          o.label?.toLowerCase() === key ||
          o.id?.toLowerCase() === key ||
          o.id?.endsWith(`_${key}`)
      ) || options?.[idx];
    const textVal = existing?.content ?? existing?.text ?? '';
    const stmt: QuestionOption = {
      id: existing?.id || key,
      label: key,
      text: textVal,
      content: textVal,
    };
    const diagrams = sanitizeDiagramsList(existing?.diagrams);
    if (diagrams) stmt.diagrams = diagrams;
    return stmt;
  });
}

// ============================================================================
// 3. PAYLOAD BYTE MEASUREMENT, VALIDATION & OVERFLOW CHUNKING
// ============================================================================

const utf8Encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

/**
 * Measures the serialized UTF-8 JSON byte length of any Firestore-compatible value.
 * Used to guarantee documents never approach Firestore's 1 MiB ceiling regardless of stroke density.
 */
export function measureSerializedPayloadBytes(value: unknown): number {
  const json = JSON.stringify(value ?? null);
  if (!json) return 0;
  if (utf8Encoder) {
    return utf8Encoder.encode(json).byteLength;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(json, 'utf8');
  }
  return json.length * 2;
}

/**
 * Clamps solution area height to valid bounds.
 */
export function clampSolutionHeight(heightPx: number): number {
  if (!Number.isFinite(heightPx)) return DEFAULT_SOLUTION_HEIGHT_PX;
  return Math.round(
    Math.min(MAX_SOLUTION_HEIGHT_PX, Math.max(MIN_SOLUTION_HEIGHT_PX, heightPx))
  );
}

/**
 * Computes the axis-aligned bounding box and deepest Y from a flat points array `[x0,y0,p0,...]`.
 */
export function computePointsBBox(points: number[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (!Array.isArray(points) || points.length < 3) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 2 < points.length; i += 3) {
    const x = points[i];
    const y = points[i + 1];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  return { minX, minY, maxX, maxY };
}

const ALLOWED_BBOX_KEYS: ReadonlySet<string> = new Set(['minX', 'minY', 'maxX', 'maxY']);
const MAX_STROKE_TIMESTAMP_MS = 9_999_999_999_999;

/**
 * Validates a single vector ink stroke (structure, tool, color, numeric coordinates & pressure).
 */
export function validateInkStroke(stroke: InkStroke): PayloadValidationResult {
  const errors: string[] = [];
  if (!stroke || typeof stroke !== 'object' || Array.isArray(stroke)) {
    return { valid: false, errors: ['Stroke must be a plain object.'] };
  }
  if (!isValidFirestoreDocId(stroke.id)) {
    errors.push('Stroke id must match ^[a-zA-Z0-9_-]{1,128}$.');
  }
  if (!VALID_INK_TOOLS.has(stroke.tool)) {
    errors.push(`Unsupported ink tool: ${String(stroke.tool)}.`);
  }
  if (typeof stroke.color !== 'string' || !HEX_COLOR_RE.test(stroke.color)) {
    errors.push(`Invalid stroke color: ${String(stroke.color)}.`);
  }
  if (typeof stroke.width !== 'number' || !Number.isFinite(stroke.width) || stroke.width < 0.5 || stroke.width > 64) {
    errors.push('Stroke width must be a finite number between 0.5 and 64.');
  }
  if (typeof stroke.opacity !== 'number' || !Number.isFinite(stroke.opacity) || stroke.opacity < 0.05 || stroke.opacity > 1) {
    errors.push('Stroke opacity must be a finite number between 0.05 and 1.');
  }
  if (
    !Array.isArray(stroke.points) ||
    stroke.points.length < 3 ||
    stroke.points.length % 3 !== 0 ||
    stroke.points.length > MAX_POINTS_PER_STROKE
  ) {
    errors.push(`Stroke points must be a flat [x,y,p,...] array of 3..${MAX_POINTS_PER_STROKE} numbers divisible by 3.`);
  } else {
    for (let i = 0; i < stroke.points.length; i += 3) {
      const x = stroke.points[i];
      const y = stroke.points[i + 1];
      const p = stroke.points[i + 2];
      if (typeof x !== 'number' || !Number.isFinite(x) || x < -2000 || x > 20000) {
        errors.push(`Invalid X coordinate at index ${i}.`);
        break;
      }
      if (typeof y !== 'number' || !Number.isFinite(y) || y < -2000 || y > MAX_SOLUTION_HEIGHT_PX + 2000) {
        errors.push(`Invalid Y coordinate at index ${i + 1}.`);
        break;
      }
      if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > 1) {
        errors.push(`Invalid pressure value at index ${i + 2}.`);
        break;
      }
    }
  }
  if (!stroke.bbox || typeof stroke.bbox !== 'object' || Array.isArray(stroke.bbox)) {
    errors.push('Stroke bbox is required.');
  } else {
    const bboxObj = stroke.bbox as unknown as Record<string, unknown>;
    const bboxKeys = Object.keys(bboxObj);
    const hasUnexpectedBboxKey = bboxKeys.some((k) => !ALLOWED_BBOX_KEYS.has(k));
    const { minX, minY, maxX, maxY } = stroke.bbox;
    if (
      hasUnexpectedBboxKey ||
      typeof minX !== 'number' ||
      typeof minY !== 'number' ||
      typeof maxX !== 'number' ||
      typeof maxY !== 'number' ||
      !Number.isFinite(minX) ||
      !Number.isFinite(minY) ||
      !Number.isFinite(maxX) ||
      !Number.isFinite(maxY) ||
      minX > maxX ||
      minY > maxY ||
      minX < -2000 ||
      maxX > 20000 ||
      minY < -2000 ||
      maxY > MAX_SOLUTION_HEIGHT_PX + 2000
    ) {
      errors.push('Stroke bbox coordinates or keys are invalid.');
    }
  }
  if (
    typeof stroke.createdAtMs !== 'number' ||
    !Number.isFinite(stroke.createdAtMs) ||
    stroke.createdAtMs < 0 ||
    stroke.createdAtMs > MAX_STROKE_TIMESTAMP_MS
  ) {
    errors.push('Stroke createdAtMs must be a non-negative finite timestamp.');
  }
  if (
    stroke.updatedAtMs !== undefined &&
    (typeof stroke.updatedAtMs !== 'number' ||
      !Number.isFinite(stroke.updatedAtMs) ||
      stroke.updatedAtMs < 0 ||
      stroke.updatedAtMs > MAX_STROKE_TIMESTAMP_MS)
  ) {
    errors.push('Stroke updatedAtMs must be a non-negative finite timestamp.');
  }
  if (stroke.tool === 'text') {
    if (typeof stroke.text !== 'string' || stroke.text.length > MAX_TEXT_ANNOTATION_LENGTH) {
      errors.push(`Text annotation content must be a string up to ${MAX_TEXT_ANNOTATION_LENGTH} characters.`);
    }
    if (
      stroke.fontSize !== undefined &&
      (typeof stroke.fontSize !== 'number' ||
        !Number.isFinite(stroke.fontSize) ||
        stroke.fontSize < MIN_TEXT_FONT_SIZE ||
        stroke.fontSize > MAX_TEXT_FONT_SIZE)
    ) {
      errors.push(`Text fontSize must be a finite number between ${MIN_TEXT_FONT_SIZE} and ${MAX_TEXT_FONT_SIZE}.`);
    }
  } else {
    if (stroke.text !== undefined && (typeof stroke.text !== 'string' || stroke.text.length > MAX_TEXT_ANNOTATION_LENGTH)) {
      errors.push(`Stroke text must be a string up to ${MAX_TEXT_ANNOTATION_LENGTH} characters.`);
    }
    if (
      stroke.fontSize !== undefined &&
      (typeof stroke.fontSize !== 'number' ||
        !Number.isFinite(stroke.fontSize) ||
        stroke.fontSize < MIN_TEXT_FONT_SIZE ||
        stroke.fontSize > MAX_TEXT_FONT_SIZE)
    ) {
      errors.push(`Stroke fontSize must be a finite number between ${MIN_TEXT_FONT_SIZE} and ${MAX_TEXT_FONT_SIZE}.`);
    }
  }
  if (stroke.blendMode !== undefined && !VALID_INK_BLEND_MODES.has(stroke.blendMode)) {
    errors.push(`Unsupported stroke blendMode: ${String(stroke.blendMode)}.`);
  }
  for (const key of Object.keys(stroke)) {
    if (!ALLOWED_STROKE_KEYS.has(key)) {
      errors.push(`Unexpected stroke field: ${key}.`);
      break;
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates an entire list of strokes before persisting.
 */
export function validateStrokesList(strokes: InkStroke[]): PayloadValidationResult {
  if (!Array.isArray(strokes)) {
    return { valid: false, errors: ['strokes must be an array.'] };
  }
  const errors: string[] = [];
  for (let i = 0; i < strokes.length; i++) {
    const res = validateInkStroke(strokes[i]);
    if (!res.valid) {
      errors.push(`Stroke[${i}]: ${res.errors[0]}`);
      if (errors.length >= 5) break;
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Byte-aware partitioning of a question's strokes into:
 *  - `inlineStrokes`: fits comfortably inside the primary `question_annotations/{questionDocId}` doc
 *  - `overflowChunks`: zero or more `stroke_chunks/{chunkId}` arrays, each strictly under `chunkByteLimit`
 *
 * Never assumes a fixed stroke count equals a fixed byte size; measures actual serialized UTF-8 bytes
 * so dense stylus paths split earlier while short marks pack efficiently.
 */
export function partitionStrokesForStorage(
  strokes: InkStroke[],
  options?: {
    inlineByteLimit?: number;
    chunkByteLimit?: number;
    maxInlineStrokes?: number;
    maxStrokesPerChunk?: number;
    maxChunks?: number;
  }
): {
  inlineStrokes: InkStroke[];
  overflowChunks: InkStroke[][];
  inlineBytes: number;
  overflowByteSizes: number[];
  exceededMaxChunks: boolean;
} {
  const inlineByteLimit = options?.inlineByteLimit ?? SAFE_INLINE_ANNOTATION_BYTES;
  const chunkByteLimit = options?.chunkByteLimit ?? SAFE_STROKE_CHUNK_BYTES;
  const maxInlineStrokes = options?.maxInlineStrokes ?? MAX_INLINE_STROKES_PER_DOC;
  const maxStrokesPerChunk = options?.maxStrokesPerChunk ?? MAX_STROKES_PER_CHUNK;
  const maxChunks = options?.maxChunks ?? MAX_OVERFLOW_CHUNKS_PER_QUESTION;

  const inlineStrokes: InkStroke[] = [];
  let inlineBytes = 2; // '[]'

  let idx = 0;
  for (; idx < strokes.length; idx++) {
    const stroke = strokes[idx];
    const strokeBytes = measureSerializedPayloadBytes(stroke) + 1;
    if (
      inlineStrokes.length >= maxInlineStrokes ||
      (inlineStrokes.length > 0 && inlineBytes + strokeBytes > inlineByteLimit)
    ) {
      break;
    }
    if (inlineStrokes.length === 0 && strokeBytes > inlineByteLimit) {
      // Single pathological stroke still overflows inline budget; place into overflow chunk check below
      break;
    }
    inlineStrokes.push(stroke);
    inlineBytes += strokeBytes;
  }

  const overflowChunks: InkStroke[][] = [];
  const overflowByteSizes: number[] = [];
  let exceededMaxChunks = false;

  if (idx < strokes.length) {
    let currentChunk: InkStroke[] = [];
    let currentBytes = 2;

    for (; idx < strokes.length; idx++) {
      const stroke = strokes[idx];
      const strokeBytes = measureSerializedPayloadBytes(stroke) + 1;

      if (strokeBytes > chunkByteLimit) {
        // Single stroke alone exceeds chunk budget
        exceededMaxChunks = true;
        break;
      }

      const wouldOverflowChunk =
        currentChunk.length >= maxStrokesPerChunk ||
        (currentChunk.length > 0 && currentBytes + strokeBytes > chunkByteLimit);

      if (wouldOverflowChunk) {
        overflowChunks.push(currentChunk);
        overflowByteSizes.push(currentBytes);
        if (overflowChunks.length >= maxChunks) {
          exceededMaxChunks = true;
          currentChunk = [];
          break;
        }
        currentChunk = [];
        currentBytes = 2;
      }

      currentChunk.push(stroke);
      currentBytes += strokeBytes;
    }

    if (currentChunk.length > 0) {
      if (overflowChunks.length >= maxChunks) {
        exceededMaxChunks = true;
      } else {
        overflowChunks.push(currentChunk);
        overflowByteSizes.push(currentBytes);
      }
    }
  }

  return {
    inlineStrokes,
    overflowChunks,
    inlineBytes,
    overflowByteSizes,
    exceededMaxChunks,
  };
}

/**
 * Reassembles a `QuestionAnnotationDoc` and its committed generation's ordered `StrokeChunkDoc[]`
 * into a single hydrated record.
 *
 * Failure-safety guarantees:
 * - Strictly filters chunks by `doc.chunkGeneration` (when `overflowChunkCount > 0`) so uncommitted
 *   in-flight chunks or stale previous-generation chunks from a failed cleanup are NEVER mixed in.
 * - Deduplicates by `chunkIndex` within `[0, overflowChunkCount - 1]`.
 * - Verifies every expected chunk index `0 .. overflowChunkCount - 1` exists; if any chunk is
 *   missing, surfaces `integrityStatus: 'incomplete_chunks'` and `missingChunkIndices`.
 */
export function hydrateQuestionAnnotation(
  doc: QuestionAnnotationDoc,
  chunks: StrokeChunkDoc[] = []
): HydratedQuestionAnnotation {
  const expectedCount = Math.max(0, Math.floor(doc.overflowChunkCount || 0));
  const activeGeneration = doc.chunkGeneration || 'none';
  const allStrokes: InkStroke[] = [...(Array.isArray(doc.strokes) ? doc.strokes : [])];
  const missingChunkIndices: number[] = [];

  if (expectedCount > 0) {
    const byIndex = new Map<number, StrokeChunkDoc>();
    for (const ch of chunks || []) {
      if (!ch || typeof ch.chunkIndex !== 'number' || !Number.isInteger(ch.chunkIndex)) continue;
      if (ch.chunkIndex < 0 || ch.chunkIndex >= expectedCount) continue;
      // Strict generation isolation: never merge chunks from a different generation
      if (activeGeneration !== 'none' && ch.generation && ch.generation !== activeGeneration) {
        continue;
      }
      if (!byIndex.has(ch.chunkIndex)) {
        byIndex.set(ch.chunkIndex, ch);
      }
    }

    for (let idx = 0; idx < expectedCount; idx++) {
      const ch = byIndex.get(idx);
      if (!ch) {
        missingChunkIndices.push(idx);
      } else if (Array.isArray(ch.strokes) && ch.strokes.length > 0) {
        allStrokes.push(...ch.strokes);
      }
    }
  }

  const contentMaxY = computeContentMaxY(allStrokes, doc.contentMaxY);
  return {
    ...doc,
    strokes: allStrokes,
    strokeCount: allStrokes.length,
    contentMaxY,
    integrityStatus: missingChunkIndices.length > 0 ? 'incomplete_chunks' : 'ok',
    ...(missingChunkIndices.length > 0 ? { missingChunkIndices } : {}),
  };
}

export function computeContentMaxY(strokes: InkStroke[], fallback: number = 0): number {
  let maxY = 0;
  for (const s of strokes || []) {
    const strokeMax = s?.bbox?.maxY;
    if (typeof strokeMax === 'number' && Number.isFinite(strokeMax) && strokeMax > maxY) {
      maxY = strokeMax;
    }
  }
  return Math.max(maxY, Number.isFinite(fallback) ? fallback : 0);
}

// ============================================================================
// 4. RECONCILIATION WITH READ-ONLY SOURCE EXAMINATION
// ============================================================================

/**
 * Reconciles the live read-only source `Examination` with persisted annotations and workspace metadata.
 *
 * Guarantees:
 * - Preserves exact source examination question order.
 * - Maps annotations strictly by stable `questionKey` (never by array index).
 * - Resolves `SharedStimulusGroup` relationships and tracks first-in-group appearance for continuous notebook mode.
 * - Preserves removed questions' annotations as `orphanedAnnotations` rather than deleting them.
 * - Flags source exam edits without overwriting existing correction work.
 */
export function reconcileWorkspaceWithSourceExam(
  rawExam: Examination,
  annotationsByKey: Record<string, HydratedQuestionAnnotation>,
  workspace?: ExamCorrectionWorkspace | null
): ReconciledWorkspaceQuestions {
  // Defensively apply explicit allowlist sanitization so sensitive fields can never enter rendering
  const exam = sanitizeExaminationForCorrection(rawExam);
  const sourceQuestions = Array.isArray(exam.questions) ? exam.questions : [];
  const resolvedKeys = resolveStableQuestionKeysForExam(sourceQuestions);

  // Build shared stimulus lookup map
  const stimulusById = new Map<string, SharedStimulusGroup>();
  for (const g of exam.stimulusGroups || []) {
    if (g?.id) stimulusById.set(g.id, g);
  }

  // Group display numbers by stimulusGroupId to show e.g. "Câu 1, 2"
  const groupDisplayNumbers = new Map<string, number[]>();
  sourceQuestions.forEach((q, idx) => {
    if (q.stimulusGroupId && stimulusById.has(q.stimulusGroupId)) {
      const list = groupDisplayNumbers.get(q.stimulusGroupId) || [];
      list.push(idx + 1);
      groupDisplayNumbers.set(q.stimulusGroupId, list);
    }
  });

  const seenStimulusGroupIds = new Set<string>();
  const liveKeySet = new Set<string>(resolvedKeys);

  const items: CorrectionResolvedQuestion[] = sourceQuestions.map((question, idx) => {
    const questionKey = resolvedKeys[idx];
    const annotationDocId = toAnnotationDocId(questionKey);
    const displayNumber = idx + 1;
    const group =
      question.stimulusGroupId && stimulusById.has(question.stimulusGroupId)
        ? stimulusById.get(question.stimulusGroupId)
        : undefined;

    let isFirstInStimulusGroup = false;
    let stimulusDisplayNumbers: number[] | undefined;
    let stimulusPosition: number | undefined;
    let stimulusTotal: number | undefined;

    if (group) {
      stimulusDisplayNumbers = groupDisplayNumbers.get(group.id) || [displayNumber];
      stimulusTotal = stimulusDisplayNumbers.length;
      const posIdx = stimulusDisplayNumbers.indexOf(displayNumber);
      stimulusPosition = posIdx >= 0 ? posIdx + 1 : question.stimulusQuestionIndex || 1;
      if (!seenStimulusGroupIds.has(group.id)) {
        seenStimulusGroupIds.add(group.id);
        isFirstInStimulusGroup = true;
      }
    }

    const existingAnnotation = annotationsByKey[questionKey];
    const liveStemFp = computeQuestionStemFingerprint(question);
    const sourceStemChanged = Boolean(
      existingAnnotation?.questionStemFingerprint &&
        existingAnnotation.questionStemFingerprint !== liveStemFp
    );

    return {
      questionKey,
      annotationDocId,
      displayNumber,
      sectionId: question.sectionId || inferStandardSectionId(question),
      question,
      stimulusGroup: group,
      stimulusPosition,
      stimulusTotal,
      stimulusDisplayNumbers,
      isFirstInStimulusGroup,
      sourceStemChanged,
    };
  });

  // Collect orphaned annotations (annotations whose source question was removed from exam)
  const orphanedAnnotations: HydratedQuestionAnnotation[] = [];
  for (const [key, ann] of Object.entries(annotationsByKey)) {
    if (!liveKeySet.has(key)) {
      orphanedAnnotations.push(ann);
    }
  }

  // Detect non-destructive source exam diff relative to workspace snapshot
  const prevKeys = workspace?.sourceQuestionKeys || [];
  const prevKeySet = new Set(prevKeys);
  const addedQuestionKeys =
    prevKeys.length > 0 ? resolvedKeys.filter((k) => !prevKeySet.has(k)) : [];
  const removedQuestionKeys =
    prevKeys.length > 0 ? prevKeys.filter((k) => !liveKeySet.has(k)) : [];

  const commonPrevOrder = prevKeys.filter((k) => liveKeySet.has(k));
  const commonLiveOrder = resolvedKeys.filter((k) => prevKeySet.has(k));
  const reordered =
    commonPrevOrder.length > 1 &&
    commonPrevOrder.length === commonLiveOrder.length &&
    commonPrevOrder.some((k, i) => commonLiveOrder[i] !== k);

  const updatedTimestampChanged = Boolean(
    workspace?.sourceExamUpdatedAt &&
      exam.updatedAt &&
      workspace.sourceExamUpdatedAt !== exam.updatedAt
  );

  const sourceExamChanged = Boolean(
    addedQuestionKeys.length > 0 ||
      removedQuestionKeys.length > 0 ||
      reordered ||
      updatedTimestampChanged ||
      items.some((item) => item.sourceStemChanged)
  );

  return {
    items,
    orphanedAnnotations,
    sourceExamChanged,
    changeSummary: {
      addedQuestionKeys,
      removedQuestionKeys,
      reordered,
      updatedTimestampChanged,
    },
  };
}
