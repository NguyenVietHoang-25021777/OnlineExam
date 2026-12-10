import type {
  CorrectionToolSettings,
  InkBlendMode,
  InkStroke,
  InkStrokeBBox,
  InkToolType,
} from '../types/correction.js';
import {
  CORRECTION_LOGICAL_SHEET_WIDTH,
  computePointsBBox,
  MAX_POINTS_PER_STROKE,
  MAX_SOLUTION_HEIGHT_PX,
  MAX_TEXT_FONT_SIZE,
  MIN_TEXT_FONT_SIZE,
} from './correctionWorkspace.js';

// ============================================================================
// 1. DEFAULT TOOL SETTINGS & PALETTES
// ============================================================================

export const MIN_WORKSPACE_ZOOM = 0.5;
export const MAX_WORKSPACE_ZOOM = 2.5;
export const ZOOM_STEP = 0.15;

export const PEN_COLOR_SWATCHES = [
  { hex: '#0F172A', label: 'Đen mực' },
  { hex: '#1D4ED8', label: 'Xanh dương' },
  { hex: '#DC2626', label: 'Đỏ chấm bài' },
  { hex: '#059669', label: 'Xanh lá' },
  { hex: '#7C3AED', label: 'Tím' },
  { hex: '#D97706', label: 'Cam đất' },
  { hex: '#475569', label: 'Xám chì' },
] as const;

export const HIGHLIGHTER_COLOR_SWATCHES = [
  { hex: '#FDE047', label: 'Vàng dạ quang' },
  { hex: '#86EFAC', label: 'Xanh lá nhạt' },
  { hex: '#93C5FD', label: 'Xanh dương nhạt' },
  { hex: '#F9A8D4', label: 'Hồng phấn' },
  { hex: '#FDBA74', label: 'Cam nhạt' },
] as const;

export const PEN_WIDTH_PRESETS = [1.5, 2.5, 4, 6.5] as const;
export const HIGHLIGHTER_WIDTH_PRESETS = [12, 18, 26, 36] as const;
export const SHAPE_WIDTH_PRESETS = [1.5, 2.5, 4, 6] as const;
export const TEXT_FONT_SIZE_PRESETS = [14, 18, 22, 28] as const;

export const DEFAULT_TOOL_SETTINGS: CorrectionToolSettings = {
  activeTool: 'pen',
  penColor: '#1D4ED8',
  penWidth: 2.5,
  highlighterColor: '#FDE047',
  highlighterWidth: 18,
  shapeColor: '#0F172A',
  shapeWidth: 2.5,
  textColor: '#0F172A',
  textFontSize: 18,
  eraserRadius: 14,
};

// ============================================================================
// 2. LOGICAL COORDINATE SYSTEM & HIGH-DPI CONVERSION
// ============================================================================

export interface LogicalPoint {
  x: number;
  y: number;
  pressure: number;
}

export interface CanvasRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function clampZoomLevel(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Number(
    Math.min(MAX_WORKSPACE_ZOOM, Math.max(MIN_WORKSPACE_ZOOM, zoom)).toFixed(3)
  );
}

/**
 * Converts a browser client pointer coordinate into the stable logical paper coordinate space
 * (`[0..logicalWidth] x [0..logicalHeight]`).
 *
 * Because `rect` comes from `canvas.getBoundingClientRect()`, it already incorporates:
 * - Viewport width / responsive scaling
 * - Workspace CSS zoom transform
 * - Scroll and pan offsets
 *
 * Therefore logical coordinates never drift across zoom, pan, viewport resize,
 * Mode A/B switch, or different devicePixelRatio screens.
 */
export function clientToLogicalPoint(
  clientX: number,
  clientY: number,
  rect: CanvasRectLike,
  logicalWidth: number = CORRECTION_LOGICAL_SHEET_WIDTH,
  logicalHeight: number = 360,
  pressure: number = 0.5,
  topOffsetPx: number = 0
): LogicalPoint {
  const safeW = rect.width > 0 ? rect.width : logicalWidth;
  const safeTopOffset = Number.isFinite(topOffsetPx) && topOffsetPx > 0 ? topOffsetPx : 0;
  const totalLogicalHeight = logicalHeight + safeTopOffset;
  const safeH = rect.height > 0 ? rect.height : totalLogicalHeight;

  const rawX = ((clientX - rect.left) / safeW) * logicalWidth;
  const rawY = ((clientY - rect.top) / safeH) * totalLogicalHeight - safeTopOffset;

  const minAllowedY = Math.max(-1950, Math.min(-100, -safeTopOffset - 40));
  const x = Math.round(clampCoord(rawX, -100, logicalWidth + 100) * 100) / 100;
  const y = Math.round(clampCoord(rawY, minAllowedY, Math.max(logicalHeight, MAX_SOLUTION_HEIGHT_PX) + 100) * 100) / 100;
  const p = Math.round(clampCoord(pressure, 0.05, 1) * 1000) / 1000;

  return { x, y, pressure: p };
}

