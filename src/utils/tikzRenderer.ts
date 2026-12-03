import type { QuestionDiagram } from '../types/index.js';

export interface TikzRenderResult {
  success: boolean;
  svgContent?: string;
  sourceType: 'tikz' | 'pgfplots';
  status: 'rendered' | 'unsupported_tikz' | 'needs_review';
  warning?: string;
  rawSource: string;
}

const UNSAFE_LATEX_PRIMITIVES = [
  /\\write18\b/i,
  /\\immediate\b/i,
  /\\openout\b/i,
  /\\openin\b/i,
  /\\input\b/i,
  /\\include\b/i,
  /\\catcode\b/i,
  /\\csname\b/i,
  /\\read\b/i,
];

const COLOR_MAP: Record<string, string> = {
  black: '#0f172a',
  white: '#ffffff',
  red: '#e11d48',
  blue: '#2563eb',
  green: '#16a34a',
  darkgreen: '#15803d',
  teal: '#0d9488',
  cyan: '#0891b2',
  magenta: '#db2777',
  purple: '#7c3aed',
  violet: '#6d28d9',
  orange: '#ea580c',
  amber: '#d97706',
  yellow: '#ca8a04',
  brown: '#78350f',
  gray: '#64748b',
  grey: '#64748b',
  lightgray: '#cbd5e1',
  darkgray: '#334155',
  indigo: '#4f46e5',
  emerald: '#059669',
};

function isEscaped(str: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && str[i] === '\\'; i--) {
    backslashes++;
  }
  return backslashes % 2 === 1;
}

function stripTikzComments(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '%' && !isEscaped(line, i)) {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

function extractBalancedBraceGroup(
  str: string,
  openBraceIdx: number
): { content: string; endIndex: number } | null {
  if (openBraceIdx < 0 || openBraceIdx >= str.length || str[openBraceIdx] !== '{') {
    return null;
  }
  let depth = 0;
  for (let i = openBraceIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === '{' && !isEscaped(str, i)) {
      depth++;
    } else if (ch === '}' && !isEscaped(str, i)) {
      depth--;
      if (depth === 0) {
        return { content: str.slice(openBraceIdx + 1, i), endIndex: i + 1 };
      }
    }
  }
  return null;
}

function splitTopLevel(str: string, delimiter: string): string[] {
  const parts: string[] = [];
  let braceDepth = 0;
  let parenDepth = 0;
  let start = 0;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '{' && !isEscaped(str, i)) {
      braceDepth++;
    } else if (ch === '}' && !isEscaped(str, i)) {
      if (braceDepth > 0) braceDepth--;
    } else if (ch === '(' && !isEscaped(str, i)) {
      parenDepth++;
    } else if (ch === ')' && !isEscaped(str, i)) {
      if (parenDepth > 0) parenDepth--;
    } else if (ch === delimiter && braceDepth === 0 && parenDepth === 0 && !isEscaped(str, i)) {
      parts.push(str.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(str.slice(start));
  return parts;
}

function computeSvgIdSuffix(source: string): string {
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).slice(0, 8);
}

/**
 * Sanitizes SVG markup to prevent XSS, script execution, or external resource loading.
 */
export function sanitizeSvgContent(svg: string): string {
  if (!svg || typeof svg !== 'string') return '';
  const clean = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/?>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(?:iframe|object|embed|link|meta|style)[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html):?[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html):?[^']*'|(?:javascript|vbscript):[^\s>]+)/gi,
      ''
    )
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*https?:\/\/[^"]*"|'\s*https?:\/\/[^']*'|https?:\/\/[^\s>]+)/gi, '');

  if (!clean.trim().startsWith('<svg')) {
    return '';
  }
  return clean;
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Converts LaTeX math symbols in labels ($A_1$, \frac{a}{b}, \sqrt{3}, \alpha, +\infty)
 * into clean human-readable Unicode mathematical typography for SVG <text>.
 */
export function formatLatexLabelForSvg(raw: string): string {
  if (!raw) return '';
  let s = raw.trim();
  // Strip outer $...$
  s = s.replace(/^\$+([\s\S]*?)\$+$/, '$1').trim();
  // Convert \dfrac, \tfrac, \frac{a}{b} -> a/b
  s = s.replace(/\\[dt]?frac\s*\{\s*([^{}]+)\s*\}\s*\{\s*([^{}]+)\s*\}/g, '($1)/($2)');
  // Clean simple single-char fractions like (1)/(2) -> 1/2
  s = s.replace(/\(([a-zA-Z0-9+-]+)\)\/\(([a-zA-Z0-9+-]+)\)/g, '$1/$2');
  // \sqrt{x} -> √(x) or √x
  s = s.replace(/\\sqrt\s*\{\s*([a-zA-Z0-9]+)\s*\}/g, '√$1');
  s = s.replace(/\\sqrt\s*\{\s*([^{}]+)\s*\}/g, '√($1)');
  // \vec{AB} or \overrightarrow{AB} -> AB⃗
  s = s.replace(/\\(?:vec|overrightarrow)\s*\{\s*([^{}]+)\s*\}/g, '$1\u20D7');
  // \widehat{ABC} -> ∠ABC
  s = s.replace(/\\widehat\s*\{\s*([^{}]+)\s*\}/g, '∠$1');

  const symbolMap: Array<[RegExp, string]> = [
    [/\\infty\b/g, '∞'],
    [/\\pi\b/g, 'π'],
    [/\\alpha\b/g, 'α'],
    [/\\beta\b/g, 'β'],
    [/\\gamma\b/g, 'γ'],
    [/\\delta\b/g, 'δ'],
    [/\\Delta\b/g, 'Δ'],
    [/\\theta\b/g, 'θ'],
    [/\\lambda\b/g, 'λ'],
    [/\\mu\b/g, 'μ'],
    [/\\sigma\b/g, 'σ'],
    [/\\varphi\b/g, 'φ'],
    [/\\phi\b/g, 'φ'],
    [/\\omega\b/g, 'ω'],
    [/\\Omega\b/g, 'Ω'],
    [/\\pm\b/g, '±'],
    [/\\mp\b/g, '∓'],
    [/\\times\b/g, '×'],
    [/\\cdot\b/g, '·'],
    [/\\div\b/g, '÷'],
    [/\\leq?\b/g, '≤'],
    [/\\geq?\b/g, '≥'],
    [/\\neq?\b/g, '≠'],
    [/\\approx\b/g, '≈'],
    [/\\perp\b/g, '⊥'],
    [/\\parallel\b/g, '∥'],
    [/\\triangle\b/g, '△'],
    [/\\angle\b/g, '∠'],
    [/\\circ\b/g, '°'],
    [/\^\{\\circ\}/g, '°'],
    [/\^\\circ/g, '°'],
    [/\\mathbb\{R\}/g, 'ℝ'],
    [/\\text\s*\{([^{}]*)\}/g, '$1'],
    [/\\mathrm\s*\{([^{}]*)\}/g, '$1'],
    [/\\mathbf\s*\{([^{}]*)\}/g, '$1'],
    [/\\mathit\s*\{([^{}]*)\}/g, '$1'],
    [/\\left\b|\\right\b/g, ''],
    [/\\,/g, ' '],
    [/\\;/g, ' '],
    [/\\quad\b|\\qquad\b/g, '  '],
  ];
  for (const [regex, rep] of symbolMap) {
    s = s.replace(regex, rep);
  }

  // Subscripts and superscripts for common digits/letters
  const subMap: Record<string, string> = {
    '0': '₀',
    '1': '₁',
    '2': '₂',
    '3': '₃',
    '4': '₄',
    '5': '₅',
    '6': '₆',
    '7': '₇',
    '8': '₈',
    '9': '₉',
    '+': '₊',
    '-': '₋',
    i: 'ᵢ',
    j: 'ⱼ',
    n: 'ₙ',
    m: 'ₘ',
    x: 'ₓ',
  };
  const supMap: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
    '+': '⁺',
    '-': '⁻',
    n: 'ⁿ',
    '\'': '′',
  };

  s = s.replace(/_\{([0-9+-ijnmx]+)\}/g, (_, chars: string) =>
    chars
      .split('')
      .map((c) => subMap[c] || c)
      .join('')
  );
  s = s.replace(/_([0-9ijnmx])/g, (_, c: string) => subMap[c] || `_${c}`);

  s = s.replace(/\^\{([0-9+-n']+)\}/g, (_, chars: string) =>
    chars
      .split('')
      .map((c) => supMap[c] || c)
      .join('')
  );
  s = s.replace(/\^([0-9n])/g, (_, c: string) => supMap[c] || `^${c}`);

  // Strip remaining $ and curly braces
  s = s.replace(/\$/g, '').replace(/[{}]/g, '').trim();
  return s;
}

function resolveTikzColor(rawColor?: string): { color: string; opacity: number } {
  if (!rawColor) return { color: '#0f172a', opacity: 1 };
  const parts = rawColor.trim().toLowerCase().split('!');
  const baseName = parts[0].trim();
  const baseHex = COLOR_MAP[baseName] || '#0f172a';
  if (parts.length > 1) {
    const pct = parseFloat(parts[1]);
    if (!Number.isNaN(pct)) {
      return { color: baseHex, opacity: Math.max(0.08, Math.min(1, pct / 100)) };
    }
  }
  return { color: baseHex, opacity: 1 };
}

type MathToken =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; value: string }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { kind: 'lparen' }
  | { kind: 'rparen' };

function tokenizeMathExpression(expr: string): MathToken[] | null {
  const s = expr
    .trim()
    .replace(/^\{+|\}+$/g, '')
    .replace(/\u2212/g, '-')
    .replace(/\\x\b/g, 'x')
    .replace(/\\pi\b/gi, 'pi')
    .replace(/\*\*/g, '^');

  const tokens: MathToken[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const start = i;
      let sawDot = false;
      while (i < s.length && (/[0-9]/.test(s[i]) || (!sawDot && s[i] === '.'))) {
        if (s[i] === '.') sawDot = true;
        i++;
      }
      // Scientific notation e.g. 1e-3 (only when followed by digits or +/-digits)
      if (i < s.length && (s[i] === 'e' || s[i] === 'E')) {
        const next = s[i + 1];
        const next2 = s[i + 2];
        if ((next && /[0-9]/.test(next)) || ((next === '+' || next === '-') && next2 && /[0-9]/.test(next2))) {
          i++;
          if (s[i] === '+' || s[i] === '-') i++;
          while (i < s.length && /[0-9]/.test(s[i])) i++;
        }
      }
      const numStr = s.slice(start, i);
      const val = Number(numStr);
      if (numStr === '.' || Number.isNaN(val)) return null;
      tokens.push({ kind: 'num', value: val });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      const start = i;
      while (i < s.length && /[a-zA-Z]/.test(s[i])) i++;
      tokens.push({ kind: 'ident', value: s.slice(start, i).toLowerCase() });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ kind: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i++;
      continue;
    }

    return null;
  }

  return tokens;
}

