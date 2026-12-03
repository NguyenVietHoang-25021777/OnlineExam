import type { Examination } from '../types/index.js';
import type {
  CorrectionResolvedQuestion,
  ExamCorrectionWorkspace,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
} from '../types/correction.js';
import type { QuestionAutosaveState } from './correctionAutosave.js';
import {
  clampSolutionHeight,
  CORRECTION_LOGICAL_SHEET_WIDTH,
  DEFAULT_SOLUTION_HEIGHT_PX,
  MAX_SOLUTION_HEIGHT_PX,
  validateStrokesList,
} from './correctionWorkspace.js';
import { resolveQuestionAreaHeight } from './correctionResizing.js';
import {
  computeStrokePaddedVerticalBounds,
  filterStrokesForSlice,
} from './inkSvgSerializer.js';

// ============================================================================
// 1. EXPORT CONFIGURATION & A4 GEOMETRY CONSTANTS (96 DPI)
// ============================================================================

export type PdfPaperSize = 'A4';
export type PdfPageOrientation = 'portrait' | 'landscape';
export type PdfQuestionScope = 'all' | 'selected';

export interface CorrectionPdfExportConfig {
  scope: PdfQuestionScope;
  /** Selected stable question keys when `scope === 'selected'` */
  selectedQuestionKeys: string[];
  includeOriginalQuestions: boolean;
  includeHandwriting: boolean;
  paperSize: PdfPaperSize;
  orientation: PdfPageOrientation;
  includePageNumbers: boolean;
  documentTitle: string;
}

export interface A4PageGeometry {
  paperSize: PdfPaperSize;
  orientation: PdfPageOrientation;
  pageWidthMm: number;
  pageHeightMm: number;
  /** Exact 96 DPI CSS pixel dimensions */
  pageWidthPx: number;
  pageHeightPx: number;
  marginTopPx: number;
  marginRightPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  footerReservedPx: number;
  contentWidthPx: number;
  usableContentHeightPx: number;
  /** Printed CSS pixel width of the 900-logical-px writing sheet */
  inkPrintWidthPx: number;
  /** Multiplier converting logical writing-area px -> printed CSS px */
  inkPrintScale: number;
}

/** 96 DPI conversion: 210mm = 793.7px -> 794px, 297mm = 1122.5px -> 1123px */
export const A4_PORTRAIT_MM = { width: 210, height: 297 } as const;
export const A4_LANDSCAPE_MM = { width: 297, height: 210 } as const;
export const A4_PORTRAIT_PX_96DPI = { width: 794, height: 1123 } as const;
export const A4_LANDSCAPE_PX_96DPI = { width: 1123, height: 794 } as const;

export const PDF_PAGE_MARGIN_PX = 48; // ~12.7 mm on all four sides
export const PDF_FOOTER_RESERVED_PX = 34; // Footer line + 8px top breathing room
export const PDF_QUESTION_GAP_PX = 18;
export const PDF_SOLUTION_HEADER_PX = 26;
export const PDF_CONTINUATION_HEADER_PX = 26;
export const PDF_MIN_INITIAL_SOLUTION_PRINT_PX = 140;
export const PDF_GAP_LOOKBACK_LOGICAL_PX = 140;
export const PDF_MIN_SLICE_LOGICAL_PX = 80;
export const PDF_IMAGE_PRELOAD_TIMEOUT_MS = 6000;

/**
 * Non-destructive export height padding below the deepest rendered stroke bound.
 */
export const EXPORT_HIDDEN_STROKE_BOTTOM_PAD_PX = 28;

/**
 * Matches the existing stroke validator bound (`MAX_SOLUTION_HEIGHT_PX + 2000 = 14,000 px`).
 * Interactive resizing caps at 12,000 px, but valid hidden strokes may extend up to 14,000 px
 * and must NEVER be truncated during PDF export.
 */
export const MAX_VALID_STROKE_Y = MAX_SOLUTION_HEIGHT_PX + 2000;
export const MAX_EXPORT_WRITING_HEIGHT_PX = MAX_VALID_STROKE_Y + 64;

export function createDefaultPdfExportConfig(
  examTitle: string = '',
  allQuestionKeys: string[] = []
): CorrectionPdfExportConfig {
  return {
    scope: 'all',
    selectedQuestionKeys: allQuestionKeys.slice(),
    includeOriginalQuestions: true,
    includeHandwriting: true,
    paperSize: 'A4',
    orientation: 'portrait',
    includePageNumbers: true,
    documentTitle: examTitle.trim() || 'Bài chữa đề thi',
  };
}

export function getA4PageGeometry(
  orientation: PdfPageOrientation,
  includePageNumbers: boolean = true
): A4PageGeometry {
  const isLandscape = orientation === 'landscape';
  const mm = isLandscape ? A4_LANDSCAPE_MM : A4_PORTRAIT_MM;
  const px = isLandscape ? A4_LANDSCAPE_PX_96DPI : A4_PORTRAIT_PX_96DPI;

  const marginTopPx = PDF_PAGE_MARGIN_PX;
  const marginRightPx = PDF_PAGE_MARGIN_PX;
  const marginBottomPx = PDF_PAGE_MARGIN_PX;
  const marginLeftPx = PDF_PAGE_MARGIN_PX;
  const footerReservedPx = includePageNumbers ? PDF_FOOTER_RESERVED_PX : 0;

  const contentWidthPx = px.width - marginLeftPx - marginRightPx;
  const usableContentHeightPx =
    px.height - marginTopPx - marginBottomPx - footerReservedPx;

  // Keep writing-area logical coordinates crisp (fit Portrait width; cap at 900px centered in Landscape)
  const inkPrintWidthPx = Math.min(contentWidthPx, CORRECTION_LOGICAL_SHEET_WIDTH);
  const inkPrintScale = inkPrintWidthPx / CORRECTION_LOGICAL_SHEET_WIDTH;

  return {
    paperSize: 'A4',
    orientation,
    pageWidthMm: mm.width,
    pageHeightMm: mm.height,
    pageWidthPx: px.width,
    pageHeightPx: px.height,
    marginTopPx,
    marginRightPx,
    marginBottomPx,
    marginLeftPx,
    footerReservedPx,
    contentWidthPx,
    usableContentHeightPx,
    inkPrintWidthPx,
    inkPrintScale,
  };
}