/** Safe cross-browser maximum backing-store dimension for Canvas 2D (prevents GPU texture allocation failures on very tall 12,000px writing areas at 2x-3x DPR). */
export const MAX_CANVAS_BACKING_DIMENSION = 16384;

/**
 * Computes physical backing-store dimensions and canvas transform scale factors
 * for crisp rendering on HiDPI / Retina displays at any logical size.
 */
export function computeHiDpiCanvasMetrics(
  cssWidth: number,
  cssHeight: number,
  logicalWidth: number,
  logicalHeight: number,
  devicePixelRatio: number = 1
): {
  pixelWidth: number;
  pixelHeight: number;
  scaleX: number;
  scaleY: number;
  dpr: number;
} {
  const requestedDpr =
    Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
      ? Math.min(3, Math.max(1, devicePixelRatio))
      : 1;
  const safeCssW = Math.max(1, cssWidth);
  const safeCssH = Math.max(1, cssHeight);
  const maxSafeDpr = Math.min(
    MAX_CANVAS_BACKING_DIMENSION / safeCssW,
    MAX_CANVAS_BACKING_DIMENSION / safeCssH
  );
  const dpr = Math.min(requestedDpr, Math.max(0.25, maxSafeDpr));
  const pixelWidth = Math.max(1, Math.min(MAX_CANVAS_BACKING_DIMENSION, Math.round(safeCssW * dpr)));
  const pixelHeight = Math.max(1, Math.min(MAX_CANVAS_BACKING_DIMENSION, Math.round(safeCssH * dpr)));
  const scaleX = pixelWidth / Math.max(1, logicalWidth);
  const scaleY = pixelHeight / Math.max(1, logicalHeight);
  return { pixelWidth, pixelHeight, scaleX, scaleY, dpr };
}

