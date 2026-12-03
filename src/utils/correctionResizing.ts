import type {
  CorrectionViewMode,
  ExamCorrectionWorkspace,
  InkStroke,
  PaperBackgroundStyle,
} from '../types/correction.js';
import type { QuestionSaveSnapshot } from './correctionAutosave.js';
import {
  clampSolutionHeight,
  DEFAULT_SOLUTION_HEIGHT_PX,
  MAX_SOLUTION_HEIGHT_PX,
  MIN_SOLUTION_HEIGHT_PX,
} from './correctionWorkspace.js';

/**
 * Distance from the bottom edge of a question's writing area (in logical CSS px)
 * at which active handwriting content triggers automatic vertical expansion.
 */
export const AUTO_EXPAND_BOTTOM_MARGIN_PX = 96;

/**
 * Standard vertical increment (in logical CSS px) added per automatic expansion.
 * Generous enough (~7 notebook lines) to avoid jittery micro-expansions.
 */
export const AUTO_EXPAND_STEP_PX = 220;

/**
 * Keyboard step (in logical CSS px) when adjusting writing-area height via Arrow keys
 * on the resize handle.
 */
export const MANUAL_RESIZE_KEYBOARD_STEP_PX = 40;

/**
 * Resolves whether automatic vertical expansion is enabled for a workspace.
 * Existing workspaces without an explicit boolean preference safely default to ON (`true`).
 */
export function resolveAutoExpandEnabled(
  workspace?: Pick<Partial<ExamCorrectionWorkspace>, 'autoExpandEnabled'> | null
): boolean {
  if (!workspace || typeof workspace.autoExpandEnabled !== 'boolean') {
    return true;
  }
  return workspace.autoExpandEnabled;
}

/**
 * Computes a server-valid `minHeightPx` that always satisfies
 * `MIN_SOLUTION_HEIGHT_PX <= minHeightPx <= areaHeightPx` (and <= 2000).
 */
export function computeSafeMinHeightPx(
  areaHeightPx: number,
  existingMinHeightPx?: number
): number {
  const safeArea = clampSolutionHeight(areaHeightPx);
  const candidate =
    typeof existingMinHeightPx === 'number' && Number.isFinite(existingMinHeightPx)
      ? Math.round(existingMinHeightPx)
      : MIN_SOLUTION_HEIGHT_PX;
  const bounded = Math.max(MIN_SOLUTION_HEIGHT_PX, Math.min(2000, candidate));
  return Math.min(safeArea, bounded);
}

/**
 * Computes the next writing-area height during a manual drag gesture on the bottom resize handle.
 * Converts screen-pixel pointer movement into logical CSS pixels using the current workspace zoom.
 */
export function computeManualResizeHeight(
  startHeightPx: number,
  startClientY: number,
  currentClientY: number,
  zoomLevel: number = 1
): number {
  const safeStart = clampSolutionHeight(startHeightPx);
  if (!Number.isFinite(startClientY) || !Number.isFinite(currentClientY)) {
    return safeStart;
  }
  const safeZoom = Number.isFinite(zoomLevel) && zoomLevel > 0 ? zoomLevel : 1;
  const deltaLogicalPx = (currentClientY - startClientY) / safeZoom;
  return clampSolutionHeight(safeStart + deltaLogicalPx);
}

/**
 * Computes the rendered bottom Y boundary (in logical paper coordinates) of a committed stroke.
 */
export function computeStrokeRenderedBottomY(stroke: InkStroke): number {
  if (!stroke || !stroke.bbox || !Number.isFinite(stroke.bbox.maxY)) return 0;
  const halfWidth = stroke.tool === 'text' ? 0 : Math.max(0, (stroke.width || 0) / 2);
  return stroke.bbox.maxY + halfWidth;
}

export interface AutoExpandCalculationInput {
  autoExpandEnabled: boolean;
  currentHeightPx: number;
  contentBottomY: number;
  bottomMarginPx?: number;
  incrementPx?: number;
  minHeightPx?: number;
  maxHeightPx?: number;
}

export interface AutoExpandCalculationResult {
  shouldExpand: boolean;
  nextHeightPx: number;
  addedHeightPx: number;
  atMaxHeight: boolean;
}

/**
 * Deterministic, monotonic automatic vertical expansion calculator.
 *
 * Guarantees:
 * - Returns `shouldExpand: false` whenever `autoExpandEnabled` is `false`.
 * - Never shrinks the writing area.
 * - Never exceeds `MAX_SOLUTION_HEIGHT_PX` (12,000 px).
 * - Never triggers repeated/infinite expansion once the content boundary has comfortable
 *   breathing room (`contentBottomY < nextHeightPx - bottomMarginPx`) or at max height.
 */