const MATH_FUNCS: Record<string, (v: number) => number> = {
  sin: (v) => Math.sin(v),
  cos: (v) => Math.cos(v),
  tan: (v) => Math.tan(v),
  deg: (v) => (v * 180) / Math.PI,
  rad: (v) => (v * Math.PI) / 180,
  sqrt: (v) => Math.sqrt(v),
  abs: (v) => Math.abs(v),
  exp: (v) => Math.exp(v),
  ln: (v) => Math.log(v),
  log: (v) => Math.log10(v),
};

/**
 * Safe mathematical expression evaluator for TikZ / PGFPlots \addplot and plot(\x, {expr})
 * Supports x, \x, +, -, *, /, ^, **, sin, cos, tan, deg, rad, sqrt, abs, exp, ln, log, pi, e.
 * Uses a strict recursive-descent parser (no eval() or Function()) and handles unary minus
 * before exponentiation (e.g. -x^2 = -(x^2)) and implicit multiplication (e.g. 2x, 2sin(x)).
 */
export function evaluateMathExpression(expr: string, xVal: number): number {
  if (!expr) return NaN;
  const tokens = tokenizeMathExpression(expr);
  if (!tokens || tokens.length === 0) return NaN;

  let pos = 0;
  const peek = (): MathToken | undefined => tokens[pos];
  const consume = (): MathToken => tokens[pos++];

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (pos < tokens.length) {
      const tok = peek();
      if (tok?.kind === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseMulDiv();
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const canStartImplicitFactor = (tok: MathToken | undefined): boolean =>
    Boolean(tok && (tok.kind === 'lparen' || tok.kind === 'ident' || tok.kind === 'num'));

  const parseMulDiv = (): number => {
    let left = parseUnary();
    while (pos < tokens.length) {
      const tok = peek();
      if (tok?.kind === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parseUnary();
        left = tok.value === '*' ? left * right : left / right;
      } else if (canStartImplicitFactor(tok)) {
        const right = parsePower();
        left = left * right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): number => {
    const tok = peek();
    if (tok?.kind === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseUnary();
      return tok.value === '-' ? -val : val;
    }
    return parsePower();
  };

  const parsePower = (): number => {
    const base = parsePrimary();
    const tok = peek();
    if (tok?.kind === 'op' && tok.value === '^') {
      consume();
      const exponent = parseUnary();
      return Math.pow(base, exponent);
    }
    return base;
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) return NaN;

    if (tok.kind === 'num') {
      consume();
      return tok.value;
    }

    if (tok.kind === 'lparen') {
      consume();
      const val = parseAddSub();
      if (peek()?.kind !== 'rparen') return NaN;
      consume();
      return val;
    }

    if (tok.kind === 'ident') {
      consume();
      if (tok.value === 'x') return xVal;
      if (tok.value === 'pi') return Math.PI;
      if (tok.value === 'e') return Math.E;
      const fn = MATH_FUNCS[tok.value];
      if (fn && peek()?.kind === 'lparen') {
        consume();
        const arg = parseAddSub();
        if (peek()?.kind !== 'rparen') return NaN;
        consume();
        return fn(arg);
      }
      return NaN;
    }

    return NaN;
  };

  const result = parseAddSub();
  if (pos !== tokens.length) return NaN;
  return typeof result === 'number' && Number.isFinite(result) ? result : NaN;
}

function evalCoordValue(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/(?:cm|pt|mm|em)$/i, '').trim();
  const direct = Number(cleaned);
  if (!Number.isNaN(direct)) return direct;
  const evaluated = evaluateMathExpression(cleaned, 0);
  return Number.isNaN(evaluated) ? 0 : evaluated;
}

/**
 * Renders Vietnamese High School Variation Tables (\tkzTabInit / \tkzTabLine / \tkzTabVar) into SVG.
 */
function renderTkzTabToSvg(source: string): TikzRenderResult {
  const idSuffix = computeSvgIdSuffix(source);
  const arrowId = `tikz-arrow-${idSuffix}`;

  const extractCmdBraceArgs = (cmdName: string, count: number): string[] | null => {
    const rx = new RegExp(`\\\\${cmdName}\\b(?:\\s*\\[[^\\]]*\\])?\\s*\\{`);
    const m = source.match(rx);
    if (!m || m.index === undefined) return null;
    let cursor = m.index + m[0].length - 1;
    const args: string[] = [];
    for (let k = 0; k < count; k++) {
      while (cursor < source.length && /\s/.test(source[cursor])) cursor++;
      const grp = extractBalancedBraceGroup(source, cursor);
      if (!grp) return null;
      args.push(grp.content);
      cursor = grp.endIndex;
    }
    return args;
  };

  // Extract headers from \tkzTabInit[...]{row1 / h1, row2 / h2, ...}{x_1, x_2, ...}
  const initArgs = extractCmdBraceArgs('tkzTabInit', 2);
  if (!initArgs) {
    return {
      success: false,
      sourceType: 'tikz',
      status: 'unsupported_tikz',
      warning: 'Không thể phân tích cú pháp bảng biến thiên \\tkzTabInit.',
      rawSource: source,
    };
  }

  const rowHeaders = splitTopLevel(initArgs[0], ',')
    .map((r) => formatLatexLabelForSvg(r.split('/')[0] || ''))
    .filter(Boolean);
  const xValues = splitTopLevel(initArgs[1], ',')
    .map((x) => formatLatexLabelForSvg(x))
    .filter(Boolean);

  const lineArgs = extractCmdBraceArgs('tkzTabLine', 1);
  const lineTokens = lineArgs
    ? splitTopLevel(lineArgs[0], ',').map((t) => t.trim())
    : [];

  const varArgs = extractCmdBraceArgs('tkzTabVar', 1);
  const varTokens = varArgs
    ? splitTopLevel(varArgs[0], ',').map((t) => t.trim())
    : [];

  const colCount = Math.max(2, xValues.length);
  const leftColWidth = 85;
  const colWidth = 95;
  const width = leftColWidth + colCount * colWidth + 20;
  const headerH = 42;
  const signH = lineTokens.length > 0 ? 42 : 0;
  const varH = varTokens.length > 0 ? 96 : 0;
  const height = headerH + signH + varH + 16;

  const elements: string[] = [];
  elements.push(
    `<rect x="4" y="4" width="${width - 8}" height="${height - 8}" rx="8" fill="#ffffff" stroke="#1e293b" stroke-width="1.6"/>`
  );
  // Vertical divider after row titles
  elements.push(
    `<line x1="${leftColWidth}" y1="4" x2="${leftColWidth}" y2="${height - 4}" stroke="#1e293b" stroke-width="1.5"/>`
  );
  // Horizontal divider after x row
  elements.push(
    `<line x1="4" y1="${headerH}" x2="${width - 4}" y2="${headerH}" stroke="#1e293b" stroke-width="1.5"/>`
  );

  // Row 1: x
  elements.push(
    `<text x="${leftColWidth / 2}" y="${headerH / 2 + 6}" text-anchor="middle" font-family="serif" font-style="italic" font-size="15" font-weight="bold" fill="#0f172a">${escapeXml(rowHeaders[0] || 'x')}</text>`
  );
  xValues.forEach((xv, idx) => {
    const cx = leftColWidth + idx * colWidth + colWidth / 2;
    elements.push(
      `<text x="${cx}" y="${headerH / 2 + 6}" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="600" fill="#0f172a">${escapeXml(xv)}</text>`
    );
  });

  // Row 2: f'(x) sign row
  if (signH > 0) {
    const yMid = headerH + signH / 2 + 5;
    elements.push(
      `<text x="${leftColWidth / 2}" y="${yMid}" text-anchor="middle" font-family="serif" font-style="italic" font-size="15" font-weight="bold" fill="#0f172a">${escapeXml(rowHeaders[1] || "f'(x)")}</text>`
    );
    if (varH > 0) {
      elements.push(
        `<line x1="4" y1="${headerH + signH}" x2="${width - 4}" y2="${headerH + signH}" stroke="#1e293b" stroke-width="1.5"/>`
      );
    }
    lineTokens.forEach((tok, idx) => {
      const cx = leftColWidth + (idx * colWidth) / 2 + colWidth / 2;
      if (tok === 'd') {
        // Double bar for asymptote
        elements.push(
          `<line x1="${cx - 2}" y1="${headerH}" x2="${cx - 2}" y2="${headerH + signH}" stroke="#475569" stroke-width="1.3"/>`,
          `<line x1="${cx + 2}" y1="${headerH}" x2="${cx + 2}" y2="${headerH + signH}" stroke="#475569" stroke-width="1.3"/>`
        );
      } else if (tok === 'z') {
        elements.push(
          `<text x="${cx}" y="${yMid}" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="bold" fill="#0f172a">0</text>`
        );
      } else if (tok) {
        const cleanTok = formatLatexLabelForSvg(tok);
        elements.push(
          `<text x="${cx}" y="${yMid}" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="bold" fill="${cleanTok === '+' ? '#16a34a' : cleanTok === '-' ? '#e11d48' : '#0f172a'}">${escapeXml(cleanTok)}</text>`
        );
      }
    });
  }

  // Row 3: f(x) variation row
  if (varH > 0) {
    const topY = headerH + signH + 24;
    const botY = headerH + signH + varH - 18;
    const midY = (topY + botY) / 2;
    elements.push(
      `<text x="${leftColWidth / 2}" y="${midY + 5}" text-anchor="middle" font-family="serif" font-style="italic" font-size="15" font-weight="bold" fill="#0f172a">${escapeXml(rowHeaders[2] || rowHeaders[1] || 'f(x)')}</text>`
    );

    const points: Array<{ x: number; y: number; label: string }> = [];
    varTokens.forEach((tok, idx) => {
      const cx = leftColWidth + idx * colWidth + colWidth / 2;
      const isHigh = tok.startsWith('+');
      const isLow = tok.startsWith('-');
      const slashIdx = tok.indexOf('/');
      const rawVal = slashIdx !== -1 ? tok.slice(slashIdx + 1) : tok.replace(/^[+-]+/, '');
      const lbl = formatLatexLabelForSvg(rawVal);
      const py = isHigh ? topY : isLow ? botY : midY;
      points.push({ x: cx, y: py, label: lbl });
      elements.push(
        `<text x="${cx}" y="${py + 5}" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="bold" fill="#1e293b">${escapeXml(lbl)}</text>`
      );
    });

    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const padStart = 24;
      const padEnd = 26;
      if (len > padStart + padEnd) {
        const x1 = p1.x + (dx / len) * padStart;
        const y1 = p1.y + (dy / len) * padStart;
        const x2 = p2.x - (dx / len) * padEnd;
        const y2 = p2.y - (dy / len) * padEnd;
        elements.push(
          `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#2563eb" stroke-width="1.8" marker-end="url(#${arrowId})"/>`
        );
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;height:auto;display:block;margin:0 auto;">
    <defs>
      <marker id="${arrowId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#2563eb"/>
      </marker>
    </defs>
    ${elements.join('\n    ')}
  </svg>`;

  return {
    success: true,
    svgContent: sanitizeSvgContent(svg),
    sourceType: 'tikz',
    status: 'rendered',
    rawSource: source,
  };
}

/**
 * Renders PGFPlots \begin{axis}...\end{axis} into SVG.
 */
function renderPgfPlotsAxisToSvg(source: string): TikzRenderResult {
  const axisMatch = source.match(/\\begin\{(?:axis|semilogxaxis|semilogyaxis|loglogaxis)\}(?:\s*\[([\s\S]*?)\])?([\s\S]*?)\\end\{(?:axis|semilogxaxis|semilogyaxis|loglogaxis)\}/);
  if (!axisMatch) {
    return {
      success: false,
      sourceType: 'pgfplots',
      status: 'unsupported_tikz',
      warning: 'Không tìm thấy môi trường \\begin{axis}...\\end{axis} hợp lệ.',
      rawSource: source,
    };
  }

  const optsStr = axisMatch[1] || '';
  const body = axisMatch[2] || '';
  const idSuffix = computeSvgIdSuffix(source);
  const clipId = `pgf-plot-clip-${idSuffix}`;
  const axisArrowId = `axis-arrow-${idSuffix}`;

  const getNumOpt = (name: string, fallback: number): number => {
    const m = optsStr.match(new RegExp(`\\b${name}\\s*=\\s*([+-]?\\d+(?:\\.\\d+)?)`, 'i'));
    return m ? parseFloat(m[1]) : fallback;
  };
  const getStrOpt = (name: string, fallback: string): string => {
    const braceM = optsStr.match(new RegExp(`\\b${name}\\s*=\\s*\\{([^{}]*)\\}`, 'i'));
    if (braceM) return formatLatexLabelForSvg(braceM[1]);
    const plainM = optsStr.match(new RegExp(`\\b${name}\\s*=\\s*([^,\\]\\n]+)`, 'i'));
    return plainM ? formatLatexLabelForSvg(plainM[1]) : fallback;
  };

  let xmin = getNumOpt('xmin', -4);
  let xmax = getNumOpt('xmax', 4);
  let ymin = getNumOpt('ymin', -4);
  let ymax = getNumOpt('ymax', 4);
  const defaultDomainMin = getNumOpt('domain', xmin);
  const domainMatch = optsStr.match(/\bdomain\s*=\s*([+-]?\d+(?:\.\d+)?)\s*:\s*([+-]?\d+(?:\.\d+)?)/i);
  const globalDomain: [number, number] = domainMatch
    ? [parseFloat(domainMatch[1]), parseFloat(domainMatch[2])]
    : [defaultDomainMin, xmax];

  if (!optsStr.includes('xmin') && domainMatch) xmin = Math.min(xmin, globalDomain[0]);
  if (!optsStr.includes('xmax') && domainMatch) xmax = Math.max(xmax, globalDomain[1]);
  if (xmax <= xmin) xmax = xmin + 4;
  if (ymax <= ymin) ymax = ymin + 4;

  const xlabel = getStrOpt('xlabel', 'x');
  const ylabel = getStrOpt('ylabel', 'y');
  const title = getStrOpt('title', '');
  const showGrid = /\bgrid\s*=\s*(?:major|both|minor)|\bgrid\b/i.test(optsStr);

  const width = 440;
  const height = 340;
  const padL = 42;
  const padR = 32;
  const padT = title ? 36 : 24;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toSvgX = (x: number) => padL + ((x - xmin) / (xmax - xmin)) * plotW;
  const toSvgY = (y: number) => padT + plotH - ((y - ymin) / (ymax - ymin)) * plotH;

  const svgElements: string[] = [];
  svgElements.push(
    `<rect x="0" y="0" width="${width}" height="${height}" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/>`
  );

  if (title) {
    svgElements.push(
      `<text x="${width / 2}" y="22" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="bold" fill="#0f172a">${escapeXml(title)}</text>`
    );
  }

  // Grid & integer ticks
  const xStep = Math.max(1, Math.round((xmax - xmin) / 8));
  const yStep = Math.max(1, Math.round((ymax - ymin) / 8));

  if (showGrid) {
    for (let gx = Math.ceil(xmin); gx <= Math.floor(xmax); gx += xStep) {
      const sx = toSvgX(gx);
      svgElements.push(
        `<line x1="${sx.toFixed(1)}" y1="${padT}" x2="${sx.toFixed(1)}" y2="${padT + plotH}" stroke="#f1f5f9" stroke-width="1"/>`
      );
    }
    for (let gy = Math.ceil(ymin); gy <= Math.floor(ymax); gy += yStep) {
      const sy = toSvgY(gy);
      svgElements.push(
        `<line x1="${padL}" y1="${sy.toFixed(1)}" x2="${padL + plotW}" y2="${sy.toFixed(1)}" stroke="#f1f5f9" stroke-width="1"/>`
      );
    }
  }

  // Axes (middle if 0 is within range, otherwise box/left)
  const originX = xmin <= 0 && xmax >= 0 ? toSvgX(0) : padL;
  const originY = ymin <= 0 && ymax >= 0 ? toSvgY(0) : padT + plotH;

  // X-axis & Y-axis with arrows
  svgElements.push(
    `<line x1="${padL}" y1="${originY.toFixed(1)}" x2="${padL + plotW + 8}" y2="${originY.toFixed(1)}" stroke="#334155" stroke-width="1.5" marker-end="url(#${axisArrowId})"/>`,
    `<line x1="${originX.toFixed(1)}" y1="${padT + plotH}" x2="${originX.toFixed(1)}" y2="${padT - 8}" stroke="#334155" stroke-width="1.5" marker-end="url(#${axisArrowId})"/>`
  );

  // Axis labels
  svgElements.push(
    `<text x="${padL + plotW + 14}" y="${originY + 4}" font-family="serif" font-style="italic" font-size="14" font-weight="bold" fill="#0f172a">${escapeXml(xlabel)}</text>`,
    `<text x="${originX + 8}" y="${padT - 6}" font-family="serif" font-style="italic" font-size="14" font-weight="bold" fill="#0f172a">${escapeXml(ylabel)}</text>`
  );
  if (xmin <= 0 && xmax >= 0 && ymin <= 0 && ymax >= 0) {
    svgElements.push(
      `<text x="${originX - 10}" y="${originY + 14}" font-family="serif" font-style="italic" font-size="12" fill="#475569">O</text>`
    );
  }

  // Ticks
  for (let gx = Math.ceil(xmin); gx <= Math.floor(xmax); gx += xStep) {
    if (gx === 0) continue;
    const sx = toSvgX(gx);
    svgElements.push(
      `<line x1="${sx.toFixed(1)}" y1="${(originY - 3).toFixed(1)}" x2="${sx.toFixed(1)}" y2="${(originY + 3).toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`,
      `<text x="${sx.toFixed(1)}" y="${(originY + 15).toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#475569">${gx}</text>`
    );
  }
  for (let gy = Math.ceil(ymin); gy <= Math.floor(ymax); gy += yStep) {
    if (gy === 0) continue;
    const sy = toSvgY(gy);
    svgElements.push(
      `<line x1="${(originX - 3).toFixed(1)}" y1="${sy.toFixed(1)}" x2="${(originX + 3).toFixed(1)}" y2="${sy.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`,
      `<text x="${(originX - 7).toFixed(1)}" y="${(sy + 3.5).toFixed(1)}" text-anchor="end" font-family="sans-serif" font-size="10" fill="#475569">${gy}</text>`
    );
  }

  // Clip region for curves
  const clipPlotElements: string[] = [];
  const plotPalette = ['#2563eb', '#e11d48', '#059669', '#7c3aed', '#ea580c'];
  let plotCount = 0;

  // Parse \addplot commands
  const addPlotRegex = /\\addplot\+?\s*(?:\[([\s\S]*?)\])?\s*([\s\S]*?);/g;
  let match: RegExpExecArray | null;
  while ((match = addPlotRegex.exec(body)) !== null) {
    const pOpts = match[1] || '';
    const pSpec = (match[2] || '').trim();
    const colorName = Object.keys(COLOR_MAP).find((c) =>
      new RegExp(`\\b${c}\\b`, 'i').test(pOpts)
    );
    const strokeColor = colorName
      ? COLOR_MAP[colorName]
      : plotPalette[plotCount % plotPalette.length];
    const isDashed = /\bdashed\b|\bdotted\b/i.test(pOpts);
    const dashAttr = isDashed ? ` stroke-dasharray="5,4"` : '';
    const strokeW = /\bvery\s+thick\b/i.test(pOpts)
      ? 2.6
      : /\bthick\b/i.test(pOpts)
      ? 2.1
      : 1.8;

    // 1. Check if coordinates list: coordinates {(x1,y1) (x2,y2) ...}
    if (/^coordinates\b/i.test(pSpec)) {
      const coordPairs = [...pSpec.matchAll(/\(\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\)/g)];
      if (coordPairs.length > 0) {
        const pts = coordPairs.map((cp) => {
          const px = toSvgX(parseFloat(cp[1]));
          const py = toSvgY(parseFloat(cp[2]));
          return { px, py };
        });
        if (pts.length >= 2 && !/\bonly\s+marks\b/i.test(pOpts)) {
          const d = pts
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.px.toFixed(1)} ${p.py.toFixed(1)}`)
            .join(' ');
          clipPlotElements.push(
            `<path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${strokeW}"${dashAttr}/>`
          );
        }
        if (!/\bmark\s*=\s*none\b/i.test(pOpts)) {
          pts.forEach((p) => {
            clipPlotElements.push(
              `<circle cx="${p.px.toFixed(1)}" cy="${p.py.toFixed(1)}" r="3.2" fill="${strokeColor}"/>`
            );
          });
        }
        plotCount++;
      }
      continue;
    }

    // 2. Algebraic expression: {x^3 - 3*x + 1} or gnuplot/raw expression
    const exprStr = pSpec
      .replace(/\\closedcycle/g, '')
      .replace(/^\{|\}$/g, '')
      .trim();
    const domM = pOpts.match(/\bdomain\s*=\s*([+-]?\d+(?:\.\d+)?)\s*:\s*([+-]?\d+(?:\.\d+)?)/i);
    const dMin = domM ? parseFloat(domM[1]) : globalDomain[0];
    const dMax = domM ? parseFloat(domM[2]) : globalDomain[1];
    const samples = 200;

    const segments: Array<Array<{ x: number; y: number }>> = [];
    let currentSeg: Array<{ x: number; y: number }> = [];
    let prevY: number | null = null;
    const ySpan = ymax - ymin;

    for (let i = 0; i <= samples; i++) {
      const xv = dMin + ((dMax - dMin) * i) / samples;
      const yv = evaluateMathExpression(exprStr, xv);
      if (Number.isNaN(yv) || !Number.isFinite(yv) || Math.abs(yv) > ySpan * 25) {
        if (currentSeg.length > 1) segments.push(currentSeg);
        currentSeg = [];
        prevY = null;
        continue;
      }
      // Split across vertical asymptotes
      if (prevY !== null && Math.abs(yv - prevY) > ySpan * 1.4) {
        if (currentSeg.length > 1) segments.push(currentSeg);
        currentSeg = [];
      }
      currentSeg.push({ x: toSvgX(xv), y: toSvgY(yv) });
      prevY = yv;
    }
    if (currentSeg.length > 1) segments.push(currentSeg);

    segments.forEach((seg) => {
      const d = seg
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ');
      clipPlotElements.push(
        `<path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}/>`
      );
    });
    if (segments.length > 0) plotCount++;
  }

  const pushAxisLabel = (nx: number, ny: number, nOpts: string, rawLabel: string) => {
    const lbl = formatLatexLabelForSvg(rawLabel);
    if (!lbl) return;
    let dx = 0;
    let dy = -6;
    let anchor: 'middle' | 'start' | 'end' = 'middle';
    if (/\bbelow\b/i.test(nOpts)) dy = 14;
    if (/\bleft\b/i.test(nOpts)) {
      dx = -8;
      anchor = 'end';
    }
    if (/\bright\b/i.test(nOpts)) {
      dx = 8;
      anchor = 'start';
    }
    svgElements.push(
      `<text x="${(nx + dx).toFixed(1)}" y="${(ny + dy).toFixed(1)}" text-anchor="${anchor}" font-family="sans-serif" font-size="12" font-weight="600" fill="#0f172a">${escapeXml(lbl)}</text>`
    );
  };

  const cleanBody = stripTikzComments(body);

  // Also parse any \node at (axis cs:x,y) {label}; inside axis (with brace-balanced labels)
  const nodeHeadRegex =
    /\\node(?:\s*\[([^\]]*)\])?\s*at\s*\(\s*(?:axis\s*cs\s*:\s*)?([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\)\s*\{/g;
  let nMatch: RegExpExecArray | null;
  while ((nMatch = nodeHeadRegex.exec(cleanBody)) !== null) {
    const bracePos = nMatch.index + nMatch[0].length - 1;
    const grp = extractBalancedBraceGroup(cleanBody, bracePos);
    if (!grp) continue;
    const nOpts = nMatch[1] || '';
    const nx = toSvgX(parseFloat(nMatch[2]));
    const ny = toSvgY(parseFloat(nMatch[3]));
    pushAxisLabel(nx, ny, nOpts, grp.content);
  }

  // Also parse \fill[opts] (axis cs:x,y) circle (r) [node[pos]{label}]; inside axis
  const fillDotRegex =
    /\\fill(?:\s*\[([^\]]*)\])?\s*\(\s*(?:axis\s*cs\s*:\s*)?([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\)\s*circle\s*(?:\(\s*([0-9.]+)\s*(?:pt|cm|mm)?\s*\)|\[\s*radius\s*=\s*([0-9.]+)\s*(?:pt|cm|mm)?\s*\])/gi;
  let fMatch: RegExpExecArray | null;
  while ((fMatch = fillDotRegex.exec(cleanBody)) !== null) {
    const fOpts = fMatch[1] || '';
    const nx = toSvgX(parseFloat(fMatch[2]));
    const ny = toSvgY(parseFloat(fMatch[3]));
    const rawR = parseFloat(fMatch[4] || fMatch[5] || '2.5');
    const colorName = Object.keys(COLOR_MAP).find((c) => new RegExp(`\\b${c}\\b`, 'i').test(fOpts));
    const dotColor = colorName ? COLOR_MAP[colorName] : '#0f172a';
    svgElements.push(
      `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="${Math.max(2.5, Math.min(6, rawR)).toFixed(1)}" fill="${dotColor}"/>`
    );

    const afterCircle = cleanBody.slice(fMatch.index + fMatch[0].length);
    const trailingNodeHead = afterCircle.match(/^\s*node(?:\s*\[([^\]]*)\])?\s*\{/);
    if (trailingNodeHead) {
      const grp = extractBalancedBraceGroup(afterCircle, trailingNodeHead[0].length - 1);
      if (grp) {
        pushAxisLabel(nx, ny, trailingNodeHead[1] || '', grp.content);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;height:auto;display:block;margin:0 auto;">
    <defs>
      <clipPath id="${clipId}">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}"/>
      </clipPath>
      <marker id="${axisArrowId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#334155"/>
      </marker>
    </defs>
    ${svgElements.join('\n    ')}
    <g clip-path="url(#${clipId})">
      ${clipPlotElements.join('\n      ')}
    </g>
  </svg>`;

  return {
    success: plotCount > 0 || svgElements.length > 4,
    svgContent: sanitizeSvgContent(svg),
    sourceType: 'pgfplots',
    status: 'rendered',
    rawSource: source,
  };
}

interface Point2D {
  x: number;
  y: number;
}

/**
 * Main Sandboxed TikZ & PGFPlots to SVG Compiler.
 */
export function renderTikzOrPgfplotsToSvg(rawLatex: string): TikzRenderResult {
  const source = (rawLatex || '').trim();
  const isPgfPlots = /\\begin\{(?:axis|semilogxaxis|semilogyaxis|loglogaxis)\}/i.test(source);

  // 1. Security Check: Reject unsafe shell/file primitives
  for (const unsafeRegex of UNSAFE_LATEX_PRIMITIVES) {
    if (unsafeRegex.test(source)) {
      return {
        success: false,
        sourceType: isPgfPlots ? 'pgfplots' : 'tikz',
        status: 'unsupported_tikz',
        warning:
          'Đã chặn lệnh hệ thống không an toàn trong mã TikZ (shell escape / file I/O bị vô hiệu hóa để bảo mật).',
        rawSource: source,
      };
    }
  }

  // 2. Resource Limit Check
  if (source.length > 100000) {
    return {
      success: false,
      sourceType: isPgfPlots ? 'pgfplots' : 'tikz',
      status: 'unsupported_tikz',
      warning: 'Mã nguồn hình vẽ vượt quá giới hạn dung lượng an toàn (100KB).',
      rawSource: source,
    };
  }

  // 3. Check for Variation Table (\tkzTabInit)
  if (/\\tkzTabInit\b/.test(source)) {
    return renderTkzTabToSvg(source);
  }

  // 4. Check for PGFPlots (\begin{axis}...\end{axis})
  if (isPgfPlots) {
    return renderPgfPlotsAxisToSvg(source);
  }

  // 5. Parse standard \begin{tikzpicture}...\end{tikzpicture}
  const tikzMatch = source.match(
    /\\begin\{tikzpicture\}(?:\s*\[([\s\S]*?)\])?([\s\S]*?)\\end\{tikzpicture\}/i
  );
  const body = tikzMatch ? tikzMatch[2] : source;

  const coords: Record<string, Point2D> = {};
  const autoLabels: Array<{ pt: Point2D; text: string; pos?: string }> = [];
  const shapes: Array<{
    type: 'polyline' | 'polygon' | 'circle' | 'ellipse' | 'arc' | 'grid' | 'curve';
    points?: Point2D[];
    center?: Point2D;
    rx?: number;
    ry?: number;
    startAngle?: number;
    endAngle?: number;
    stroke: string;
    strokeWidth: number;
    dashArray?: string;
    fill: string;
    fillOpacity: number;
    arrowStart?: boolean;
    arrowEnd?: boolean;
  }> = [];
  const nodes: Array<{
    pt: Point2D;
    text: string;
    pos?: string;
    color?: string;
    drawBox?: boolean;
    circleBox?: boolean;
    fillBox?: string;
  }> = [];
  const pointDots: Array<{ pt: Point2D; color: string; r: number }> = [];

  const allPointsForBounds: Point2D[] = [];
  const registerPoint = (p: Point2D) => {
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
      allPointsForBounds.push(p);
    }
  };

  const resolveCoordExpr = (rawCoord: string): Point2D | null => {
    const clean = rawCoord.trim().replace(/^\(|\)$/g, '').trim();
    if (!clean) return null;
    if (coords[clean]) return { ...coords[clean] };

    // Polar coordinate (angle:radius)
    const polarM = clean.match(/^([+-]?\d+(?:\.\d+)?)\s*:\s*([+-]?\d+(?:\.\d+)?)$/);
    if (polarM) {
      const deg = parseFloat(polarM[1]);
      const rad = (deg * Math.PI) / 180;
      const r = parseFloat(polarM[2]);
      const pt = { x: r * Math.cos(rad), y: r * Math.sin(rad) };
      registerPoint(pt);
      return pt;
    }

    // Cartesian coordinate (x,y) or (x,y,z) -> project 3D (x,y,z) as isometric 2D (x - 0.35*z, y - 0.35*z)
    const parts = clean.split(',').map((s) => s.trim());
    if (parts.length === 2) {
      const x = evalCoordValue(parts[0]);
      const y = evalCoordValue(parts[1]);
      const pt = { x, y };
      registerPoint(pt);
      return pt;
    }
    if (parts.length === 3) {
      const x = evalCoordValue(parts[0]);
      const y = evalCoordValue(parts[1]);
      const z = evalCoordValue(parts[2]);
      const pt = { x: x - 0.38 * y, y: z - 0.32 * y };
      registerPoint(pt);
      return pt;
    }
    return null;
  };

  // Pre-pass A: \tkzDefPoint(x,y){A} and \tkzDefPoints{x1/y1/A, x2/y2/B}
  const tkzDefPointRegex = /\\tkzDefPoint(?:\[[^\]]*\])?\s*\(\s*([^)]+)\s*\)\s*\{\s*([a-zA-Z0-9_']+)\s*\}/g;
  let m: RegExpExecArray | null;
  while ((m = tkzDefPointRegex.exec(body)) !== null) {
    const pt = resolveCoordExpr(m[1]);
    if (pt) coords[m[2].trim()] = pt;
  }

  const tkzDefPointsRegex = /\\tkzDefPoints\s*\{\s*([^{}]+)\s*\}/g;
  while ((m = tkzDefPointsRegex.exec(body)) !== null) {
    const items = m[1].split(',');
    for (const item of items) {
      const segs = item.trim().split('/');
      if (segs.length >= 3) {
        const x = evalCoordValue(segs[0]);
        const y = evalCoordValue(segs[1]);
        const name = segs[2].trim();
        const pt = { x, y };
        coords[name] = pt;
        registerPoint(pt);
      }
    }
  }

  // Pre-pass B: \coordinate[options] (Name) at (x,y);
  const coordRegex = /\\coordinate\s*(?:\[([^\]]*)\])?\s*\(\s*([a-zA-Z0-9_']+)\s*\)\s*at\s*\(\s*([^)]+)\s*\)/g;
  while ((m = coordRegex.exec(body)) !== null) {
    const cOpts = m[1] || '';
    const name = m[2].trim();
    const pt = resolveCoordExpr(m[3]);
    if (pt) {
      coords[name] = pt;
      const lblMatch = cOpts.match(/label\s*=\s*(?:\{([^{}]*)\}|([^,\]]+))/i);
      if (lblMatch) {
        const rawLbl = (lblMatch[1] || lblMatch[2] || '').trim();
        const colonParts = rawLbl.split(':');
        const pos = colonParts.length > 1 ? colonParts[0].trim() : 'above';
        const txt = formatLatexLabelForSvg(
          colonParts.length > 1 ? colonParts.slice(1).join(':') : rawLbl
        );
        if (txt) autoLabels.push({ pt, text: txt, pos });
      }
    }
  }

  // Pre-pass C: Inline coordinate definitions like (0,0) coordinate (A)
  const inlineCoordRegex = /\(\s*([^()]+)\s*\)\s*coordinate(?:\s*\[([^\]]*)\])?\s*\(\s*([a-zA-Z0-9_']+)\s*\)/g;
  while ((m = inlineCoordRegex.exec(body)) !== null) {
    const pt = resolveCoordExpr(m[1]);
    if (pt) {
      coords[m[3].trim()] = pt;
    }
  }

  // Pre-pass D: \tkzInterLL, \tkzDefMidPoint(A,B) \tkzGetPoint{M}
  const midPointRegex = /\\tkzDefMidPoint\s*\(\s*([a-zA-Z0-9_']+)\s*,\s*([a-zA-Z0-9_']+)\s*\)\s*\\tkzGetPoint\s*\{\s*([a-zA-Z0-9_']+)\s*\}/g;
  while ((m = midPointRegex.exec(body)) !== null) {
    const p1 = coords[m[1].trim()];
    const p2 = coords[m[2].trim()];
    if (p1 && p2) {
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      coords[m[3].trim()] = mid;
      registerPoint(mid);
    }
  }

  // Split statements by top-level semicolon (preserving semicolons inside {labels} such as {$A(0;2)$} and \;)
  const statements = splitTopLevel(stripTikzComments(body), ';')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements.slice(0, 600)) {
    // 1. Handle \node
    if (/^\\node\b/.test(stmt)) {
      const nodeM = stmt.match(
        /^\\node\s*(?:\[([^\]]*)\])?\s*(?:\(\s*([a-zA-Z0-9_']+)\s*\))?\s*at\s*\(\s*([^)]+)\s*\)\s*(?:\[([^\]]*)\])?\s*\{([\s\S]*)\}$/
      );
      if (nodeM) {
        const opts = `${nodeM[1] || ''},${nodeM[4] || ''}`;
        const name = nodeM[2]?.trim();
        const pt = resolveCoordExpr(nodeM[3]);
        const rawText = nodeM[5] || '';
        if (pt) {
          if (name) coords[name] = pt;
          if (/\bfill\b/i.test(opts) && /\bcircle\b/i.test(opts) && !rawText.trim()) {
            pointDots.push({ pt, color: '#0f172a', r: 3 });
          }
          const txt = formatLatexLabelForSvg(rawText);
          if (txt) {
            nodes.push({
              pt,
              text: txt,
              pos: opts,
              drawBox: /\bdraw\b/i.test(opts),
              circleBox: /\bcircle\b/i.test(opts),
            });
          }
        }
      }
      continue;
    }

    // 2. Handle \draw, \fill, \filldraw, \shadedraw
    const drawM = stmt.match(/^\\(draw|fill|filldraw|shadedraw)\s*(?:\[([^\]]*)\])?\s*([\s\S]*)$/);
    if (drawM) {
      const cmdType = drawM[1].toLowerCase();
      const opts = drawM[2] || '';
      const pathStr = drawM[3] || '';

      // Parse style options
      let stroke = cmdType === 'fill' ? 'none' : '#0f172a';
      let fill = cmdType === 'fill' || cmdType === 'filldraw' ? '#cbd5e1' : 'none';
      let fillOpacity = cmdType === 'fill' ? 0.35 : 0.25;
      let strokeWidth = 1.6;
      let dashArray: string | undefined;

      if (/\bultra\s+thick\b/i.test(opts)) strokeWidth = 2.8;
      else if (/\bvery\s+thick\b/i.test(opts)) strokeWidth = 2.3;
      else if (/\bthick\b/i.test(opts)) strokeWidth = 1.9;
      else if (/\bthin\b|\bvery\s+thin\b/i.test(opts)) strokeWidth = 1.1;

      if (/\bdashed\b|\bdensely\s+dashed\b/i.test(opts)) dashArray = '6,4';
      else if (/\bdotted\b/i.test(opts)) dashArray = '2,3';

      const arrowStart = /<-|<->/.test(opts);
      const arrowEnd = /->|<->|-stealth|-latex/.test(opts);

      // Explicit color=... or fill=...
      const fillOptM = opts.match(/\bfill\s*=\s*([a-zA-Z0-9!]+)/i);
      if (fillOptM) {
        const res = resolveTikzColor(fillOptM[1]);
        fill = res.color;
        fillOpacity = res.opacity;
      }
      const drawOptM = opts.match(/\b(?:draw|color)\s*=\s*([a-zA-Z0-9!]+)/i);
      if (drawOptM) {
        stroke = resolveTikzColor(drawOptM[1]).color;
      } else {
        // Standalone color token in options
        const tokens = opts.split(',').map((t) => t.trim().toLowerCase());
        for (const tok of tokens) {
          const base = tok.split('!')[0];
          if (COLOR_MAP[base]) {
            const res = resolveTikzColor(tok);
            if (cmdType === 'fill') {
              fill = res.color;
              fillOpacity = res.opacity;
            } else {
              stroke = res.color;
            }
          }
        }
      }

      const opacityM = opts.match(/\bfill\s+opacity\s*=\s*([0-9.]+)/i);
      if (opacityM) fillOpacity = parseFloat(opacityM[1]);

      // Check for function plot inside \draw: plot (\x, {expr})
      const plotM = pathStr.match(/plot\s*(?:\[([^\]]*)\])?\s*\(\s*\\x\s*,\s*\{([\s\S]*?)\}\s*\)/i);
      if (plotM) {
        const plotOpts = `${opts},${plotM[1] || ''}`;
        const domM = plotOpts.match(/\bdomain\s*=\s*([+-]?\d+(?:\.\d+)?)\s*:\s*([+-]?\d+(?:\.\d+)?)/i);
        const dMin = domM ? parseFloat(domM[1]) : -3;
        const dMax = domM ? parseFloat(domM[2]) : 3;
        const expr = plotM[2];
        const samples = 140;
        const curvePts: Point2D[] = [];
        for (let i = 0; i <= samples; i++) {
          const xv = dMin + ((dMax - dMin) * i) / samples;
          const yv = evaluateMathExpression(expr, xv);
          if (Number.isFinite(yv) && Math.abs(yv) <= 30) {
            const p = { x: xv, y: yv };
            curvePts.push(p);
            registerPoint(p);
          } else if (curvePts.length > 1) {
            shapes.push({
              type: 'polyline',
              points: curvePts.splice(0, curvePts.length),
              stroke: stroke === '#0f172a' ? '#2563eb' : stroke,
              strokeWidth,
              dashArray,
              fill: 'none',
              fillOpacity: 0,
            });
          } else {
            curvePts.length = 0;
          }
        }
        if (curvePts.length > 1) {
          shapes.push({
            type: 'polyline',
            points: curvePts,
            stroke: stroke === '#0f172a' ? '#2563eb' : stroke,
            strokeWidth,
            dashArray,
            fill: 'none',
            fillOpacity: 0,
          });
        }
        continue;
      }

      // Check for grid: (x1,y1) grid (x2,y2)
      const gridM = pathStr.match(/\(\s*([^()]+)\s*\)\s*grid(?:\s*\[[^\]]*\])?\s*\(\s*([^()]+)\s*\)/i);
      if (gridM) {
        const p1 = resolveCoordExpr(gridM[1]);
        const p2 = resolveCoordExpr(gridM[2]);
        if (p1 && p2) {
          shapes.push({
            type: 'grid',
            points: [p1, p2],
            stroke: '#e2e8f0',
            strokeWidth: 0.9,
            fill: 'none',
            fillOpacity: 0,
          });
        }
        continue;
      }

      // Check for circle: (center) circle (r) or circle[radius=r], with optional trailing node[pos]{label}
      const circleM = pathStr.match(
        /\(\s*([^()]+)\s*\)\s*circle\s*(?:\(\s*([0-9.]+)\s*(pt|cm|mm)?\s*\)|\[\s*radius\s*=\s*([0-9.]+)\s*(pt|cm|mm)?\s*\])/i
      );
      if (circleM) {
        const center = resolveCoordExpr(circleM[1]);
        const rawR = parseFloat(circleM[2] || circleM[4] || '1');
        const unit = (circleM[3] || circleM[5] || '').toLowerCase();
        if (center) {
          if (unit === 'pt' || (cmdType === 'fill' && rawR <= 4 && unit !== 'cm')) {
            pointDots.push({ pt: center, color: fill !== 'none' ? fill : stroke, r: Math.max(2.5, rawR) });
          } else {
            const r = unit === 'mm' ? rawR / 10 : rawR;
            registerPoint({ x: center.x - r, y: center.y - r });
            registerPoint({ x: center.x + r, y: center.y + r });
            shapes.push({
              type: 'circle',
              center,
              rx: r,
              ry: r,
              stroke,
              strokeWidth,
              dashArray,
              fill,
              fillOpacity,
            });
          }
          // Preserve trailing label node e.g. \fill (A) circle (2pt) node[below left]{$A$};
          const afterCircle = pathStr.slice((circleM.index ?? 0) + circleM[0].length);
          const trailingCircleNode = afterCircle.match(/^\s*node(?:\s*\[([^\]]*)\])?\s*\{/);
          if (trailingCircleNode) {
            const grp = extractBalancedBraceGroup(afterCircle, trailingCircleNode[0].length - 1);
            if (grp) {
              const nTxt = formatLatexLabelForSvg(grp.content);
              if (nTxt) {
                nodes.push({ pt: center, text: nTxt, pos: trailingCircleNode[1] || 'above' });
              }
            }
          }
        }
        continue;
      }

      // Check for ellipse: (center) ellipse (rx and ry)
      const ellipseM = pathStr.match(
        /\(\s*([^()]+)\s*\)\s*ellipse\s*\(\s*([0-9.]+)\s*(?:cm)?\s+and\s+([0-9.]+)\s*(?:cm)?\s*\)/i
      );
      if (ellipseM) {
        const center = resolveCoordExpr(ellipseM[1]);
        const rx = parseFloat(ellipseM[2]);
        const ry = parseFloat(ellipseM[3]);
        if (center && rx > 0 && ry > 0) {
          registerPoint({ x: center.x - rx, y: center.y - ry });
          registerPoint({ x: center.x + rx, y: center.y + ry });
          shapes.push({
            type: 'ellipse',
            center,
            rx,
            ry,
            stroke,
            strokeWidth,
            dashArray,
            fill,
            fillOpacity,
          });
        }
        continue;
      }

      // Check for rectangle: (x1,y1) rectangle (x2,y2)
      const rectM = pathStr.match(/\(\s*([^()]+)\s*\)\s*rectangle\s*\(\s*([^()]+)\s*\)/i);
      if (rectM) {
        const p1 = resolveCoordExpr(rectM[1]);
        const p2 = resolveCoordExpr(rectM[2]);
        if (p1 && p2) {
          shapes.push({
            type: 'polygon',
            points: [
              { x: p1.x, y: p1.y },
              { x: p2.x, y: p1.y },
              { x: p2.x, y: p2.y },
              { x: p1.x, y: p2.y },
            ],
            stroke,
            strokeWidth,
            dashArray,
            fill,
            fillOpacity,
          });
        }
        continue;
      }

      // Check for arc: (x,y) arc (start:end:r)
      const arcM = pathStr.match(
        /\(\s*([^()]+)\s*\)\s*arc\s*\(\s*([+-]?\d+(?:\.\d+)?)\s*:\s*([+-]?\d+(?:\.\d+)?)\s*:\s*([0-9.]+)\s*(?:cm)?\s*\)/i
      );
      if (arcM) {
        const startPt = resolveCoordExpr(arcM[1]);
        const a1 = (parseFloat(arcM[2]) * Math.PI) / 180;
        const a2 = (parseFloat(arcM[3]) * Math.PI) / 180;
        const r = parseFloat(arcM[4]);
        if (startPt && r > 0) {
          const cx = startPt.x - r * Math.cos(a1);
          const cy = startPt.y - r * Math.sin(a1);
          const arcPts: Point2D[] = [];
          const steps = 32;
          for (let i = 0; i <= steps; i++) {
            const ang = a1 + ((a2 - a1) * i) / steps;
            const p = { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
            arcPts.push(p);
            registerPoint(p);
          }
          shapes.push({
            type: 'polyline',
            points: arcPts,
            stroke,
            strokeWidth,
            dashArray,
            fill,
            fillOpacity,
            arrowStart,
            arrowEnd,
          });
        }
        continue;
      }

      // Extract inline edge nodes like -- node[above]{$5$} (B)
      // Walk through coordinates in order
      const coordTokens = [...pathStr.matchAll(/\(\s*([^()]+)\s*\)/g)];
      const polyPts: Point2D[] = [];
      for (const ct of coordTokens) {
        const pt = resolveCoordExpr(ct[1]);
        if (pt) polyPts.push(pt);
      }

      // Also check for inline `node[pos]{label}` along the path
      const inlineNodes = [
        ...pathStr.matchAll(
          /\(\s*([^()]+)\s*\)\s*--\s*node\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}\s*\(\s*([^()]+)\s*\)/g
        ),
      ];
      for (const inNode of inlineNodes) {
        const pa = resolveCoordExpr(inNode[1]);
        const pb = resolveCoordExpr(inNode[4]);
        const nOpts = inNode[2] || 'above';
        const nTxt = formatLatexLabelForSvg(inNode[3]);
        if (pa && pb && nTxt) {
          nodes.push({
            pt: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
            text: nTxt,
            pos: nOpts,
          });
        }
      }

      // Trailing node at the end of a draw path: \draw (0,0) -- (4,0) node[right]{$x$};
      const trailingNodeHead = pathStr.match(/\(\s*([^()]+)\s*\)\s*node\s*(?:\[([^\]]*)\])?\s*\{/);
      if (trailingNodeHead && trailingNodeHead.index !== undefined) {
        const braceStart = trailingNodeHead.index + trailingNodeHead[0].length - 1;
        const grp = extractBalancedBraceGroup(pathStr, braceStart);
        if (grp && pathStr.slice(grp.endIndex).trim() === '') {
          const lastPt = resolveCoordExpr(trailingNodeHead[1]);
          const nOpts = trailingNodeHead[2] || 'right';
          const nTxt = formatLatexLabelForSvg(grp.content);
          if (lastPt && nTxt) {
            nodes.push({ pt: lastPt, text: nTxt, pos: nOpts });
          }
        }
      }

      if (polyPts.length >= 2) {
        const isClosed = /\bcycle\b/i.test(pathStr);
        shapes.push({
          type: isClosed ? 'polygon' : 'polyline',
          points: polyPts,
          stroke,
          strokeWidth,
          dashArray,
          fill,
          fillOpacity,
          arrowStart,
          arrowEnd,
        });
      }
      continue;
    }

    // 3. Handle tkz-euclide drawing commands
    const tkzSegM = stmt.match(/^\\tkzDrawSegments(?:\s*\[([^\]]*)\])?\s*\(\s*([^)]+)\s*\)/);
    if (tkzSegM) {
      const sOpts = tkzSegM[1] || '';
      const dashArray = /\bdashed\b/i.test(sOpts) ? '6,4' : undefined;
      const pairs = tkzSegM[2].trim().split(/\s+/);
      for (const pair of pairs) {
        const [a, b] = pair.split(',').map((s) => s.trim());
        if (coords[a] && coords[b]) {
          shapes.push({
            type: 'polyline',
            points: [coords[a], coords[b]],
            stroke: '#0f172a',
            strokeWidth: 1.6,
            dashArray,
            fill: 'none',
            fillOpacity: 0,
          });
        }
      }
      continue;
    }

    const tkzPolyM = stmt.match(/^\\tkzDrawPolygon(?:\s*\[([^\]]*)\])?\s*\(\s*([^)]+)\s*\)/);
    if (tkzPolyM) {
      const names = tkzPolyM[2].split(',').map((s) => s.trim());
      const pts = names.map((n) => coords[n]).filter(Boolean);
      if (pts.length >= 3) {
        shapes.push({
          type: 'polygon',
          points: pts,
          stroke: '#0f172a',
          strokeWidth: 1.7,
          fill: 'none',
          fillOpacity: 0,
        });
      }
      continue;
    }

    const tkzPtsM = stmt.match(/^\\tkzDrawPoints(?:\s*\[[^\]]*\])?\s*\(\s*([^)]+)\s*\)/);
    if (tkzPtsM) {
      const names = tkzPtsM[1].split(',').map((s) => s.trim());
      for (const name of names) {
        if (coords[name]) {
          pointDots.push({ pt: coords[name], color: '#0f172a', r: 3 });
        }
      }
      continue;
    }

    const tkzLblPtsM = stmt.match(/^\\tkzLabelPoints(?:\s*\[([^\]]*)\])?\s*\(\s*([^)]+)\s*\)/);
    if (tkzLblPtsM) {
      const pos = tkzLblPtsM[1] || 'above';
      const names = tkzLblPtsM[2].split(',').map((s) => s.trim());
      for (const name of names) {
        if (coords[name]) {
          nodes.push({ pt: coords[name], text: name, pos });
        }
      }
      continue;
    }

    const tkzLblPtM = stmt.match(
      /^\\tkzLabelPoint(?:\s*\[([^\]]*)\])?\s*\(\s*([a-zA-Z0-9_']+)\s*\)\s*\{([^{}]*)\}/
    );
    if (tkzLblPtM) {
      const pos = tkzLblPtM[1] || 'above';
      const name = tkzLblPtM[2].trim();
      const txt = formatLatexLabelForSvg(tkzLblPtM[3]) || name;
      if (coords[name]) {
        nodes.push({ pt: coords[name], text: txt, pos });
      }
      continue;
    }

    const tkzLblSegM = stmt.match(
      /^\\tkzLabelSegment(?:\s*\[([^\]]*)\])?\s*\(\s*([a-zA-Z0-9_']+)\s*,\s*([a-zA-Z0-9_']+)\s*\)\s*\{([^{}]*)\}/
    );
    if (tkzLblSegM) {
      const pos = tkzLblSegM[1] || 'above';
      const p1 = coords[tkzLblSegM[2].trim()];
      const p2 = coords[tkzLblSegM[3].trim()];
      const txt = formatLatexLabelForSvg(tkzLblSegM[4]);
      if (p1 && p2 && txt) {
        nodes.push({
          pt: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
          text: txt,
          pos,
        });
      }
      continue;
    }

    const tkzRightAngM = stmt.match(
      /^\\tkzMarkRightAngle(?:\s*\[([^\]]*)\])?\s*\(\s*([a-zA-Z0-9_']+)\s*,\s*([a-zA-Z0-9_']+)\s*,\s*([a-zA-Z0-9_']+)\s*\)/
    );
    if (tkzRightAngM) {
      const pa = coords[tkzRightAngM[2].trim()];
      const pv = coords[tkzRightAngM[3].trim()];
      const pc = coords[tkzRightAngM[4].trim()];
      if (pa && pv && pc) {
        const u1x = pa.x - pv.x;
        const u1y = pa.y - pv.y;
        const l1 = Math.hypot(u1x, u1y) || 1;
        const u2x = pc.x - pv.x;
        const u2y = pc.y - pv.y;
        const l2 = Math.hypot(u2x, u2y) || 1;
        const sz = 0.28;
        const q1 = { x: pv.x + (u1x / l1) * sz, y: pv.y + (u1y / l1) * sz };
        const q3 = { x: pv.x + (u2x / l2) * sz, y: pv.y + (u2y / l2) * sz };
        const q2 = { x: q1.x + (u2x / l2) * sz, y: q1.y + (u2y / l2) * sz };
        shapes.push({
          type: 'polyline',
          points: [q1, q2, q3],
          stroke: '#475569',
          strokeWidth: 1.2,
          fill: 'none',
          fillOpacity: 0,
        });
      }
      continue;
    }
  }

  for (const al of autoLabels) {
    nodes.push({ pt: al.pt, text: al.text, pos: al.pos });
  }

  // If no drawable primitives were recognized, mark as unsupported_tikz and preserve rawSource
  if (shapes.length === 0 && nodes.length === 0 && pointDots.length === 0) {
    return {
      success: false,
      sourceType: 'tikz',
      status: 'unsupported_tikz',
      warning:
        'Hình vẽ TikZ sử dụng macro tùy chỉnh đặc thù chưa hỗ trợ dựng tự động. Đã giữ nguyên mã nguồn LaTeX để giáo viên kiểm tra hoặc tải ảnh thay thế.',
      rawSource: source,
    };
  }

  // Compute bounding box in TikZ logical units
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of allPointsForBounds) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) {
    minX = -2;
    maxX = 2;
    minY = -2;
    maxY = 2;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  // Target SVG canvas dimensions with uniform aspect-preserving scale
  const padPx = 42;
  const maxCanvasW = 420;
  const maxCanvasH = 320;
  const unitScale = Math.min((maxCanvasW - padPx * 2) / spanX, (maxCanvasH - padPx * 2) / spanY, 58);
  const svgW = Math.round(Math.max(240, spanX * unitScale + padPx * 2));
  const svgH = Math.round(Math.max(180, spanY * unitScale + padPx * 2));

  const tx = (x: number) => padPx + (x - minX) * unitScale;
  const ty = (y: number) => svgH - padPx - (y - minY) * unitScale;

  const tikzArrowId = `tikz-arrow-head-${computeSvgIdSuffix(source)}`;
  const svgBody: string[] = [];
  svgBody.push(
    `<rect x="0" y="0" width="${svgW}" height="${svgH}" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/>`
  );

  // Render shapes
  for (const sh of shapes) {
    const dashAttr = sh.dashArray ? ` stroke-dasharray="${sh.dashArray}"` : '';
    const markerStartAttr = sh.arrowStart ? ` marker-start="url(#${tikzArrowId})"` : '';
    const markerEndAttr = sh.arrowEnd ? ` marker-end="url(#${tikzArrowId})"` : '';
    const fillAttr =
      sh.fill !== 'none'
        ? ` fill="${sh.fill}" fill-opacity="${sh.fillOpacity}"`
        : ` fill="none"`;

    if (sh.type === 'grid' && sh.points && sh.points.length === 2) {
      const gx1 = Math.ceil(Math.min(sh.points[0].x, sh.points[1].x));
      const gx2 = Math.floor(Math.max(sh.points[0].x, sh.points[1].x));
      const gy1 = Math.ceil(Math.min(sh.points[0].y, sh.points[1].y));
      const gy2 = Math.floor(Math.max(sh.points[0].y, sh.points[1].y));
      const xStep = Math.max(1, Math.ceil((gx2 - gx1 + 1) / 80));
      const yStep = Math.max(1, Math.ceil((gy2 - gy1 + 1) / 80));
      for (let gx = gx1; gx <= gx2; gx += xStep) {
        svgBody.push(
          `<line x1="${tx(gx).toFixed(1)}" y1="${ty(gy1).toFixed(1)}" x2="${tx(gx).toFixed(1)}" y2="${ty(gy2).toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`
        );
      }
      for (let gy = gy1; gy <= gy2; gy += yStep) {
        svgBody.push(
          `<line x1="${tx(gx1).toFixed(1)}" y1="${ty(gy).toFixed(1)}" x2="${tx(gx2).toFixed(1)}" y2="${ty(gy).toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`
        );
      }
      continue;
    }

    if ((sh.type === 'circle' || sh.type === 'ellipse') && sh.center && sh.rx && sh.ry) {
      const cx = tx(sh.center.x);
      const cy = ty(sh.center.y);
      const rx = sh.rx * unitScale;
      const ry = sh.ry * unitScale;
      svgBody.push(
        `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" stroke="${sh.stroke}" stroke-width="${sh.strokeWidth}"${dashAttr}${fillAttr}/>`
      );
      continue;
    }

    if ((sh.type === 'polyline' || sh.type === 'polygon') && sh.points && sh.points.length >= 2) {
      const d =
        sh.points
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${tx(p.x).toFixed(1)} ${ty(p.y).toFixed(1)}`)
          .join(' ') + (sh.type === 'polygon' ? ' Z' : '');
      svgBody.push(
        `<path d="${d}" stroke="${sh.stroke}" stroke-width="${sh.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${dashAttr}${fillAttr}${markerStartAttr}${markerEndAttr}/>`
      );
    }
  }

  // Render point dots
  for (const dot of pointDots) {
    svgBody.push(
      `<circle cx="${tx(dot.pt.x).toFixed(1)}" cy="${ty(dot.pt.y).toFixed(1)}" r="${dot.r}" fill="${dot.color}"/>`
    );
  }

  // Render nodes & labels
  for (const nd of nodes) {
    const cx = tx(nd.pt.x);
    const cy = ty(nd.pt.y);
    const pos = (nd.pos || '').toLowerCase();
    let dx = 0;
    let dy = 4;
    let anchor: 'middle' | 'start' | 'end' = 'middle';

    if (pos.includes('above') && pos.includes('left')) {
      dx = -8;
      dy = -8;
      anchor = 'end';
    } else if (pos.includes('above') && pos.includes('right')) {
      dx = 8;
      dy = -8;
      anchor = 'start';
    } else if (pos.includes('below') && pos.includes('left')) {
      dx = -8;
      dy = 16;
      anchor = 'end';
    } else if (pos.includes('below') && pos.includes('right')) {
      dx = 8;
      dy = 16;
      anchor = 'start';
    } else if (pos.includes('above')) {
      dy = -9;
    } else if (pos.includes('below')) {
      dy = 16;
    } else if (pos.includes('left')) {
      dx = -9;
      anchor = 'end';
    } else if (pos.includes('right')) {
      dx = 9;
      anchor = 'start';
    }

    if (nd.drawBox || nd.circleBox) {
      svgBody.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" fill="#ffffff" stroke="#334155" stroke-width="1.3"/>`
      );
      dx = 0;
      dy = 4;
      anchor = 'middle';
    }

    svgBody.push(
      `<text x="${(cx + dx).toFixed(1)}" y="${(cy + dy).toFixed(1)}" text-anchor="${anchor}" font-family="serif" font-style="italic" font-size="14" font-weight="bold" fill="#0f172a">${escapeXml(nd.text)}</text>`
    );
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${svgH}" width="100%" style="max-width:${svgW}px;height:auto;display:block;margin:0 auto;">
    <defs>
      <marker id="${tikzArrowId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0f172a"/>
      </marker>
    </defs>
    ${svgBody.join('\n    ')}
  </svg>`;

  return {
    success: true,
    svgContent: sanitizeSvgContent(svg),
    sourceType: 'tikz',
    status: 'rendered',
    rawSource: source,
  };
}

/**
 * Extracts all TikZ, PGFPlots, and \includegraphics diagrams from a LaTeX block,
 * renders supported TikZ/PGFPlots to SVG, resolves external image assets if provided,
 * and returns the cleaned question text along with the QuestionDiagram[] array.
 */
export type AssetMapEntry = {
  imageUrl?: string;
  url?: string;
  fileId?: string;
  storagePath?: string;
  name?: string;
};

export function extractAndRenderLatexDiagrams(
  latexBlock: string,
  questionIndex: number,
  assetUrlMap: Record<string, AssetMapEntry> = {}
): {
  cleanedText: string;
  diagrams: QuestionDiagram[];
  warnings: string[];
} {
  let working = latexBlock || '';
  const diagrams: QuestionDiagram[] = [];
  const warnings: string[] = [];
  let diagIdx = 1;

  // Unwrap Vietnamese \immini[options]{question text}{diagram block} macro so both text and diagram are preserved
  const imminiRegex = /\\immini(?:\[[^\]]*\])?\s*\{/g;
  let imMatch: RegExpExecArray | null;
  while ((imMatch = imminiRegex.exec(working)) !== null) {
    // Find the two balanced brace groups after \immini
    const startIdx = imMatch.index;
    const firstBraceStart = working.indexOf('{', startIdx);
    if (firstBraceStart === -1) break;

    const g1 = extractBalancedBraceGroup(working, firstBraceStart);
    if (!g1) break;
    let nextPos = g1.endIndex;
    while (nextPos < working.length && /\s/.test(working[nextPos])) nextPos++;
    const g2 = extractBalancedBraceGroup(working, nextPos);
    if (!g2) break;

    working =
      working.slice(0, startIdx) +
      `${g1.content}\n${g2.content}` +
      working.slice(g2.endIndex);
    imminiRegex.lastIndex = 0;
  }

  // Unwrap \begin{center}...\end{center} and \begin{figure}...\end{figure}
  working = working
    .replace(/\\begin\{(?:center|figure)\}(?:\[[^\]]*\])?/gi, '')
    .replace(/\\end\{(?:center|figure)\}/gi, '')
    .replace(/\\centering\b/gi, '');

  // 1. Extract \begin{tikzpicture}...\end{tikzpicture} (which may also wrap \begin{axis}...\end{axis})
  const tikzEnvRegex = /\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/gi;
  working = working.replace(tikzEnvRegex, (fullTikz) => {
    const renderRes = renderTikzOrPgfplotsToSvg(fullTikz);
    const id = `diag_q${questionIndex}_${diagIdx++}`;
    if (renderRes.warning) {
      warnings.push(`Câu ${questionIndex} (Hình TikZ/PGFPlots): ${renderRes.warning}`);
    }
    diagrams.push({
      id,
      sourceType: renderRes.sourceType,
      svgContent: renderRes.svgContent,
      rawSource: fullTikz,
      status: renderRes.status,
      warning: renderRes.warning,
    });
    return '';
  });

  // 2. Extract standalone \begin{axis}...\end{axis} not wrapped in tikzpicture
  const axisEnvRegex = /\\begin\{(?:axis|semilogxaxis|semilogyaxis|loglogaxis)\}[\s\S]*?\\end\{(?:axis|semilogxaxis|semilogyaxis|loglogaxis)\}/gi;
  working = working.replace(axisEnvRegex, (fullAxis) => {
    const renderRes = renderTikzOrPgfplotsToSvg(fullAxis);
    const id = `diag_q${questionIndex}_${diagIdx++}`;
    if (renderRes.warning) {
      warnings.push(`Câu ${questionIndex} (Đồ thị PGFPlots): ${renderRes.warning}`);
    }
    diagrams.push({
      id,
      sourceType: 'pgfplots',
      svgContent: renderRes.svgContent,
      rawSource: fullAxis,
      status: renderRes.status,
      warning: renderRes.warning,
    });
    return '';
  });

  // 3. Extract \includegraphics[options]{path}
  const includeGfxRegex = /\\includegraphics\s*(?:\[[^\]]*\])?\s*\{\s*([^{}]+)\s*\}/gi;
  working = working.replace(includeGfxRegex, (fullCmd, rawPath: string) => {
    const refPath = rawPath.trim();
    const id = `diag_q${questionIndex}_${diagIdx++}`;
    const resolved = resolveAssetFromMap(refPath, assetUrlMap);

    if (resolved) {
      diagrams.push({
        id,
        sourceType: 'includegraphics',
        imageUrl: resolved.imageUrl,
        fileId: resolved.fileId,
        storagePath: resolved.storagePath,
        rawSource: fullCmd,
        referencedPath: refPath,
        status: 'rendered',
      });
    } else {
      const warnMsg = `Câu ${questionIndex}: Thiếu tệp hình ảnh "${refPath}" được tham chiếu trong \\includegraphics{${refPath}}. Vui lòng tải lên tệp ảnh này hoặc gói ZIP đi kèm.`;
      warnings.push(warnMsg);
      diagrams.push({
        id,
        sourceType: 'includegraphics',
        rawSource: fullCmd,
        referencedPath: refPath,
        status: 'missing_asset',
        warning: warnMsg,
      });
    }
    return '';
  });

  return {
    cleanedText: working.replace(/\n{3,}/g, '\n\n').trim(),
    diagrams,
    warnings,
  };
}

/**
 * Resolves a relative image path from LaTeX (e.g. "./figures/triangle.png" or "triangle")
 * against the uploaded asset map.
 */
export function resolveAssetFromMap(
  referencedPath: string,
  assetUrlMap: Record<string, AssetMapEntry>
): { imageUrl: string; fileId?: string; storagePath?: string } | null {
  if (!referencedPath || !assetUrlMap) return null;
  const normalized = referencedPath
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .trim()
    .toLowerCase();
  const baseName = normalized.split('/').pop() || normalized;
  const baseWithoutExt = baseName.replace(/\.[a-z0-9]+$/i, '');

  for (const [key, val] of Object.entries(assetUrlMap)) {
    const normKey = key.replace(/\\/g, '/').replace(/^\.\//, '').trim().toLowerCase();
    const keyBase = normKey.split('/').pop() || normKey;
    const keyWithoutExt = keyBase.replace(/\.[a-z0-9]+$/i, '');

    if (
      normKey === normalized ||
      keyBase === baseName ||
      normKey.endsWith(`/${normalized}`) ||
      (baseName === baseWithoutExt && keyWithoutExt === baseWithoutExt)
    ) {
      const resolvedUrl = val.imageUrl || val.url;
      if (!resolvedUrl) return null;
      return {
        imageUrl: resolvedUrl,
        fileId: val.fileId,
        storagePath: val.storagePath,
      };
    }
  }
  return null;
}

/**
 * Converts a sanitized SVG string into a safe data:image/svg+xml;utf8,... URL
 * so legacy `question.images` arrays also display rendered TikZ/PGFPlots diagrams seamlessly.
 */
export function svgToDataUrl(svgContent: string): string {
  const clean = sanitizeSvgContent(svgContent);
  if (!clean) return '';
  return `data:image/svg+xml;utf8,${encodeURIComponent(clean)}`;
}
