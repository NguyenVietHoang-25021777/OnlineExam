import type { InkStroke, PaperBackgroundStyle } from '../types/correction.js';
import { CORRECTION_LOGICAL_SHEET_WIDTH } from './correctionWorkspace.js';

export interface StrokeVerticalBounds {
  minY: number;
  maxY: number;
}

export interface InkSvgSliceOptions {
  /** Unique identifier for this question + slice so SVG <pattern> IDs never collide */
  sliceUid: string;
  /** Top logical Y coordinate of the slice viewport */
  yStart: number;
  /** Height of the slice viewport in logical paper CSS px */
  sliceHeight: number;
  /** Logical width (defaults to CORRECTION_LOGICAL_SHEET_WIDTH = 900) */
  logicalWidth?: number;
  /** Paper ruling style rendered as foreground SVG geometry */
  paperStyle: PaperBackgroundStyle;
  /** Optional ARIA label for accessibility */
  ariaLabel?: string;
}

export interface SerializedInkSvgSlice {
  sliceUid: string;
  patternId: string | null;
  viewBox: string;
  logicalWidth: number;
  yStart: number;
  yEnd: number;
  sliceHeight: number;
  /** Count of strokes intersecting this slice viewport */
  renderedStrokeCount: number;
  /** Complete self-contained vector <svg> markup */
  svgMarkup: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function escapeXmlAttr(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXmlText(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeSvgId(raw: string): string {
  const cleaned = String(raw || 'slice')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'slice';
}

/**
 * Computes conservative padded vertical bounds for any InkStroke so thick pen/highlighter
 * caps, arrowheads, and text descenders are never clipped prematurely at slice boundaries.
 */
export function computeStrokePaddedVerticalBounds(stroke: InkStroke): StrokeVerticalBounds {
  const rawMinY = Number.isFinite(stroke?.bbox?.minY) ? stroke.bbox.minY : 0;
  const rawMaxY = Number.isFinite(stroke?.bbox?.maxY) ? stroke.bbox.maxY : rawMinY;

  if (stroke.tool === 'text') {
    const fontSize = Number.isFinite(stroke.fontSize) ? Number(stroke.fontSize) : 18;
    // Extra vertical safety for Vietnamese stacked diacritics and descenders
    const topPad = Math.max(4, Math.ceil(fontSize * 0.25));
    const bottomPad = Math.max(6, Math.ceil(fontSize * 0.35));
    return {
      minY: rawMinY - topPad,
      maxY: rawMaxY + bottomPad,
    };
  }

  const width = Number.isFinite(stroke.width) ? Math.max(0.5, stroke.width) : 2.5;
  let pad = width * 0.85 + 2;

  if (stroke.tool === 'pen') {
    // Pressure-sensitive pen reaches up to 1.55 * baseWidth at max pressure
    pad = width * 0.85 + 2;
  } else if (stroke.tool === 'arrow') {
    // Arrowhead chevron extends laterally around endpoint
    const headLen = Math.max(10, width * 4.2);
    pad = Math.max(width + 2, headLen * 0.65);
  } else if (stroke.tool === 'highlighter') {
    pad = width * 0.6 + 2;
  }

  return {
    minY: rawMinY - pad,
    maxY: rawMaxY + pad,
  };
}

/**
 * Returns true if the stroke's padded vertical bounds intersect the logical slice `[yStart, yEnd]`.
 */
export function strokeIntersectsSlice(
  stroke: InkStroke,
  yStart: number,
  yEnd: number
): boolean {
  if (!stroke || !Array.isArray(stroke.points) || stroke.points.length < 3) {
    return false;
  }
  const bounds = computeStrokePaddedVerticalBounds(stroke);
  return bounds.maxY >= yStart && bounds.minY <= yEnd;
}

/**
 * Filters strokes intersecting `[yStart, yEnd]` while preserving their exact original order
 * and without mutating or cloning individual stroke objects.
 */
export function filterStrokesForSlice(
  strokes: readonly InkStroke[],
  yStart: number,
  yEnd: number
): InkStroke[] {
  const result: InkStroke[] = [];
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (strokeIntersectsSlice(s, yStart, yEnd)) {
      result.push(s);
    }
  }
  return result;
}

/**
 * Builds the smooth quadratic SVG path `d` attribute matching `renderSmoothUniformPolyline`
 * in `src/utils/inkEngine.ts`.
 */
function buildSmoothQuadraticPathD(points: readonly number[]): string {
  const count = Math.floor(points.length / 3);
  if (count < 2) return '';

  const parts: string[] = [`M ${round2(points[0])} ${round2(points[1])}`];

  if (count === 2) {
    parts.push(`L ${round2(points[3])} ${round2(points[4])}`);
    return parts.join(' ');
  }

  for (let i = 1; i < count - 1; i++) {
    const cx = points[i * 3];
    const cy = points[i * 3 + 1];
    const nx = points[(i + 1) * 3];
    const ny = points[(i + 1) * 3 + 1];
    const midX = (cx + nx) / 2;
    const midY = (cy + ny) / 2;
    parts.push(`Q ${round2(cx)} ${round2(cy)} ${round2(midX)} ${round2(midY)}`);
  }
  const lastIdx = (count - 1) * 3;
  parts.push(`L ${round2(points[lastIdx])} ${round2(points[lastIdx + 1])}`);
  return parts.join(' ');
}

function serializeSmoothUniformPolylineSvg(
  points: readonly number[],
  color: string,
  width: number,
  opacity: number,
  strokeId: string,
  extraAttrs: string = ''
): string {
  const count = Math.floor(points.length / 3);
  if (count === 0) return '';

  const safeColor = escapeXmlAttr(color);
  const safeId = escapeXmlAttr(strokeId);
  const safeOpacity = round2(opacity);
  const safeWidth = round2(width);

  if (count === 1) {
    const r = round2(Math.max(1, width / 2));
    return `<circle data-stroke-id="${safeId}" cx="${round2(points[0])}" cy="${round2(points[1])}" r="${r}" fill="${safeColor}" fill-opacity="${safeOpacity}"${extraAttrs} />`;
  }

  const d = buildSmoothQuadraticPathD(points);
  return `<path data-stroke-id="${safeId}" d="${d}" fill="none" stroke="${safeColor}" stroke-width="${safeWidth}" stroke-opacity="${safeOpacity}" stroke-linecap="round" stroke-linejoin="round"${extraAttrs} />`;
}

/**
 * Serializes a pressure-sensitive `pen` stroke using the exact same quadratic midpoint
 * and pressure-width mapping as `renderPressureSensitivePen` in `src/utils/inkEngine.ts`.
 */
function serializePenStrokeSvg(stroke: InkStroke): string {
  const points = stroke.points;
  const count = Math.floor(points.length / 3);
  if (count === 0) return '';

  let minP = 1;
  let maxP = 0;
  for (let i = 0; i < count; i++) {
    const p = points[i * 3 + 2];
    if (p < minP) minP = p;
    if (p > maxP) maxP = p;
  }

  // Uniform pressure fast path (matches inkEngine.ts:945-950)
  if (count <= 2 || maxP - minP < 0.04) {
    const avgP = (minP + maxP) / 2;
    const w = Math.max(0.6, stroke.width * (0.55 + avgP * 0.9));
    return serializeSmoothUniformPolylineSvg(
      points,
      stroke.color,
      w,
      stroke.opacity,
      stroke.id,
      ' data-tool="pen"'
    );
  }

  // Variable-pressure segmented quadratic path (matches inkEngine.ts:956-980)
  const safeColor = escapeXmlAttr(stroke.color);
  const safeId = escapeXmlAttr(stroke.id);
  const safeOpacity = round2(stroke.opacity);

  const segments: string[] = [];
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
    const segWidth = round2(Math.max(0.6, stroke.width * (0.45 + segPressure * 1.1)));

    segments.push(
      `<path d="M ${round2(prevMidX)} ${round2(prevMidY)} Q ${round2(cx)} ${round2(cy)} ${round2(midX)} ${round2(midY)}" stroke-width="${segWidth}" />`
    );

    prevMidX = midX;
    prevMidY = midY;
  }

  return `<g data-stroke-id="${safeId}" data-tool="pen" data-pressure-variable="true" fill="none" stroke="${safeColor}" stroke-opacity="${safeOpacity}" stroke-linecap="round" stroke-linejoin="round">${segments.join('')}</g>`;
}

function serializeHighlighterStrokeSvg(stroke: InkStroke): string {
  const blendAttr =
    stroke.blendMode === 'source-over'
      ? ''
      : ' style="mix-blend-mode:multiply"';
  return serializeSmoothUniformPolylineSvg(
    stroke.points,
    stroke.color,
    stroke.width,
    stroke.opacity,
    stroke.id,
    ` data-tool="highlighter"${blendAttr}`
  );
}

function serializeLineStrokeSvg(stroke: InkStroke): string {
  if (stroke.points.length < 6) return '';
  return `<line data-stroke-id="${escapeXmlAttr(stroke.id)}" data-tool="line" x1="${round2(stroke.points[0])}" y1="${round2(stroke.points[1])}" x2="${round2(stroke.points[3])}" y2="${round2(stroke.points[4])}" stroke="${escapeXmlAttr(stroke.color)}" stroke-width="${round2(stroke.width)}" stroke-opacity="${round2(stroke.opacity)}" stroke-linecap="round" />`;
}

function serializeArrowStrokeSvg(stroke: InkStroke): string {
  if (stroke.points.length < 6) return '';
  const x0 = stroke.points[0];
  const y0 = stroke.points[1];
  const x1 = stroke.points[3];
  const y1 = stroke.points[4];
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const length = Math.hypot(x1 - x0, y1 - y0);
  const headLen = Math.min(Math.max(10, stroke.width * 4.2), Math.max(8, length * 0.4));
  const spread = Math.PI / 6.5;

  const safeColor = escapeXmlAttr(stroke.color);
  const safeWidth = round2(stroke.width);
  const safeOpacity = round2(stroke.opacity);

  const shaft = `<line x1="${round2(x0)}" y1="${round2(y0)}" x2="${round2(x1)}" y2="${round2(y1)}" />`;
  let head = '';
  if (length >= 4) {
    const lx = round2(x1 - headLen * Math.cos(angle - spread));
    const ly = round2(y1 - headLen * Math.sin(angle - spread));
    const rx = round2(x1 - headLen * Math.cos(angle + spread));
    const ry = round2(y1 - headLen * Math.sin(angle + spread));
    head = `<path d="M ${lx} ${ly} L ${round2(x1)} ${round2(y1)} L ${rx} ${ry}" />`;
  }

  return `<g data-stroke-id="${escapeXmlAttr(stroke.id)}" data-tool="arrow" fill="none" stroke="${safeColor}" stroke-width="${safeWidth}" stroke-opacity="${safeOpacity}" stroke-linecap="round" stroke-linejoin="round">${shaft}${head}</g>`;
}

function serializeRectStrokeSvg(stroke: InkStroke): string {
  if (stroke.points.length < 6) return '';
  const x = round2(Math.min(stroke.points[0], stroke.points[3]));
  const y = round2(Math.min(stroke.points[1], stroke.points[4]));
  const w = round2(Math.abs(stroke.points[3] - stroke.points[0]));
  const h = round2(Math.abs(stroke.points[4] - stroke.points[1]));
  return `<rect data-stroke-id="${escapeXmlAttr(stroke.id)}" data-tool="rect" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${escapeXmlAttr(stroke.color)}" stroke-width="${round2(stroke.width)}" stroke-opacity="${round2(stroke.opacity)}" stroke-linejoin="round" />`;
}

function serializeEllipseStrokeSvg(stroke: InkStroke): string {
  if (stroke.points.length < 6) return '';
  const cx = round2((stroke.points[0] + stroke.points[3]) / 2);
  const cy = round2((stroke.points[1] + stroke.points[4]) / 2);
  const rx = round2(Math.max(0.5, Math.abs(stroke.points[3] - stroke.points[0]) / 2));
  const ry = round2(Math.max(0.5, Math.abs(stroke.points[4] - stroke.points[1]) / 2));
  return `<ellipse data-stroke-id="${escapeXmlAttr(stroke.id)}" data-tool="ellipse" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${escapeXmlAttr(stroke.color)}" stroke-width="${round2(stroke.width)}" stroke-opacity="${round2(stroke.opacity)}" />`;
}

function serializeTextStrokeSvg(stroke: InkStroke): string {
  if (stroke.points.length < 3) return '';
  const x = round2(stroke.points[0]);
  const y = round2(stroke.points[1]);
  const fontSize = round2(stroke.fontSize ?? 18);
  const lineHeight = fontSize * 1.38;
  const lines = String(stroke.text || '').split('\n');

  const tspans = lines
    .map((line, idx) => {
      const ly = round2(y + idx * lineHeight);
      const safeLine = line.length > 0 ? escapeXmlText(line) : '&#160;';
      return `<tspan x="${x}" y="${ly}">${safeLine}</tspan>`;
    })
    .join('');

  return `<text data-stroke-id="${escapeXmlAttr(stroke.id)}" data-tool="text" x="${x}" y="${y}" fill="${escapeXmlAttr(stroke.color)}" fill-opacity="${round2(stroke.opacity)}" font-size="${fontSize}" font-weight="500" font-family="&quot;Plus Jakarta Sans&quot;, &quot;DM Sans&quot;, &quot;Inter&quot;, system-ui, sans-serif" dominant-baseline="text-before-edge" xml:space="preserve">${tspans}</text>`;
}

/**
 * Serializes a single persisted `InkStroke` into crisp vector SVG markup without
 * mutating or rescaling any coordinates.
 */
export function serializeInkStrokeToSvg(stroke: InkStroke): string {
  if (!stroke || !Array.isArray(stroke.points) || stroke.points.length < 3) return '';
  switch (stroke.tool) {
    case 'pen':
      return serializePenStrokeSvg(stroke);
    case 'highlighter':
      return serializeHighlighterStrokeSvg(stroke);
    case 'line':
      return serializeLineStrokeSvg(stroke);
    case 'arrow':
      return serializeArrowStrokeSvg(stroke);
    case 'rect':
      return serializeRectStrokeSvg(stroke);
    case 'ellipse':
      return serializeEllipseStrokeSvg(stroke);
    case 'text':
      return serializeTextStrokeSvg(stroke);
    default:
      return '';
  }
}

/**
 * Builds foreground vector SVG `<defs>` + ruling `<rect>` for the paper background.
 * Because these are foreground SVG elements (not CSS `background-image`), notebook
 * rulings remain visible in PDF exports even when browser "Background graphics" is OFF.
 * Uses `patternUnits="userSpaceOnUse"` in the logical coordinate system so ruling lines
 * stay seamlessly aligned across multi-page slices.
 */
function buildPaperRulingSvg(params: {
  paperStyle: PaperBackgroundStyle;
  sliceUid: string;
  logicalWidth: number;
  yStart: number;
  sliceHeight: number;
}): { defs: string; layerContent: string; patternId: string | null } {
  const { paperStyle, sliceUid, logicalWidth, yStart, sliceHeight } = params;
  const safeY = round2(yStart);
  const safeH = round2(sliceHeight);
  const safeW = round2(logicalWidth);

  const baseWhiteRect = `<rect x="0" y="${safeY}" width="${safeW}" height="${safeH}" fill="#FFFFFF" />`;

  if (paperStyle === 'blank') {
    return {
      defs: '',
      layerContent: baseWhiteRect,
      patternId: null,
    };
  }

  const patternId = `se_pat_${sanitizeSvgId(sliceUid)}_${paperStyle}`;
  let patternDef = '';

  if (paperStyle === 'lined') {
    // Matches HandwritingCanvas.tsx: 32px vertical spacing starting at y=12px
    patternDef = `<pattern id="${patternId}" patternUnits="userSpaceOnUse" x="0" y="12" width="${safeW}" height="32"><line x1="0" y1="31.5" x2="${safeW}" y2="31.5" stroke="#94A3B8" stroke-opacity="0.30" stroke-width="1" /></pattern>`;
  } else if (paperStyle === 'grid') {
    // Matches HandwritingCanvas.tsx: 28x28px square grid
    patternDef = `<pattern id="${patternId}" patternUnits="userSpaceOnUse" x="0" y="0" width="28" height="28"><path d="M 28 0 L 0 0 0 28" fill="none" stroke="#94A3B8" stroke-opacity="0.24" stroke-width="1" /></pattern>`;
  } else if (paperStyle === 'dot') {
    // Matches HandwritingCanvas.tsx: 24x24px dot matrix centered at (12, 12)
    patternDef = `<pattern id="${patternId}" patternUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><circle cx="12" cy="12" r="1.05" fill="#94A3B8" fill-opacity="0.46" /></pattern>`;
  }

  const rulingRect = `<rect x="0" y="${safeY}" width="${safeW}" height="${safeH}" fill="url(#${patternId})" />`;
  return {
    defs: `<defs>${patternDef}</defs>`,
    layerContent: `${baseWhiteRect}${rulingRect}`,
    patternId,
  };
}

/**
 * Renders a slice `[yStart, yStart + sliceHeight]` of a question's writing area into a
 * self-contained, deterministic vector `<svg>` element using the exact original logical
 * coordinate system (`viewBox="0 yStart 900 sliceHeight"`).
 *
 * Explicit layer ordering:
 * 1. Paper background and foreground ruling (`data-svg-layer="paper"`)
 * 2. Highlighters (`data-svg-layer="highlighters"`)
 * 3. Pen strokes and geometric shapes (`data-svg-layer="ink-and-shapes"`)
 * 4. Text annotations (`data-svg-layer="text"`)
 */
export function serializeInkSliceToSvg(
  strokes: readonly InkStroke[],
  options: InkSvgSliceOptions
): SerializedInkSvgSlice {
  const logicalWidth =
    options.logicalWidth && options.logicalWidth > 0
      ? options.logicalWidth
      : CORRECTION_LOGICAL_SHEET_WIDTH;
  const yStart = round2(Math.max(0, options.yStart));
  const sliceHeight = round2(Math.max(1, options.sliceHeight));
  const yEnd = round2(yStart + sliceHeight);
  const viewBox = `0 ${yStart} ${round2(logicalWidth)} ${sliceHeight}`;

  const visibleStrokes = filterStrokesForSlice(strokes, yStart, yEnd);

  const highlighterParts: string[] = [];
  const inkAndShapeParts: string[] = [];
  const textParts: string[] = [];

  for (let i = 0; i < visibleStrokes.length; i++) {
    const stroke = visibleStrokes[i];
    const markup = serializeInkStrokeToSvg(stroke);
    if (!markup) continue;
    if (stroke.tool === 'highlighter') {
      highlighterParts.push(markup);
    } else if (stroke.tool === 'text') {
      textParts.push(markup);
    } else {
      inkAndShapeParts.push(markup);
    }
  }

  const ruling = buildPaperRulingSvg({
    paperStyle: options.paperStyle,
    sliceUid: options.sliceUid,
    logicalWidth,
    yStart,
    sliceHeight,
  });

  const ariaAttr = options.ariaLabel
    ? ` role="img" aria-label="${escapeXmlAttr(options.ariaLabel)}"`
    : ' aria-hidden="true"';

  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" preserveAspectRatio="xMidYMin meet" overflow="hidden" style="display:block;width:100%;height:auto;isolation:isolate;"${ariaAttr}>`,
    ruling.defs,
    `<g data-svg-layer="paper">${ruling.layerContent}</g>`,
    `<g data-svg-layer="highlighters">${highlighterParts.join('')}</g>`,
    `<g data-svg-layer="ink-and-shapes">${inkAndShapeParts.join('')}</g>`,
    `<g data-svg-layer="text">${textParts.join('')}</g>`,
    `</svg>`,
  ].join('');

  return {
    sliceUid: options.sliceUid,
    patternId: ruling.patternId,
    viewBox,
    logicalWidth,
    yStart,
    yEnd,
    sliceHeight,
    renderedStrokeCount: visibleStrokes.length,
    svgMarkup,
  };
}