function clampCoord(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

// ============================================================================
// 3. PRESSURE NORMALIZATION & PALM REJECTION HEURISTICS
// ============================================================================

export interface PointerPressureInput {
  pressure: number;
  pointerType: string;
  /** Optional logical speed in logical px / ms for subtle natural mouse/touch taper */
  speedPxPerMs?: number;
}

/**
 * Normalizes PointerEvent pressure with a stable fallback for mouse/touch devices
 * that report constant `0` or `0.5` pressure.
 */
export function normalizePointerPressure(input: PointerPressureInput): number {
  const { pressure, pointerType, speedPxPerMs } = input;
  const hasRealPressure =
    pointerType === 'pen' &&
    typeof pressure === 'number' &&
    Number.isFinite(pressure) &&
    pressure > 0 &&
    pressure <= 1;

  if (hasRealPressure) {
    return Number(clampCoord(Math.max(0.08, pressure), 0.08, 1).toFixed(3));
  }

  // Stable fallback for mouse/touch or pen drivers reporting 0
  if (typeof speedPxPerMs === 'number' && Number.isFinite(speedPxPerMs) && speedPxPerMs > 0) {
    // Faster strokes slightly thin out (0.44..0.58) for natural handwriting feel
    const velocityFactor = Math.min(1, speedPxPerMs / 2.2);
    const derived = 0.56 - velocityFactor * 0.12;
    return Number(clampCoord(derived, 0.42, 0.58).toFixed(3));
  }

  return 0.5;
}

export interface PalmRejectionContext {
  palmRejectionEnabled: boolean;
  pointerType: string;
  pointerWidth?: number;
  pointerHeight?: number;
  /** Timestamp (ms) of most recent stylus interaction in this session, or null if never seen */
  lastStylusTimestampMs: number | null;
  nowMs: number;
  /** Stylus preference window in ms (default 60s once stylus used, plus broad palm area check) */
  stylusGraceWindowMs?: number;
  /** Contact dimension threshold in CSS px considered palm/heel of hand */
  palmContactThresholdPx?: number;
}

/**
 * Determines whether a touch pointer should be rejected from creating ink strokes
 * when `palmRejectionEnabled` is active.
 *
 * Guarantees:
 * - Never blocks stylus (`pen`) or `mouse`.
 * - Rejects broad palm/hand contacts (`width >= 26 || height >= 26`).
 * - When a stylus has been actively used recently, ignores accidental touch contacts on the canvas
 *   so resting a palm while writing does not create stray marks.
 * - On touch-only devices (where no stylus has been used and contact is normal finger size),
 *   still allows drawing so touch-only users are never locked out.
 */
export function shouldRejectPalmPointer(ctx: PalmRejectionContext): boolean {
  if (!ctx.palmRejectionEnabled) return false;
  if (ctx.pointerType !== 'touch') return false;

  const threshold = ctx.palmContactThresholdPx ?? 26;
  const w = typeof ctx.pointerWidth === 'number' && Number.isFinite(ctx.pointerWidth) ? ctx.pointerWidth : 0;
  const h = typeof ctx.pointerHeight === 'number' && Number.isFinite(ctx.pointerHeight) ? ctx.pointerHeight : 0;

  if (w >= threshold || h >= threshold) {
    return true;
  }

  const graceMs = ctx.stylusGraceWindowMs ?? 60_000;
  if (
    ctx.lastStylusTimestampMs !== null &&
    ctx.nowMs - ctx.lastStylusTimestampMs >= 0 &&
    ctx.nowMs - ctx.lastStylusTimestampMs <= graceMs
  ) {
    return true;
  }

  return false;
}

// ============================================================================
// 4. STROKE & ELEMENT CONSTRUCTION, SHAPES & TEXT MEASUREMENT
// ============================================================================

export function generateInkStrokeId(prefix: string = 'st'): string {
  const timePart = Date.now().toString(36);
  let randPart: string;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(2);
    crypto.getRandomValues(buf);
    randPart = `${buf[0].toString(16).padStart(8, '0')}${buf[1].toString(16).padStart(8, '0')}`.slice(0, 8);
  } else {
    randPart = Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .padStart(8, '0');
  }
  return `${prefix}_${timePart}_${randPart}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

export function isShapeTool(
  tool: string
): tool is 'line' | 'arrow' | 'rect' | 'ellipse' {
  return tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'ellipse';
}

export function createFreehandStroke(params: {
  id?: string;
  tool: 'pen' | 'highlighter';
  color: string;
  width: number;
  points: number[];
  opacity?: number;
  blendMode?: InkBlendMode;
  createdAtMs?: number;
}): InkStroke {
  const safePoints = params.points.slice(0, MAX_POINTS_PER_STROKE - (MAX_POINTS_PER_STROKE % 3));
  const opacity =
    params.opacity ?? (params.tool === 'highlighter' ? 0.34 : 1);
  const blendMode: InkBlendMode | undefined =
    params.blendMode ?? (params.tool === 'highlighter' ? 'multiply' : undefined);

  return {
    id: params.id || generateInkStrokeId(params.tool === 'highlighter' ? 'hl' : 'pen'),
    tool: params.tool,
    color: params.color,
    width: params.width,
    opacity,
    points: safePoints,
    bbox: computePointsBBox(safePoints),
    createdAtMs: params.createdAtMs ?? Date.now(),
    ...(blendMode ? { blendMode } : {}),
  };
}

/**
 * Applies optional Shift-key geometric constraint (45-degree angle snap for line/arrow,
 * 1:1 square/circle aspect lock for rect/ellipse).
 */
export function constrainShapeEndPoint(
  tool: 'line' | 'arrow' | 'rect' | 'ellipse',
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  constrain: boolean
): { x1: number; y1: number } {
  if (!constrain) return { x1, y1 };
  const dx = x1 - x0;
  const dy = y1 - y0;
  if (tool === 'line' || tool === 'arrow') {
    const angle = Math.atan2(dy, dx);
    const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
    const dist = Math.hypot(dx, dy);
    return {
      x1: Math.round((x0 + Math.cos(snappedAngle) * dist) * 100) / 100,
      y1: Math.round((y0 + Math.sin(snappedAngle) * dist) * 100) / 100,
    };
  }
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return {
    x1: Math.round((x0 + Math.sign(dx || 1) * side) * 100) / 100,
    y1: Math.round((y0 + Math.sign(dy || 1) * side) * 100) / 100,
  };
}

export function createShapeStroke(params: {
  id?: string;
  tool: 'line' | 'arrow' | 'rect' | 'ellipse';
  color: string;
  width: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  opacity?: number;
  createdAtMs?: number;
}): InkStroke {
  const points = [
    Math.round(params.x0 * 100) / 100,
    Math.round(params.y0 * 100) / 100,
    0.5,
    Math.round(params.x1 * 100) / 100,
    Math.round(params.y1 * 100) / 100,
    0.5,
  ];
  return {
    id: params.id || generateInkStrokeId(params.tool),
    tool: params.tool,
    color: params.color,
    width: params.width,
    opacity: params.opacity ?? 1,
    points,
    bbox: computePointsBBox(points),
    createdAtMs: params.createdAtMs ?? Date.now(),
  };
}

/**
 * Computes a deterministic logical bounding box for a multiline text annotation.
 * Works identically in Node tests (without DOM canvas) and in browser.
 */
export function measureTextStrokeBBox(
  x: number,
  y: number,
  text: string,
  fontSize: number
): InkStrokeBBox {
  const clampedFont = clampCoord(fontSize, MIN_TEXT_FONT_SIZE, MAX_TEXT_FONT_SIZE);
  const lines = String(text || '').split('\n');
  const maxLineChars = Math.max(1, ...lines.map((l) => l.length));
  const approxWidth = Math.max(clampedFont * 1.6, maxLineChars * clampedFont * 0.6);
  const lineHeight = clampedFont * 1.38;
  const totalHeight = Math.max(lineHeight, lines.length * lineHeight);
  return {
    minX: Math.round(x * 100) / 100,
    minY: Math.round(y * 100) / 100,
    maxX: Math.round((x + approxWidth) * 100) / 100,
    maxY: Math.round((y + totalHeight) * 100) / 100,
  };
}

export function createTextAnnotationStroke(params: {
  id?: string;
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}): InkStroke {
  const cleanFont = Math.round(clampCoord(params.fontSize, MIN_TEXT_FONT_SIZE, MAX_TEXT_FONT_SIZE));
  const cleanText = String(params.text || '').slice(0, 2000);
  const rx = Math.round(params.x * 100) / 100;
  const ry = Math.round(params.y * 100) / 100;
  return {
    id: params.id || generateInkStrokeId('txt'),
    tool: 'text',
    color: params.color,
    width: 1,
    opacity: 1,
    points: [rx, ry, 0.5],
    bbox: measureTextStrokeBBox(rx, ry, cleanText, cleanFont),
    text: cleanText,
    fontSize: cleanFont,
    createdAtMs: params.createdAtMs ?? Date.now(),
    ...(params.updatedAtMs !== undefined ? { updatedAtMs: params.updatedAtMs } : {}),
  };
}

/**
 * Appends a sampled point to a flat `[x, y, p, ...]` array only if it moved
 * at least `minDistance` logical px from the previous point (reduces jitter and payload size).
 */
export function appendSampledPoint(
  points: number[],
  x: number,
  y: number,
  pressure: number,
  minDistance: number = 1.2
): boolean {
  if (points.length + 3 > MAX_POINTS_PER_STROKE) return false;
  if (points.length >= 3) {
    const prevX = points[points.length - 3];
    const prevY = points[points.length - 2];
    const dist = Math.hypot(x - prevX, y - prevY);
    if (dist < minDistance) return false;
  }
  points.push(
    Math.round(x * 100) / 100,
    Math.round(y * 100) / 100,
    Math.round(clampCoord(pressure, 0.05, 1) * 1000) / 1000
  );
  return true;
}

// ============================================================================
// 5. HIT-TESTING, ERASER, LASSO SELECTION & TRANSLATION
// ============================================================================

function pointToSegmentDistSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ox = px - x1;
    const oy = py - y1;
    return ox * ox + oy * oy;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  const ox = px - projX;
  const oy = py - projY;
  return ox * ox + oy * oy;
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

function segmentToSegmentDistSq(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): number {
  if (segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) return 0;
  return Math.min(
    pointToSegmentDistSq(ax, ay, cx, cy, dx, dy),
    pointToSegmentDistSq(bx, by, cx, cy, dx, dy),
    pointToSegmentDistSq(cx, cy, ax, ay, bx, by),
    pointToSegmentDistSq(dx, dy, ax, ay, bx, by)
  );
}

function bboxIntersectsSegment(
  bbox: InkStrokeBBox,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  pad: number
): boolean {
  const segMinX = Math.min(x1, x2) - pad;
  const segMaxX = Math.max(x1, x2) + pad;
  const segMinY = Math.min(y1, y2) - pad;
  const segMaxY = Math.max(y1, y2) + pad;
  return !(
    bbox.maxX < segMinX ||
    bbox.minX > segMaxX ||
    bbox.maxY < segMinY ||
    bbox.minY > segMaxY
  );
}

/**
 * Tests whether a point or drag segment `(x1,y1) -> (x2,y2)` hits a persisted `InkStroke`.
 * Used by both the Eraser tool (drag-sweep) and Selection tool (click-to-select).
 */
export function hitTestStrokeBySegment(
  stroke: InkStroke,
  x1: number,
  y1: number,
  x2: number = x1,
  y2: number = y1,
  hitRadius: number = 10,
  allowInteriorForShapes: boolean = false
): boolean {
  const effectiveRadius = hitRadius + Math.max(2, stroke.width / 2);
  if (!bboxIntersectsSegment(stroke.bbox, x1, y1, x2, y2, effectiveRadius)) {
    return false;
  }

  const rSq = effectiveRadius * effectiveRadius;

  if (stroke.tool === 'text') {
    const b = stroke.bbox;
    // Check if segment endpoints or midpoint fall inside padded text box
    const pad = hitRadius;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const inside = (px: number, py: number) =>
      px >= b.minX - pad && px <= b.maxX + pad && py >= b.minY - pad && py <= b.maxY + pad;
    return inside(x1, y1) || inside(x2, y2) || inside(mx, my);
  }

  if (stroke.tool === 'line' || stroke.tool === 'arrow') {
    if (stroke.points.length < 6) return false;
    return (
      segmentToSegmentDistSq(
        x1,
        y1,
        x2,
        y2,
        stroke.points[0],
        stroke.points[1],
        stroke.points[3],
        stroke.points[4]
      ) <= rSq
    );
  }

  if (stroke.tool === 'rect') {
    if (stroke.points.length < 6) return false;
    const minX = Math.min(stroke.points[0], stroke.points[3]);
    const maxX = Math.max(stroke.points[0], stroke.points[3]);
    const minY = Math.min(stroke.points[1], stroke.points[4]);
    const maxY = Math.max(stroke.points[1], stroke.points[4]);

    if (
      allowInteriorForShapes &&
      x1 >= minX &&
      x1 <= maxX &&
      y1 >= minY &&
      y1 <= maxY
    ) {
      return true;
    }

    const edges: [number, number, number, number][] = [
      [minX, minY, maxX, minY],
      [maxX, minY, maxX, maxY],
      [maxX, maxY, minX, maxY],
      [minX, maxY, minX, minY],
    ];
    return edges.some(
      ([ex1, ey1, ex2, ey2]) =>
        segmentToSegmentDistSq(x1, y1, x2, y2, ex1, ey1, ex2, ey2) <= rSq
    );
  }

  if (stroke.tool === 'ellipse') {
    if (stroke.points.length < 6) return false;
    const cx = (stroke.points[0] + stroke.points[3]) / 2;
    const cy = (stroke.points[1] + stroke.points[4]) / 2;
    const rx = Math.max(2, Math.abs(stroke.points[3] - stroke.points[0]) / 2);
    const ry = Math.max(2, Math.abs(stroke.points[4] - stroke.points[1]) / 2);

    const checkPoint = (px: number, py: number) => {
      const nx = (px - cx) / rx;
      const ny = (py - cy) / ry;
      const normDist = Math.hypot(nx, ny);
      if (allowInteriorForShapes && normDist <= 1) return true;
      const approxRadius = (rx + ry) / 2;
      const band = effectiveRadius / Math.max(4, approxRadius);
      return Math.abs(normDist - 1) <= band;
    };

    const samples = 5;
    for (let s = 0; s <= samples; s++) {
      const t = s / samples;
      if (checkPoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return true;
    }
    return false;
  }

  // Freehand stroke (`pen`, `highlighter`)
  const pts = stroke.points;
  if (pts.length === 3) {
    return pointToSegmentDistSq(pts[0], pts[1], x1, y1, x2, y2) <= rSq;
  }
  for (let i = 0; i + 5 < pts.length; i += 3) {
    if (
      segmentToSegmentDistSq(
        x1,
        y1,
        x2,
        y2,
        pts[i],
        pts[i + 1],
        pts[i + 3],
        pts[i + 4]
      ) <= rSq
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Finds all stroke IDs hit by an eraser segment sweep.
 */
export function findStrokesHitByEraser(
  strokes: InkStroke[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  eraserRadius: number = 14
): string[] {
  const hitIds: string[] = [];
  for (const stroke of strokes) {
    if (hitTestStrokeBySegment(stroke, x1, y1, x2, y2, eraserRadius, false)) {
      hitIds.push(stroke.id);
    }
  }
  return hitIds;
}

/**
 * Finds the topmost stroke under a single logical point (for click-selection or double-click text edit).
 */
export function findTopmostStrokeAtPoint(
  strokes: InkStroke[],
  x: number,
  y: number,
  hitRadius: number = 10
): InkStroke | null {
  for (let i = strokes.length - 1; i >= 0; i--) {
    if (hitTestStrokeBySegment(strokes[i], x, y, x, y, hitRadius, true)) {
      return strokes[i];
    }
  }
  return null;
}

/**
 * Ray-casting point-in-polygon check for lasso selection.
 * `polygon` is a flat array `[x0, y0, x1, y1, ...]`.
 */
export function isPointInPolygon(px: number, py: number, polygon: number[]): boolean {
  const n = Math.floor(polygon.length / 2);
  if (n < 3) return false;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i * 2];
    const yi = polygon[i * 2 + 1];
    const xj = polygon[j * 2];
    const yj = polygon[j * 2 + 1];
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Selects strokes enclosed by or significantly intersecting a lasso polygon `[x0, y0, x1, y1, ...]`.
 */
export function findStrokesInLasso(strokes: InkStroke[], lassoPolygon: number[]): string[] {
  if (lassoPolygon.length < 6) return [];

  // Compute lasso bbox for fast rejection
  let lMinX = Infinity;
  let lMinY = Infinity;
  let lMaxX = -Infinity;
  let lMaxY = -Infinity;
  for (let i = 0; i + 1 < lassoPolygon.length; i += 2) {
    const x = lassoPolygon[i];
    const y = lassoPolygon[i + 1];
    if (x < lMinX) lMinX = x;
    if (y < lMinY) lMinY = y;
    if (x > lMaxX) lMaxX = x;
    if (y > lMaxY) lMaxY = y;
  }

  const selected: string[] = [];
  for (const stroke of strokes) {
    const b = stroke.bbox;
    if (b.maxX < lMinX || b.minX > lMaxX || b.maxY < lMinY || b.minY > lMaxY) {
      continue;
    }

    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    if (isPointInPolygon(cx, cy, lassoPolygon)) {
      selected.push(stroke.id);
      continue;
    }

    // Check sampled stroke points (if any vertex falls inside lasso)
    let matched = false;
    for (let i = 0; i + 2 < stroke.points.length; i += 3) {
      if (isPointInPolygon(stroke.points[i], stroke.points[i + 1], lassoPolygon)) {
        matched = true;
        break;
      }
    }
    if (matched) {
      selected.push(stroke.id);
    }
  }
  return selected;
}

export function computeCombinedBBox(strokes: InkStroke[]): InkStrokeBBox | null {
  if (strokes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    const pad = s.tool === 'text' ? 2 : s.width / 2;
    if (s.bbox.minX - pad < minX) minX = s.bbox.minX - pad;
    if (s.bbox.minY - pad < minY) minY = s.bbox.minY - pad;
    if (s.bbox.maxX + pad > maxX) maxX = s.bbox.maxX + pad;
    if (s.bbox.maxY + pad > maxY) maxY = s.bbox.maxY + pad;
  }
  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Immutably translates a subset of strokes by `(dx, dy)` in logical coordinates,
 * preserving every original style, pressure, and metadata property.
 */
export function translateSelectedStrokes(
  strokes: InkStroke[],
  selectedIds: ReadonlySet<string>,
  dx: number,
  dy: number,
  nowMs: number = Date.now()
): InkStroke[] {
  if (selectedIds.size === 0 || (dx === 0 && dy === 0)) return strokes;
  const rdx = Math.round(dx * 100) / 100;
  const rdy = Math.round(dy * 100) / 100;

  return strokes.map((s) => {
    if (!selectedIds.has(s.id)) return s;
    const nextPoints = new Array<number>(s.points.length);
    for (let i = 0; i + 2 < s.points.length; i += 3) {
      nextPoints[i] = Math.round(clampCoord(s.points[i] + rdx, -1500, 19000) * 100) / 100;
      nextPoints[i + 1] =
        Math.round(clampCoord(s.points[i + 1] + rdy, -1950, MAX_SOLUTION_HEIGHT_PX + 1500) * 100) / 100;
      nextPoints[i + 2] = s.points[i + 2];
    }
    const nextBBox: InkStrokeBBox =
      s.tool === 'text'
        ? measureTextStrokeBBox(
            nextPoints[0],
            nextPoints[1],
            s.text || '',
            s.fontSize ?? 18
          )
        : computePointsBBox(nextPoints);

    return {
      ...s,
      points: nextPoints,
      bbox: nextBBox,
      updatedAtMs: nowMs,
    };
  });
}

// ============================================================================
// 6. CANVAS 2D VECTOR RENDERER
// ============================================================================

/**
 * Renders a single `InkStroke` onto a 2D canvas context whose transform is already set
 * to logical paper coordinates.
 */
export function renderInkStroke(
  ctx: CanvasRenderingContext2D,
  stroke: InkStroke,
  options?: { isHighlightedForErase?: boolean; isSelected?: boolean }
): void {
  if (!stroke || !Array.isArray(stroke.points) || stroke.points.length < 3) return;

  ctx.save();
  const baseOpacity = options?.isHighlightedForErase
    ? Math.max(0.15, stroke.opacity * 0.35)
    : stroke.opacity;
  ctx.globalAlpha = baseOpacity;

  if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = stroke.blendMode === 'source-over' ? 'source-over' : 'multiply';
    renderSmoothUniformPolyline(ctx, stroke.points, stroke.color, stroke.width, 'round');
    ctx.restore();
    return;
  }

  ctx.globalCompositeOperation = 'source-over';

  if (stroke.tool === 'pen') {
    renderPressureSensitivePen(ctx, stroke.points, stroke.color, stroke.width);
    ctx.restore();
    return;
  }

  if (stroke.tool === 'line') {
    renderLineShape(ctx, stroke.points, stroke.color, stroke.width);
    ctx.restore();
    return;
  }

  if (stroke.tool === 'arrow') {
    renderArrowShape(ctx, stroke.points, stroke.color, stroke.width);
    ctx.restore();
    return;
  }

  if (stroke.tool === 'rect') {
    renderRectShape(ctx, stroke.points, stroke.color, stroke.width);
    ctx.restore();
    return;
  }

  if (stroke.tool === 'ellipse') {
    renderEllipseShape(ctx, stroke.points, stroke.color, stroke.width);
    ctx.restore();
    return;
  }

  if (stroke.tool === 'text') {
    renderTextAnnotation(ctx, stroke);
    ctx.restore();
  }
}

function renderSmoothUniformPolyline(
  ctx: CanvasRenderingContext2D,
  points: number[],
  color: string,
  width: number,
  cap: CanvasLineCap
): void {
  const count = Math.floor(points.length / 3);
  if (count === 0) return;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';

  if (count === 1) {
    ctx.beginPath();
    ctx.arc(points[0], points[1], Math.max(1, width / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);

  if (count === 2) {
    ctx.lineTo(points[3], points[4]);
    ctx.stroke();
    return;
  }

  for (let i = 1; i < count - 1; i++) {
    const cx = points[i * 3];
    const cy = points[i * 3 + 1];
    const nx = points[(i + 1) * 3];
    const ny = points[(i + 1) * 3 + 1];
    const midX = (cx + nx) / 2;
    const midY = (cy + ny) / 2;
    ctx.quadraticCurveTo(cx, cy, midX, midY);
  }
  const lastIdx = (count - 1) * 3;
  ctx.lineTo(points[lastIdx], points[lastIdx + 1]);
  ctx.stroke();
}

function renderPressureSensitivePen(
  ctx: CanvasRenderingContext2D,
  points: number[],
  color: string,
  baseWidth: number
): void {
  const count = Math.floor(points.length / 3);
  if (count === 0) return;

  // Check if pressure actually varies meaningfully (stylus or velocity-modulated).
  // If flat uniform pressure, use a single fast smooth quadratic path.
  let minP = 1;
  let maxP = 0;
  for (let i = 0; i < count; i++) {
    const p = points[i * 3 + 2];
    if (p < minP) minP = p;
    if (p > maxP) maxP = p;
  }

  if (count <= 2 || maxP - minP < 0.04) {
    const avgP = (minP + maxP) / 2;
    const w = Math.max(0.6, baseWidth * (0.55 + avgP * 0.9));
    renderSmoothUniformPolyline(ctx, points, color, w, 'round');
    return;
  }

  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  let prevMidX = points[0];
  let prevMidY = points[1];

  for (let i = 1; i < count; i++) {
    const cx = points[(i - 1) * 3];
    const cy = points[(i - 1) * 3 + 1];
    const cp = points[(i - 1) * 3 + 2];
    const nx = points[i * 3];
    const ny = points[i * 3 + 1];
    const np = points[i * 3 + 2];

    const midX = i === count - 1 ? nx : (cx + nx) / 2;
    const midY = i === count - 1 ? ny : (cy + ny) / 2;
    const segPressure = (cp + np) / 2;
    const segWidth = Math.max(0.6, baseWidth * (0.45 + segPressure * 1.1));

    ctx.beginPath();
    ctx.lineWidth = segWidth;
    ctx.moveTo(prevMidX, prevMidY);
    ctx.quadraticCurveTo(cx, cy, midX, midY);
    ctx.stroke();

    prevMidX = midX;
    prevMidY = midY;
  }
}

function renderLineShape(
  ctx: CanvasRenderingContext2D,
  points: number[],
  color: string,
  width: number
): void {
  if (points.length < 6) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  ctx.lineTo(points[3], points[4]);
  ctx.stroke();
}

function renderArrowShape(
  ctx: CanvasRenderingContext2D,
  points: number[],
  color: string,
  width: number
): void {
  if (points.length < 6) return;
  const x0 = points[0];
  const y0 = points[1];
  const x1 = points[3];
  const y1 = points[4];
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const length = Math.hypot(x1 - x0, y1 - y0);
  const headLen = Math.min(Math.max(10, width * 4.2), Math.max(8, length * 0.4));
  const spread = Math.PI / 6.5;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Shaft
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  // Arrowhead chevron
  if (length >= 4) {
    ctx.beginPath();
    ctx.moveTo(x1 - headLen * Math.cos(angle - spread), y1 - headLen * Math.sin(angle - spread));
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1 - headLen * Math.cos(angle + spread), y1 - headLen * Math.sin(angle + spread));
    ctx.stroke();
  }
}

function renderRectShape(
  ctx: CanvasRenderingContext2D,
  points: number[],
  color: string,
  width: number
): void {
  if (points.length < 6) return;
  const x = Math.min(points[0], points[3]);
  const y = Math.min(points[1], points[4]);
  const w = Math.abs(points[3] - points[0]);
  const h = Math.abs(points[4] - points[1]);

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.strokeRect(x, y, w, h);
}

function renderEllipseShape(
  ctx: CanvasRenderingContext2D,
  points: number[],
  color: string,
  width: number
): void {
  if (points.length < 6) return;
  const cx = (points[0] + points[3]) / 2;
  const cy = (points[1] + points[4]) / 2;
  const rx = Math.max(0.5, Math.abs(points[3] - points[0]) / 2);
  const ry = Math.max(0.5, Math.abs(points[4] - points[1]) / 2);

  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function renderTextAnnotation(ctx: CanvasRenderingContext2D, stroke: InkStroke): void {
  const x = stroke.points[0];
  const y = stroke.points[1];
  const fontSize = stroke.fontSize ?? 18;
  const lines = String(stroke.text || '').split('\n');
  const lineHeight = fontSize * 1.38;

  ctx.fillStyle = stroke.color;
  ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, y + i * lineHeight);
  }
}

/**
 * Renders all strokes onto a canvas with optional selection highlight and erase preview.
 */
export function renderInkScene(
  ctx: CanvasRenderingContext2D,
  strokes: InkStroke[],
  logicalWidth: number,
  logicalHeight: number,
  options?: {
    erasedPreviewIds?: ReadonlySet<string>;
    selectedIds?: ReadonlySet<string>;
    selectionDragOffset?: { dx: number; dy: number } | null;
    editingTextId?: string | null;
    yMin?: number;
  }
): void {
  const yMin = typeof options?.yMin === 'number' && Number.isFinite(options.yMin) ? options.yMin : 0;
  ctx.clearRect(0, yMin, logicalWidth, logicalHeight - yMin);

  const selectedIds = options?.selectedIds;
  const dragOffset = options?.selectionDragOffset;
  const erasedIds = options?.erasedPreviewIds;
  const editingTextId = options?.editingTextId;

  // Render highlighters first so they naturally sit behind crisp ink when overlapping,
  // while preserving stroke ordering within each layer.
  for (const stroke of strokes) {
    if (editingTextId && stroke.id === editingTextId) continue;
    const isSelected = Boolean(selectedIds?.has(stroke.id));
    const isErasing = Boolean(erasedIds?.has(stroke.id));

    if (isSelected && dragOffset && (dragOffset.dx !== 0 || dragOffset.dy !== 0)) {
      ctx.save();
      ctx.translate(dragOffset.dx, dragOffset.dy);
      renderInkStroke(ctx, stroke, { isHighlightedForErase: isErasing, isSelected });
      ctx.restore();
    } else {
      renderInkStroke(ctx, stroke, { isHighlightedForErase: isErasing, isSelected });
    }
  }

  // Draw crisp selection frame around selected strokes
  if (selectedIds && selectedIds.size > 0) {
    const selectedStrokes = strokes.filter((s) => selectedIds.has(s.id));
    const box = computeCombinedBBox(selectedStrokes);
    if (box) {
      const dx = dragOffset?.dx ?? 0;
      const dy = dragOffset?.dy ?? 0;
      const pad = 6;
      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.05)';
      ctx.fillRect(
        box.minX + dx - pad,
        box.minY + dy - pad,
        box.maxX - box.minX + pad * 2,
        box.maxY - box.minY + pad * 2
      );
      ctx.strokeRect(
        box.minX + dx - pad,
        box.minY + dy - pad,
        box.maxX - box.minX + pad * 2,
        box.maxY - box.minY + pad * 2
      );
      ctx.restore();
    }
  }
}