// ============================================================================
// 2. SECURITY / AUTHORIZATION & CONFIGURATION VALIDATION
// ============================================================================

export interface ExportAuthorizationInput {
  callerUid: string | null | undefined;
  callerRole: string | null | undefined;
  isAdmin?: boolean;
  workspace: Pick<ExamCorrectionWorkspace, 'id' | 'teacherId' | 'examId'> | null | undefined;
  selectedExam: Pick<Examination, 'id'> | null | undefined;
}

export interface ExportAuthorizationResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Client-side workflow safeguard verifying authenticated teacher/admin ownership
 * and workspace-to-exam binding before generating print output.
 * (Backend authorization remains strictly enforced by Firebase Auth, Firestore Rules, and /api/correction/*.)
 */
export function authorizeCorrectionPdfExport(
  input: ExportAuthorizationInput
): ExportAuthorizationResult {
  const uid = typeof input.callerUid === 'string' ? input.callerUid.trim() : '';
  if (!uid) {
    return {
      allowed: false,
      reason: 'Yêu cầu đăng nhập hợp lệ để xuất PDF bài chữa đề.',
    };
  }

  const isAdmin = Boolean(input.isAdmin || input.callerRole === 'admin');
  const isTeacher = input.callerRole === 'teacher';
  if (!isAdmin && !isTeacher) {
    return {
      allowed: false,
      reason: 'Chỉ giáo viên hoặc quản trị viên mới có quyền xuất PDF bài chữa đề.',
    };
  }

  if (!input.workspace || !input.selectedExam) {
    return {
      allowed: false,
      reason: 'Không tìm thấy không gian chữa đề hoặc đề thi nguồn.',
    };
  }

  if (!isAdmin && input.workspace.teacherId !== uid) {
    return {
      allowed: false,
      reason: 'Truy cập bị từ chối: Bạn chỉ có quyền xuất PDF từ không gian chữa đề của chính mình.',
    };
  }

  if (input.workspace.examId !== input.selectedExam.id) {
    return {
      allowed: false,
      reason: 'Mã đề thi không khớp với không gian chữa đề hiện tại.',
    };
  }

  return { allowed: true };
}

export interface ExportConfigValidationResult {
  valid: boolean;
  errors: string[];
}

export function validatePdfExportConfig(
  config: CorrectionPdfExportConfig,
  availableQuestionKeys: readonly string[]
): ExportConfigValidationResult {
  const errors: string[] = [];

  if (!config.includeOriginalQuestions && !config.includeHandwriting) {
    errors.push('Vui lòng chọn ít nhất một nội dung để xuất (Đề bài gốc hoặc Bài giải viết tay).');
  }

  if (config.paperSize !== 'A4') {
    errors.push('Khổ giấy hiện chỉ hỗ trợ A4.');
  }

  if (config.orientation !== 'portrait' && config.orientation !== 'landscape') {
    errors.push('Hướng giấy không hợp lệ.');
  }

  if (availableQuestionKeys.length === 0) {
    errors.push('Đề thi hiện không có câu hỏi nào để xuất.');
  } else if (config.scope === 'selected') {
    const validSet = new Set(availableQuestionKeys);
    const matched = (config.selectedQuestionKeys || []).filter((k) => validSet.has(k));
    if (matched.length === 0) {
      errors.push('Vui lòng chọn ít nhất một câu hỏi để xuất PDF.');
    }
  }

  return { valid: errors.length === 0, errors };
}

// ============================================================================
// 3. NON-DESTRUCTIVE HIDDEN-STROKE EFFECTIVE HEIGHT CALCULATION
// ============================================================================

export interface EffectiveExportHeightResult {
  valid: boolean;
  error?: string;
  visibleAreaHeightPx: number;
  contentBottomY: number;
  effectiveExportHeightPx: number;
  hasHiddenStrokesBelow: boolean;
}

/**
 * Computes the non-destructive export height for a question's writing area.
 *
 * Guarantees:
 * - Respects saved/local `areaHeightPx`.
 * - Includes EVERY valid stroke, even those currently hidden below a shrunk `areaHeightPx`
 *   OR extending beyond the interactive 12,000 px cap up to the validator bound (`14,000 px`).
 * - Rejects invalid/corrupted strokes instead of silently clipping them.
 * - Never mutates `strokes` or `areaHeightPx`.
 */
export function computeEffectiveExportHeight(
  areaHeightPx: number | undefined,
  strokes: readonly InkStroke[]
): EffectiveExportHeightResult {
  const visibleAreaHeightPx = clampSolutionHeight(areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX);
  const safeList = Array.isArray(strokes) ? strokes : [];

  if (safeList.length > 0) {
    const validation = validateStrokesList(safeList as InkStroke[]);
    if (!validation.valid) {
      return {
        valid: false,
        error: validation.errors[0] || 'Dữ liệu nét vẽ không hợp lệ để xuất PDF.',
        visibleAreaHeightPx,
        contentBottomY: 0,
        effectiveExportHeightPx: visibleAreaHeightPx,
        hasHiddenStrokesBelow: false,
      };
    }
  }

  let contentBottomY = 0;
  for (let i = 0; i < safeList.length; i++) {
    const s = safeList[i];
    const bounds = computeStrokePaddedVerticalBounds(s);
    if (bounds.maxY > contentBottomY) {
      contentBottomY = bounds.maxY;
    }
  }

  const requiredForContent =
    contentBottomY > 0 ? Math.ceil(contentBottomY + EXPORT_HIDDEN_STROKE_BOTTOM_PAD_PX) : 0;

  if (requiredForContent > MAX_EXPORT_WRITING_HEIGHT_PX) {
    return {
      valid: false,
      error: `Nội dung nét viết vượt quá giới hạn an toàn cho xuất PDF (${MAX_EXPORT_WRITING_HEIGHT_PX} px).`,
      visibleAreaHeightPx,
      contentBottomY,
      effectiveExportHeightPx: visibleAreaHeightPx,
      hasHiddenStrokesBelow: true,
    };
  }

  const hasHiddenStrokesBelow = contentBottomY > visibleAreaHeightPx + 1;
  const effectiveExportHeightPx = Math.max(visibleAreaHeightPx, requiredForContent);

  return {
    valid: true,
    visibleAreaHeightPx,
    contentBottomY,
    effectiveExportHeightPx,
    hasHiddenStrokesBelow,
  };
}

// ============================================================================
// 4. SHARED-STIMULUS FILTERING & EXPORT INTEGRITY ASSESSMENT
// ============================================================================

export interface PreparedExportQuestion {
  item: CorrectionResolvedQuestion;
  questionKey: string;
  annotationDocId: string;
  displayNumber: number;
  /** Recomputed over the filtered export subset (NOT blindly copied from full exam) */
  renderFullStimulus: boolean;
  /** True when a later selected question belongs to a stimulus group already printed earlier */
  renderCompactStimulusRef: boolean;
  /** Display number of the first exported question that printed this shared stimulus */
  firstExportedStimulusDisplayNumber?: number;
  strokes: readonly InkStroke[];
  visibleAreaHeightPx: number;
  effectiveExportHeightPx: number;
  hasHiddenStrokesBelow: boolean;
  paperStyle: PaperBackgroundStyle;
  strokeValidationError?: string;
}

export interface ExportIntegrityAssessment {
  canProceed: boolean;
  hiddenStrokeQuestionNumbers: number[];
  incompleteChunkQuestions: Array<{ displayNumber: number; missingCount: number }>;
  failedSaveQuestions: Array<{ displayNumber: number; error: string }>;
  invalidStrokeQuestions: Array<{ displayNumber: number; error: string }>;
  blockingReason?: string;
}

/**
 * Filters reconciled questions by export scope while preserving exact original exam order,
 * recomputing shared-stimulus visibility over the selected subset, and computing non-destructive
 * export writing heights.
 */
export function prepareExportQuestions(params: {
  reconciledItems: readonly CorrectionResolvedQuestion[];
  config: CorrectionPdfExportConfig;
  strokesByKey: Readonly<Record<string, InkStroke[]>>;
  heightsByKey: Readonly<Record<string, number>>;
  annotationsByKey: Readonly<Record<string, HydratedQuestionAnnotation>>;
  defaultPaperStyle: PaperBackgroundStyle;
}): PreparedExportQuestion[] {
  const {
    reconciledItems,
    config,
    strokesByKey,
    heightsByKey,
    annotationsByKey,
    defaultPaperStyle,
  } = params;

  const selectedSet =
    config.scope === 'selected' ? new Set(config.selectedQuestionKeys || []) : null;

  // Preserve original exam question order regardless of selection click order
  const filteredItems = selectedSet
    ? reconciledItems.filter((it) => selectedSet.has(it.questionKey))
    : reconciledItems.slice();

  // Recompute shared-stimulus group appearance dynamically over the exported subset
  const firstExportedNumberByStimulusId = new Map<string, number>();

  return filteredItems.map((item) => {
    const ann = annotationsByKey[item.questionKey];
    const strokes = strokesByKey[item.questionKey] || ann?.strokes || [];
    const localHeight = resolveQuestionAreaHeight(
      item.questionKey,
      heightsByKey,
      ann?.areaHeightPx
    );
    const heightInfo = computeEffectiveExportHeight(localHeight, strokes);
    const paperStyle = ann?.paperStyle || defaultPaperStyle;

    let renderFullStimulus = false;
    let renderCompactStimulusRef = false;
    let firstExportedStimulusDisplayNumber: number | undefined;

    if (config.includeOriginalQuestions && item.stimulusGroup?.id) {
      const gid = item.stimulusGroup.id;
      const existingFirst = firstExportedNumberByStimulusId.get(gid);
      if (existingFirst === undefined) {
        firstExportedNumberByStimulusId.set(gid, item.displayNumber);
        renderFullStimulus = true;
        firstExportedStimulusDisplayNumber = item.displayNumber;
      } else {
        renderCompactStimulusRef = true;
        firstExportedStimulusDisplayNumber = existingFirst;
      }
    }

    return {
      item,
      questionKey: item.questionKey,
      annotationDocId: item.annotationDocId,
      displayNumber: item.displayNumber,
      renderFullStimulus,
      renderCompactStimulusRef,
      firstExportedStimulusDisplayNumber,
      strokes,
      visibleAreaHeightPx: heightInfo.visibleAreaHeightPx,
      effectiveExportHeightPx: heightInfo.effectiveExportHeightPx,
      hasHiddenStrokesBelow: heightInfo.hasHiddenStrokesBelow,
      paperStyle,
      ...(heightInfo.valid ? {} : { strokeValidationError: heightInfo.error }),
    };
  });
}

/**
 * Audits selected questions for hidden strokes (informational) and integrity hazards
 * (`incomplete_chunks`, failed unsaved saves, invalid strokes) that must NEVER be silently exported.
 */
export function assessExportIntegrity(params: {
  preparedQuestions: readonly PreparedExportQuestion[];
  annotationsByKey: Readonly<Record<string, HydratedQuestionAnnotation>>;
  saveStatesByKey: Readonly<Record<string, QuestionAutosaveState>>;
  includeHandwriting: boolean;
}): ExportIntegrityAssessment {
  const { preparedQuestions, annotationsByKey, saveStatesByKey, includeHandwriting } = params;

  const hiddenStrokeQuestionNumbers: number[] = [];
  const incompleteChunkQuestions: Array<{ displayNumber: number; missingCount: number }> = [];
  const failedSaveQuestions: Array<{ displayNumber: number; error: string }> = [];
  const invalidStrokeQuestions: Array<{ displayNumber: number; error: string }> = [];

  if (includeHandwriting) {
    for (const q of preparedQuestions) {
      if (q.hasHiddenStrokesBelow) {
        hiddenStrokeQuestionNumbers.push(q.displayNumber);
      }

      const ann = annotationsByKey[q.questionKey];
      if (ann?.integrityStatus === 'incomplete_chunks') {
        incompleteChunkQuestions.push({
          displayNumber: q.displayNumber,
          missingCount: ann.missingChunkIndices?.length || 1,
        });
      }

      const saveState = saveStatesByKey[q.questionKey];
      if (saveState?.status === 'error') {
        failedSaveQuestions.push({
          displayNumber: q.displayNumber,
          error: saveState.lastError || 'Lưu bài giải thất bại.',
        });
      }

      if (q.strokeValidationError) {
        invalidStrokeQuestions.push({
          displayNumber: q.displayNumber,
          error: q.strokeValidationError,
        });
      }
    }
  }

  let blockingReason: string | undefined;
  if (incompleteChunkQuestions.length > 0) {
    const nums = incompleteChunkQuestions.map((x) => `Câu ${x.displayNumber}`).join(', ');
    blockingReason = `Phát hiện dữ liệu nét vẽ chưa tải đủ (${nums}). Vui lòng tải lại không gian trước khi xuất PDF để tránh thiếu nét.`;
  } else if (failedSaveQuestions.length > 0) {
    const nums = failedSaveQuestions.map((x) => `Câu ${x.displayNumber}`).join(', ');
    blockingReason = `Một số câu đang có lỗi lưu bài giải (${nums}). Vui lòng nhấn "Thử lại lưu" trước khi xuất PDF.`;
  } else if (invalidStrokeQuestions.length > 0) {
    const first = invalidStrokeQuestions[0];
    blockingReason = `Dữ liệu nét vẽ tại Câu ${first.displayNumber} không hợp lệ: ${first.error}`;
  }

  return {
    canProceed: !blockingReason,
    hiddenStrokeQuestionNumbers,
    incompleteChunkQuestions,
    failedSaveQuestions,
    invalidStrokeQuestions,
    blockingReason,
  };
}

// ============================================================================
// 5. TALL WRITING-AREA SLICING (WHITESPACE-GAP HEURISTIC + BOUNDARY CLIPPING)
// ============================================================================

export interface WritingAreaSlice {
  sliceIndex: number;
  sliceUid: string;
  yStart: number;
  yEnd: number;
  sliceHeight: number;
  printedHeightPx: number;
  isContinuation: boolean;
  /** True when the cut snapped cleanly to a whitespace gap rather than crossing strokes */
  snappedToGap: boolean;
  /** Original stroke references intersecting this slice (never mutated or split) */
  strokes: InkStroke[];
}

export interface SliceWritingAreaInput {
  questionDocId: string;
  strokes: readonly InkStroke[];
  effectiveExportHeightPx: number;
  logicalWidth?: number;
  printScale: number;
  firstPageAvailablePrintHeightPx: number;
  continuationPageAvailablePrintHeightPx: number;
  continuationHeaderPrintHeightPx?: number;
  lookbackLogicalPx?: number;
}

interface VerticalInterval {
  minY: number;
  maxY: number;
}

/**
 * Merges padded stroke vertical spans into sorted disjoint busy intervals so finding
 * a clean whitespace gap is O(S log S) once + O(log K) per page cut.
 */
function buildMergedBusyIntervals(strokes: readonly InkStroke[]): VerticalInterval[] {
  if (strokes.length === 0) return [];
  const spans: VerticalInterval[] = new Array(strokes.length);
  for (let i = 0; i < strokes.length; i++) {
    spans[i] = computeStrokePaddedVerticalBounds(strokes[i]);
  }
  spans.sort((a, b) => a.minY - b.minY);

  const merged: VerticalInterval[] = [spans[0]];
  for (let i = 1; i < spans.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = spans[i];
    if (curr.minY <= prev.maxY) {
      if (curr.maxY > prev.maxY) prev.maxY = curr.maxY;
    } else {
      merged.push({ minY: curr.minY, maxY: curr.maxY });
    }
  }
  return merged;
}

/**
 * Searches `[searchMinY, rawCutY]` for the lowest vertical coordinate that does not intersect
 * any busy stroke interval. Returns `null` if the entire look-back band is covered by strokes.
 */
function findCleanGapCutY(
  mergedBusy: readonly VerticalInterval[],
  searchMinY: number,
  rawCutY: number
): number | null {
  if (searchMinY >= rawCutY) return null;
  if (mergedBusy.length === 0) return rawCutY;

  // Binary search for the last interval with minY <= rawCutY
  let lo = 0;
  let hi = mergedBusy.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (mergedBusy[mid].minY <= rawCutY) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  // If rawCutY itself is already in whitespace (after the last interval starting <= rawCutY)
  if (idx === -1 || mergedBusy[idx].maxY < rawCutY) {
    return rawCutY;
  }

  // Otherwise mergedBusy[idx] covers rawCutY. Walk backward within [searchMinY, rawCutY]
  // to find the closest clean whitespace gap between mergedBusy[j-1].maxY and mergedBusy[j].minY.
  for (let j = idx; j >= 0; j--) {
    const gapEnd = mergedBusy[j].minY;
    if (gapEnd <= searchMinY) {
      return null;
    }
    const gapStart = j > 0 ? Math.max(searchMinY, mergedBusy[j - 1].maxY) : searchMinY;
    if (gapEnd > gapStart + 2) {
      // Snap cleanly inside the whitespace gap (bias toward lower part of gap for compact pages)
      const safeGapCenter = gapStart + (gapEnd - gapStart) * 0.5;
      return Math.round(safeGapCenter * 100) / 100;
    }
  }

  return null;
}

/**
 * Splits a question's writing area (`0 .. effectiveExportHeightPx`) into ordered page slices.
 *
 * Guarantees:
 * - Uses whitespace-gap heuristic within a bounded look-back region so handwritten lines are
 *   not cut in half whenever a clean gap exists.
 * - Falls back cleanly to exact tentative boundary if a tall drawing spans the entire look-back.
 * - Always enforces strict forward progress (`sliceHeight >= PDF_MIN_SLICE_LOGICAL_PX`) so
 *   zero-height slices or infinite loops are impossible.
 * - Boundary-crossing strokes remain unmodified single references appearing in both adjacent
 *   slices for lossless SVG `viewBox` viewport clipping.
 */
export function sliceWritingAreaForPages(
  input: SliceWritingAreaInput
): WritingAreaSlice[] {
  const totalHeight = Math.max(1, Math.ceil(input.effectiveExportHeightPx));
  const safeScale =
    Number.isFinite(input.printScale) && input.printScale > 0 ? input.printScale : 1;
  const continuationHeaderPx =
    input.continuationHeaderPrintHeightPx ?? PDF_CONTINUATION_HEADER_PX;
  const lookbackLogicalPx = Math.max(
    24,
    input.lookbackLogicalPx ?? PDF_GAP_LOOKBACK_LOGICAL_PX
  );

  const mergedBusy = buildMergedBusyIntervals(input.strokes);
  const slices: WritingAreaSlice[] = [];

  let cursorY = 0;
  let sliceIndex = 0;
  // Hard safety iteration guard (even 14,064px / 80px = 176 max slices)
  const maxSlices = Math.ceil(totalHeight / PDF_MIN_SLICE_LOGICAL_PX) + 16;

  while (cursorY < totalHeight && sliceIndex < maxSlices) {
    const isContinuation = sliceIndex > 0;
    const rawAvailPrintH = isContinuation
      ? Math.max(60, input.continuationPageAvailablePrintHeightPx - continuationHeaderPx)
      : Math.max(60, input.firstPageAvailablePrintHeightPx);

    const maxSliceLogical = Math.max(
      PDF_MIN_SLICE_LOGICAL_PX,
      Math.floor(rawAvailPrintH / safeScale)
    );

    let yEnd: number;
    let snappedToGap = false;

    if (cursorY + maxSliceLogical >= totalHeight) {
      yEnd = totalHeight;
      snappedToGap = true;
    } else {
      const rawCutY = cursorY + maxSliceLogical;
      const effectiveLookback = Math.min(
        lookbackLogicalPx,
        Math.floor(maxSliceLogical * 0.35)
      );
      const searchMinY = Math.max(
        cursorY + PDF_MIN_SLICE_LOGICAL_PX,
        rawCutY - effectiveLookback
      );
      const gapY = findCleanGapCutY(mergedBusy, searchMinY, rawCutY);
      if (gapY !== null && gapY > cursorY + PDF_MIN_SLICE_LOGICAL_PX * 0.5) {
        yEnd = Math.min(totalHeight, Math.max(cursorY + PDF_MIN_SLICE_LOGICAL_PX, gapY));
        snappedToGap = true;
      } else {
        yEnd = Math.min(totalHeight, rawCutY);
        snappedToGap = false;
      }
    }

    // Strict forward progress guarantee
    if (yEnd <= cursorY) {
      yEnd = Math.min(totalHeight, cursorY + PDF_MIN_SLICE_LOGICAL_PX);
    }

    const sliceHeight = Math.round((yEnd - cursorY) * 100) / 100;
    const intersectingStrokes = filterStrokesForSlice(input.strokes, cursorY, yEnd);

    slices.push({
      sliceIndex,
      sliceUid: `${input.questionDocId}_s${sliceIndex}`,
      yStart: Math.round(cursorY * 100) / 100,
      yEnd: Math.round(yEnd * 100) / 100,
      sliceHeight,
      printedHeightPx: Math.ceil(sliceHeight * safeScale),
      isContinuation,
      snappedToGap,
      strokes: intersectingStrokes,
    });

    cursorY = yEnd;
    sliceIndex += 1;

    // Avoid emitting a tiny blank-paper sliver page (<= 64 logical px) when all strokes
    // have already been completely rendered in earlier slices.
    if (cursorY < totalHeight && totalHeight - cursorY <= 64) {
      const remainingStrokes = filterStrokesForSlice(input.strokes, cursorY, totalHeight);
      if (remainingStrokes.length === 0) {
        break;
      }
    }
  }

  return slices;
}

// ============================================================================
// 6. DETERMINISTIC TWO-PASS PAGINATION ENGINE
// ============================================================================

export interface MeasuredExportQuestion {
  prepared: PreparedExportQuestion;
  /** Measured DOM height of full SharedStimulusCard (0 if not rendered) */
  stimulusHeightPx: number;
  /** Measured DOM height of compact stimulus reference strip (0 if not rendered) */
  compactStimulusRefHeightPx: number;
  /** Measured DOM height of question heading + stem (+ compact short/essay note) */
  questionStemHeightPx: number;
  /** Measured DOM height of question diagrams block (0 if none) */
  questionDiagramsHeightPx: number;
  /** Measured DOM height of MCQ options or True/False statements block (0 if none) */
  questionOptionsHeightPx: number;
  /** Height of the solution header strip (`Bài giải · Câu N`) */
  solutionHeaderHeightPx?: number;
}

export type PaginatedBlock =
  | {
      kind: 'document_header';
      measuredHeightPx: number;
    }
  | {
      kind: 'shared_stimulus';
      questionKey: string;
      displayNumber: number;
      measuredHeightPx: number;
      constrainedMaxHeightPx?: number;
    }
  | {
      kind: 'question_stem_group';
      questionKey: string;
      displayNumber: number;
      includeCompactStimulusRef: boolean;
      includeDiagrams: boolean;
      includeOptions: boolean;
      measuredHeightPx: number;
      constrainedMaxHeightPx?: number;
    }
  | {
      kind: 'question_diagrams';
      questionKey: string;
      displayNumber: number;
      measuredHeightPx: number;
      constrainedMaxHeightPx?: number;
    }
  | {
      kind: 'question_options';
      questionKey: string;
      displayNumber: number;
      measuredHeightPx: number;
      constrainedMaxHeightPx?: number;
    }
  | {
      kind: 'solution_slice';
      questionKey: string;
      annotationDocId: string;
      displayNumber: number;
      paperStyle: PaperBackgroundStyle;
      slice: WritingAreaSlice;
      totalSlicesForQuestion: number;
      /** Total stroke count for this question (shown on first slice header) */
      totalQuestionStrokeCount: number;
      headerHeightPx: number;
    };

export interface PaginatedExportPage {
  pageNumber: number;
  totalPages: number;
  blocks: PaginatedBlock[];
  usedHeightPx: number;
}

export interface PaginatedExportDocument {
  geometry: A4PageGeometry;
  pages: PaginatedExportPage[];
  totalPages: number;
  totalQuestions: number;
  totalWritingSlices: number;
}

export function paginateExportDocument(params: {
  geometry: A4PageGeometry;
  config: CorrectionPdfExportConfig;
  documentHeaderHeightPx: number;
  measuredQuestions: readonly MeasuredExportQuestion[];
}): PaginatedExportDocument {
  const { geometry, config, measuredQuestions } = params;
  const maxPageH = geometry.usableContentHeightPx;
  const pages: Array<{ blocks: PaginatedBlock[]; usedHeightPx: number }> = [];

  const ensureCurrentPage = () => {
    if (pages.length === 0) {
      pages.push({ blocks: [], usedHeightPx: 0 });
    }
    return pages[pages.length - 1];
  };

  const startNewPage = () => {
    const curr = pages[pages.length - 1];
    if (curr && curr.blocks.length === 0) {
      return curr; // Never emit empty page
    }
    const next = { blocks: [] as PaginatedBlock[], usedHeightPx: 0 };
    pages.push(next);
    return next;
  };

  const remainingHeight = () => {
    const curr = ensureCurrentPage();
    return Math.max(0, maxPageH - curr.usedHeightPx);
  };

  const pushBlockToCurrentPage = (block: PaginatedBlock, consumedPx: number) => {
    const curr = ensureCurrentPage();
    curr.blocks.push(block);
    curr.usedHeightPx += Math.max(0, consumedPx);
  };

  // Optional document title header on Page 1
  const headerH = Math.max(0, Math.ceil(params.documentHeaderHeightPx));
  if (headerH > 0) {
    const clampedHeaderH = Math.min(headerH, maxPageH);
    pushBlockToCurrentPage(
      { kind: 'document_header', measuredHeightPx: clampedHeaderH },
      clampedHeaderH + 12
    );
  }

  let totalWritingSlices = 0;

  for (let qIdx = 0; qIdx < measuredQuestions.length; qIdx++) {
    const mq = measuredQuestions[qIdx];
    const q = mq.prepared;
    const solHeaderH = mq.solutionHeaderHeightPx ?? PDF_SOLUTION_HEADER_PX;

    // Add spacing before subsequent questions on the same page
    const currentPageHasContent = pages.length > 0 && pages[pages.length - 1].blocks.length > 0;
    const topGap = currentPageHasContent ? PDF_QUESTION_GAP_PX : 0;

    // 1. Full Shared Stimulus Card (when first exported question in stimulus group)
    if (config.includeOriginalQuestions && q.renderFullStimulus && mq.stimulusHeightPx > 0) {
      const stimH = Math.ceil(mq.stimulusHeightPx);
      const fitsOnCurrent = remainingHeight() >= topGap + stimH;
      if (!fitsOnCurrent && currentPageHasContent) {
        startNewPage();
      } else if (topGap > 0) {
        ensureCurrentPage().usedHeightPx += topGap;
      }

      const constrained = stimH > maxPageH ? maxPageH : undefined;
      const effectiveH = Math.min(stimH, maxPageH);
      pushBlockToCurrentPage(
        {
          kind: 'shared_stimulus',
          questionKey: q.questionKey,
          displayNumber: q.displayNumber,
          measuredHeightPx: stimH,
          ...(constrained ? { constrainedMaxHeightPx: constrained } : {}),
        },
        effectiveH + 12
      );
    } else if (topGap > 0) {
      // Reserve gap lazily only if question actually stays on this page (handled below)
    }

    // 2. Original Question Content (or compact identification header when original questions excluded)
    const compactStimH =
      config.includeOriginalQuestions && q.renderCompactStimulusRef
        ? Math.ceil(mq.compactStimulusRefHeightPx)
        : 0;
    const stemH = config.includeOriginalQuestions ? Math.ceil(mq.questionStemHeightPx) : 0;
    const diagH = config.includeOriginalQuestions ? Math.ceil(mq.questionDiagramsHeightPx) : 0;
    const optH = config.includeOriginalQuestions ? Math.ceil(mq.questionOptionsHeightPx) : 0;

    const totalQuestionBodyH = compactStimH + stemH + diagH + optH;
    const minSolutionNeedPx = config.includeHandwriting
      ? Math.min(
          solHeaderH + Math.ceil(q.effectiveExportHeightPx * geometry.inkPrintScale),
          solHeaderH + PDF_MIN_INITIAL_SOLUTION_PRINT_PX
        )
      : 0;

    // Decide whether the question stays on the current page or begins cleanly on a fresh page
    // to prevent orphaned question headers!
    const pageHasBlocksBeforeQ =
      pages.length > 0 && pages[pages.length - 1].blocks.length > 0;
    const effectiveGap =
      pageHasBlocksBeforeQ && !(config.includeOriginalQuestions && q.renderFullStimulus)
        ? PDF_QUESTION_GAP_PX
        : 0;

    const minCombinedStartNeed = config.includeOriginalQuestions
      ? compactStimH + stemH + (diagH > 0 ? Math.min(diagH, 220) : optH > 0 ? Math.min(optH, 160) : minSolutionNeedPx)
      : minSolutionNeedPx;

    if (
      pageHasBlocksBeforeQ &&
      remainingHeight() < effectiveGap + minCombinedStartNeed
    ) {
      startNewPage();
    } else if (effectiveGap > 0) {
      ensureCurrentPage().usedHeightPx += effectiveGap;
    }

    if (config.includeOriginalQuestions && totalQuestionBodyH > 0) {
      // Can the entire question (stem + diagrams + options) stay together cleanly?
      if (totalQuestionBodyH <= remainingHeight()) {
        pushBlockToCurrentPage(
          {
            kind: 'question_stem_group',
            questionKey: q.questionKey,
            displayNumber: q.displayNumber,
            includeCompactStimulusRef: compactStimH > 0,
            includeDiagrams: diagH > 0,
            includeOptions: optH > 0,
            measuredHeightPx: totalQuestionBodyH,
          },
          totalQuestionBodyH + 8
        );
      } else {
        // Place stem block first (if still doesn't fit on non-empty page, start fresh page)
        const stemUnitH = compactStimH + stemH;
        if (stemUnitH > remainingHeight() && ensureCurrentPage().blocks.length > 0) {
          startNewPage();
        }
        const constrainedStem = stemUnitH > maxPageH ? maxPageH : undefined;
        pushBlockToCurrentPage(
          {
            kind: 'question_stem_group',
            questionKey: q.questionKey,
            displayNumber: q.displayNumber,
            includeCompactStimulusRef: compactStimH > 0,
            includeDiagrams: false,
            includeOptions: false,
            measuredHeightPx: stemUnitH,
            ...(constrainedStem ? { constrainedMaxHeightPx: constrainedStem } : {}),
          },
          Math.min(stemUnitH, maxPageH) + 6
        );

        // Place diagrams block (move to new page if it doesn't fit; constrain if taller than a full page)
        if (diagH > 0) {
          if (diagH > remainingHeight() && ensureCurrentPage().blocks.length > 0) {
            startNewPage();
          }
          const constrainedDiag = diagH > maxPageH ? maxPageH : undefined;
          pushBlockToCurrentPage(
            {
              kind: 'question_diagrams',
              questionKey: q.questionKey,
              displayNumber: q.displayNumber,
              measuredHeightPx: diagH,
              ...(constrainedDiag ? { constrainedMaxHeightPx: constrainedDiag } : {}),
            },
            Math.min(diagH, maxPageH) + 6
          );
        }

        // Place options block
        if (optH > 0) {
          if (optH > remainingHeight() && ensureCurrentPage().blocks.length > 0) {
            startNewPage();
          }
          const constrainedOpt = optH > maxPageH ? maxPageH : undefined;
          pushBlockToCurrentPage(
            {
              kind: 'question_options',
              questionKey: q.questionKey,
              displayNumber: q.displayNumber,
              measuredHeightPx: optH,
              ...(constrainedOpt ? { constrainedMaxHeightPx: constrainedOpt } : {}),
            },
            Math.min(optH, maxPageH) + 6
          );
        }
      }
    }

    // 3. Handwritten Solution Area (Sliced Across Pages as Needed)
    if (config.includeHandwriting) {
      // Ensure at least header + meaningful slice fits on current page; otherwise move solution to next page
      const minFirstSliceNeed = Math.min(
        solHeaderH + Math.ceil(q.effectiveExportHeightPx * geometry.inkPrintScale),
        solHeaderH + PDF_MIN_INITIAL_SOLUTION_PRINT_PX
      );
      if (remainingHeight() < minFirstSliceNeed && ensureCurrentPage().blocks.length > 0) {
        startNewPage();
      }

      const firstPageAvailForInk = Math.max(
        PDF_MIN_SLICE_LOGICAL_PX * geometry.inkPrintScale,
        remainingHeight() - solHeaderH - 4
      );
      const continuationPageAvail = Math.max(
        PDF_MIN_SLICE_LOGICAL_PX * geometry.inkPrintScale,
        maxPageH - 4
      );

      const slices = sliceWritingAreaForPages({
        questionDocId: q.annotationDocId,
        strokes: q.strokes,
        effectiveExportHeightPx: q.effectiveExportHeightPx,
        logicalWidth: CORRECTION_LOGICAL_SHEET_WIDTH,
        printScale: geometry.inkPrintScale,
        firstPageAvailablePrintHeightPx: firstPageAvailForInk,
        continuationPageAvailablePrintHeightPx: continuationPageAvail,
        continuationHeaderPrintHeightPx: PDF_CONTINUATION_HEADER_PX,
      });

      totalWritingSlices += slices.length;

      for (let sIdx = 0; sIdx < slices.length; sIdx++) {
        const slice = slices[sIdx];
        const hdrH = slice.isContinuation ? PDF_CONTINUATION_HEADER_PX : solHeaderH;
        if (sIdx > 0) {
          startNewPage();
        }
        pushBlockToCurrentPage(
          {
            kind: 'solution_slice',
            questionKey: q.questionKey,
            annotationDocId: q.annotationDocId,
            displayNumber: q.displayNumber,
            paperStyle: q.paperStyle,
            slice,
            totalSlicesForQuestion: slices.length,
            totalQuestionStrokeCount: q.strokes.length,
            headerHeightPx: hdrH,
          },
          hdrH + slice.printedHeightPx + 4
        );
      }
    }
  }

  // Drop any empty page defensively (guarantees zero empty / trailing blank pages)
  const nonEmptyPages = pages.filter((p) => p.blocks.length > 0);
  const totalPages = nonEmptyPages.length;

  const finalizedPages: PaginatedExportPage[] = nonEmptyPages.map((p, idx) => ({
    pageNumber: idx + 1,
    totalPages,
    blocks: p.blocks,
    usedHeightPx: p.usedHeightPx,
  }));

  return {
    geometry,
    pages: finalizedPages,
    totalPages,
    totalQuestions: measuredQuestions.length,
    totalWritingSlices,
  };
}

// ============================================================================
// 7. BOUNDED IMAGE & FONT READINESS PRELOADER (SIGNED-URL REFRESH + DEDUP)
// ============================================================================

export interface ExportImageAssetDescriptor {
  assetKey: string;
  url: string;
  storagePath?: string;
}

export interface ExportImageAssetOutcome {
  assetKey: string;
  status: 'loaded' | 'refreshed' | 'failed' | 'timed_out';
  resolvedUrl?: string;
}

export interface ExportReadinessResult {
  fontsReady: boolean;
  resolvedUrlsByAssetKey: Record<string, string>;
  outcomes: ExportImageAssetOutcome[];
  failedCount: number;
  timedOutCount: number;
  refreshedCount: number;
}

export interface PreloadExportAssetsOptions {
  assets: readonly ExportImageAssetDescriptor[];
  timeoutMs?: number;
  fontsReadyPromise?: Promise<unknown>;
  loadImage: (url: string, timeoutMs: number) => Promise<'loaded' | 'error' | 'timeout'>;
  refreshSignedUrl?: (storagePath: string) => Promise<string | null>;
}

/**
 * Deterministically awaits font readiness and preloads all diagram image assets with:
 * - Bounded per-image timeout (never hangs export on broken/slow URLs)
 * - Automatic signed-URL refresh fallback when an image fails and `storagePath` exists
 * - Deduplication of refresh requests for identical `storagePath`s
 */
export async function preloadExportAssets(
  options: PreloadExportAssetsOptions
): Promise<ExportReadinessResult> {
  const timeoutMs = Math.max(50, options.timeoutMs ?? PDF_IMAGE_PRELOAD_TIMEOUT_MS);

  // 1. Await fonts readiness with bounded timeout so broken font APIs never block export
  let fontsReady = true;
  if (options.fontsReadyPromise) {
    try {
      await Promise.race([
        options.fontsReadyPromise,
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    } catch {
      fontsReady = false;
    }
  }

  // Deduplicate refresh calls for the same storagePath
  const refreshInFlight = new Map<string, Promise<string | null>>();
  const getRefreshedUrl = (storagePath: string): Promise<string | null> => {
    if (!options.refreshSignedUrl) return Promise.resolve(null);
    const existing = refreshInFlight.get(storagePath);
    if (existing) return existing;
    const p = Promise.race([
      options.refreshSignedUrl(storagePath).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    refreshInFlight.set(storagePath, p);
    return p;
  };

  const resolvedUrlsByAssetKey: Record<string, string> = {};

  const outcomes = await Promise.all(
    options.assets.map(async (asset): Promise<ExportImageAssetOutcome> => {
      if (!asset.url) {
        return { assetKey: asset.assetKey, status: 'failed' };
      }

      const initialResult = await options.loadImage(asset.url, timeoutMs);
      if (initialResult === 'loaded') {
        resolvedUrlsByAssetKey[asset.assetKey] = asset.url;
        return { assetKey: asset.assetKey, status: 'loaded', resolvedUrl: asset.url };
      }

      // Attempt signed-URL refresh once when storagePath is available and initial load failed/timed out
      if (asset.storagePath && options.refreshSignedUrl) {
        const freshUrl = await getRefreshedUrl(asset.storagePath);
        if (freshUrl && freshUrl !== asset.url) {
          const retryResult = await options.loadImage(freshUrl, timeoutMs);
          if (retryResult === 'loaded') {
            resolvedUrlsByAssetKey[asset.assetKey] = freshUrl;
            return { assetKey: asset.assetKey, status: 'refreshed', resolvedUrl: freshUrl };
          }
          return {
            assetKey: asset.assetKey,
            status: retryResult === 'timeout' ? 'timed_out' : 'failed',
          };
        }
      }

      return {
        assetKey: asset.assetKey,
        status: initialResult === 'timeout' ? 'timed_out' : 'failed',
      };
    })
  );

  let failedCount = 0;
  let timedOutCount = 0;
  let refreshedCount = 0;
  for (const o of outcomes) {
    if (o.status === 'failed') failedCount += 1;
    else if (o.status === 'timed_out') timedOutCount += 1;
    else if (o.status === 'refreshed') refreshedCount += 1;
  }

  return {
    fontsReady,
    resolvedUrlsByAssetKey,
    outcomes,
    failedCount,
    timedOutCount,
    refreshedCount,
  };
}