export function computeAutoExpandedHeight(
  input: AutoExpandCalculationInput
): AutoExpandCalculationResult {
  const minHeight = Math.max(
    MIN_SOLUTION_HEIGHT_PX,
    Math.min(MAX_SOLUTION_HEIGHT_PX, Math.round(input.minHeightPx ?? MIN_SOLUTION_HEIGHT_PX))
  );
  const maxHeight = Math.max(
    minHeight,
    Math.min(MAX_SOLUTION_HEIGHT_PX, Math.round(input.maxHeightPx ?? MAX_SOLUTION_HEIGHT_PX))
  );
  const currentHeight = Math.max(
    minHeight,
    Math.min(maxHeight, clampSolutionHeight(input.currentHeightPx))
  );

  if (!input.autoExpandEnabled || !Number.isFinite(input.contentBottomY)) {
    return {
      shouldExpand: false,
      nextHeightPx: currentHeight,
      addedHeightPx: 0,
      atMaxHeight: currentHeight >= maxHeight,
    };
  }

  if (currentHeight >= maxHeight) {
    return {
      shouldExpand: false,
      nextHeightPx: maxHeight,
      addedHeightPx: 0,
      atMaxHeight: true,
    };
  }

  const margin = Math.max(
    16,
    Math.min(400, Math.round(input.bottomMarginPx ?? AUTO_EXPAND_BOTTOM_MARGIN_PX))
  );
  const step = Math.max(
    40,
    Math.min(1200, Math.round(input.incrementPx ?? AUTO_EXPAND_STEP_PX))
  );

  const triggerY = currentHeight - margin;
  if (input.contentBottomY < triggerY) {
    return {
      shouldExpand: false,
      nextHeightPx: currentHeight,
      addedHeightPx: 0,
      atMaxHeight: false,
    };
  }

  const requiredMinHeight = Math.ceil(input.contentBottomY + margin);
  const neededDelta = Math.max(step, requiredMinHeight - currentHeight);
  const stepCount = Math.max(1, Math.ceil(neededDelta / step));
  const nextHeight = Math.min(maxHeight, currentHeight + stepCount * step);
  const addedHeightPx = Math.max(0, nextHeight - currentHeight);

  return {
    shouldExpand: addedHeightPx > 0,
    nextHeightPx: nextHeight,
    addedHeightPx,
    atMaxHeight: nextHeight >= maxHeight,
  };
}

/**
 * Builds a unified, race-free per-question save snapshot combining the latest local
 * strokes and latest local writing-area height so a height update can NEVER overwrite
 * newer strokes and a stroke commit can NEVER revert a newer height.
 */
export function buildUnifiedQuestionSaveSnapshot(params: {
  questionKey: string;
  strokesByKey: Readonly<Record<string, InkStroke[]>>;
  heightsByKey: Readonly<Record<string, number>>;
  fallbackHeightPx?: number;
  existingMinHeightPx?: number;
  paperStyle?: PaperBackgroundStyle;
}): QuestionSaveSnapshot {
  const strokes = (params.strokesByKey[params.questionKey] || []).slice();
  const rawHeight =
    params.heightsByKey[params.questionKey] ??
    params.fallbackHeightPx ??
    DEFAULT_SOLUTION_HEIGHT_PX;
  const areaHeightPx = clampSolutionHeight(rawHeight);
  const minHeightPx = computeSafeMinHeightPx(areaHeightPx, params.existingMinHeightPx);

  return {
    questionKey: params.questionKey,
    strokes,
    areaHeightPx,
    minHeightPx,
    ...(params.paperStyle ? { paperStyle: params.paperStyle } : {}),
  };
}

/**
 * Resolves the effective writing-area height for a question from local overrides
 * first, then persisted annotation, then the default height.
 */
export function resolveQuestionAreaHeight(
  questionKey: string,
  heightsByKey: Readonly<Record<string, number>>,
  persistedAreaHeightPx?: number
): number {
  if (
    Object.prototype.hasOwnProperty.call(heightsByKey, questionKey) &&
    Number.isFinite(heightsByKey[questionKey])
  ) {
    return clampSolutionHeight(heightsByKey[questionKey]);
  }
  return clampSolutionHeight(persistedAreaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX);
}

/**
 * Helper indicating whether auto-expansion is eligible in the given workspace viewing mode.
 * Both Focus mode and Continuous Notebook mode fully support automatic expansion.
 */
export function isAutoExpandSupportedInViewMode(viewMode: CorrectionViewMode): boolean {
  return viewMode === 'focus' || viewMode === 'notebook';
}
