import React, { useMemo } from 'react';
import katex from 'katex';
import { validateLatexSnippet } from '../../utils/latexParser';

export interface MathRendererProps {
  content: string;
  className?: string;
  block?: boolean;
  math?: boolean;
  showWarnings?: boolean;
}

interface ParsedSegment {
  type: 'text' | 'inline-math' | 'block-math';
  value: string;
}

const VIETNAMESE_DIACRITIC_RE =
  /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]/;

const GREEK_UNICODE_MAP: Record<string, string> = {
  Δ: '\\Delta ',
  δ: '\\delta ',
  α: '\\alpha ',
  β: '\\beta ',
  γ: '\\gamma ',
  θ: '\\theta ',
  λ: '\\lambda ',
  μ: '\\mu ',
  π: '\\pi ',
  ρ: '\\rho ',
  σ: '\\sigma ',
  τ: '\\tau ',
  φ: '\\varphi ',
  Φ: '\\Phi ',
  ψ: '\\psi ',
  Ψ: '\\Psi ',
  ω: '\\omega ',
  Ω: '\\Omega ',
  ε: '\\varepsilon ',
  η: '\\eta ',
};

const UNICODE_SUP_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁺': '+',
  '⁻': '-',
};

const UNICODE_SUB_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
  '₊': '+',
  '₋': '-',
};

/**
 * Normalizes non-math LaTeX text macros (like \textbf{...}, \textit{...}, \underline{...})
 * in plain text segments outside math mode.
 */
function formatPlainLatexText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\textbf\{([^{}]*)\}/g, '$1')
    .replace(/\\textit\{([^{}]*)\}/g, '$1')
    .replace(/\\emph\{([^{}]*)\}/g, '$1')
    .replace(/\\underline\{([^{}]*)\}/g, '$1')
    .replace(/\\texttt\{([^{}]*)\}/g, '$1')
    .replace(/\\noindent\b/g, '')
    .replace(/\\quad\b/g, ' ')
    .replace(/\\qquad\b/g, '  ')
    .replace(/\\,/g, ' ');
}

/**
 * Normalizes mathematical expressions into canonical KaTeX syntax:
 * - Converts multi-character unbraced subscripts (`p_abs` -> `p_{abs}`, `h_l` -> `h_{l}`, `p_dư` -> `p_{\text{dư}}`)
 * - Converts unbraced superscripts (`10^-3` -> `10^{-3}`, `v^2` -> `v^{2}`, `e^(-t/RC)` -> `e^{-t/RC}`)
 * - Converts Unicode vectors (`v⃗` -> `\vec{v}`), overbars (`Ā` -> `\overline{A}`), radicals (`√(2gh)` -> `\sqrt{2gh}`),
 *   Greek letters (`Δ` -> `\Delta`), and Unicode sub/superscripts inside math mode.
 * - Preserves `\text{...}` and `\mathrm{...}` blocks intact.
 */
export function normalizeMathExpression(rawExpr: string): string {
  if (!rawExpr) return '';

  // 1. Protect existing \text{...}, \mathrm{...}, \textbf{...}, \operatorname{...} blocks
  const protectedBlocks: string[] = [];
  let expr = rawExpr.replace(
    /\\(?:text|mathrm|textbf|textit|operatorname)\{[^{}]*\}/g,
    (match) => {
      const idx = protectedBlocks.length;
      protectedBlocks.push(match);
      return `@@MATH_TEXT_${idx}@@`;
    }
  );

  // 2. Special chemical/unit formulas
  expr = expr.replace(/\bcmH_2O\b/g, '\\text{cmH}_{2}\\text{O}');
  expr = expr.replace(/\bcmH₂O\b/g, '\\text{cmH}_{2}\\text{O}');
  expr = expr.replace(/\bH_2O\b/g, '\\text{H}_{2}\\text{O}');

  // 3. Combining vector arrows and overbars
  expr = expr.replace(/([A-Za-zΑ-Ωα-ω])\u20d7/g, '\\vec{$1}');
  expr = expr.replace(/([A-Za-zΑ-Ωα-ω])\u0304/g, '\\overline{$1}');
  expr = expr.replace(/Ā/g, '\\overline{A}');

  // 4. Unicode radicals
  expr = expr.replace(/√\(([^()]+)\)/g, '\\sqrt{$1}');
  expr = expr.replace(/√([A-Za-z0-9\\]+)/g, '\\sqrt{$1}');

  // 5. Unicode math operators
  expr = expr
    .replace(/×/g, '\\times ')
    .replace(/·/g, '\\cdot ')
    .replace(/÷/g, '\\div ')
    .replace(/±/g, '\\pm ')
    .replace(/≈/g, '\\approx ')
    .replace(/≠/g, '\\neq ')
    .replace(/≤/g, '\\le ')
    .replace(/≥/g, '\\ge ')
    .replace(/→/g, '\\rightarrow ')
    .replace(/↔/g, '\\leftrightarrow ')
    .replace(/∞/g, '\\infty ')
    .replace(/∥/g, '\\parallel ')
    .replace(/⊥/g, '\\perp ')
    .replace(/½/g, '\\frac{1}{2}')
    .replace(/⅓/g, '\\frac{1}{3}')
    .replace(/¼/g, '\\frac{1}{4}');

  // 6. Unicode superscript runs (e.g. ⁻¹, ², ³)
  expr = expr.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (run) => {
    const mapped = Array.from(run)
      .map((ch) => UNICODE_SUP_MAP[ch] ?? ch)
      .join('');
    return `^{${mapped}}`;
  });

  // 7. Unicode subscript runs (e.g. ₀, ₁, ₂)
  expr = expr.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋]+/g, (run) => {
    const mapped = Array.from(run)
      .map((ch) => UNICODE_SUB_MAP[ch] ?? ch)
      .join('');
    return `_{${mapped}}`;
  });

  // 8. Braced subscripts that contain Vietnamese diacritics -> wrap in _{\text{...}}
  expr = expr.replace(/_\{\s*([^{}\\]+)\s*\}/g, (full, inner: string) => {
    if (VIETNAMESE_DIACRITIC_RE.test(inner)) {
      return `_{\\text{${inner.trim().replace(/_/g, ' ')}}}`;
    }
    return full;
  });

  // 9. Unbraced subscripts: _ followed by letters/digits/Vietnamese characters (and optional compound _ segments)
  // Note: Do not match if _ is preceded by @@MATH_TEXT and part of placeholder token
  expr = expr.replace(
    /(?<!@@MATH)(?<!@@MATH_TEXT)_([A-Za-z0-9Α-Ωα-ωàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]+(?:_[A-Za-z0-9àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]+)*)/g,
    (full, sub: string) => {
      if (sub.endsWith('@@')) return full;
      const cleaned = sub.replace(/_/g, ' ');
      if (VIETNAMESE_DIACRITIC_RE.test(cleaned) || cleaned.includes(' ')) {
        return `_{\\text{${cleaned}}}`;
      }
      return `_{${cleaned}}`;
    }
  );

  // 10. Unbraced subscript with \parallel or \perp (e.g. P_\parallel, P_\perp)
  expr = expr.replace(/_\s*(\\(?:parallel|perp)\b)/g, '_{$1}');

  // 11. Unbraced superscripts: ^(expr) or ^token
  expr = expr.replace(/\^\(([^()]+)\)/g, '^{$1}');
  expr = expr.replace(/\^([+-]?\d+(?:\.\d+)?|[A-Za-z]+)/g, '^{$1}');

  // 12. Greek Unicode characters outside protected blocks
  expr = expr.replace(/[ΔδαβγθλμπρστφΦψΨωΩεη]/g, (ch) => GREEK_UNICODE_MAP[ch] ?? ch);

  // 13. Restore protected \text{...} blocks
  expr = expr.replace(/@@MATH_TEXT_(\d+)@@/g, (_, idxStr) => {
    return protectedBlocks[Number(idxStr)] ?? '';
  });

  return expr;
}

/**
 * Checks whether an undelimited string is a standalone mathematical expression
 * (such as `p_{abs}`, `h_l`, `v_0^2`, `\sqrt{2gh}`, `\frac{1}{2}mv^2`, `\Delta p`,
 * `10^{-3}`, `\text{Áp suất} = p_{abs}`, `65.0\ \text{cmH}_2\text{O}`)
 * rather than ordinary Vietnamese/English prose or a programming identifier.
 */
function isStandaloneMathExpression(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;

  // Never treat canonical IDs, filenames, or multi-letter snake_case identifiers as standalone math
  if (
    /^(?:exp|spec|kntt|user|file|mode|vernier|gate|test|item|node|data|prop|type|id)_[A-Za-z0-9_]+$/i.test(
      trimmed
    )
  ) {
    return false;
  }
  if (/^[A-Za-z]{2,}_[A-Za-z0-9_]+$/.test(trimmed) && !/^(?:cmH_2O|eU_AK|CV_C|CV_s)$/.test(trimmed)) {
    return false;
  }

  // Must contain at least one explicit math feature
  const hasLatexCommand =
    /\\(?:frac|sqrt|Delta|delta|alpha|beta|gamma|theta|lambda|mu|nu|pi|rho|sigma|tau|phi|varphi|Phi|psi|Psi|omega|Omega|varepsilon|eta|vec|overrightarrow|overline|hat|dot|ddot|text|mathrm|cdot|times|div|pm|mp|approx|neq|leq|geq|le|ge|rightarrow|to|Rightarrow|Leftrightarrow|infty|partial|int|sum|prod|sin|cos|tan|cot|ln|log|exp|left|right|parallel|perp| )\b|\\ /.test(
      trimmed
    );
  const hasBracedSubSup = /[_^]\{[^{}]+\}/.test(trimmed);
  const hasValidShorthandSub =
    /^(?:[Δδ]?[A-Za-zΑ-Ωα-ω][\u20d7\u0304]?|cmH|eU|CV)_[A-Za-z0-9Α-Ωα-ωàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ_∥⊥]+(?:\^(?:[+-]?\d+(?:\.\d+)?|[A-Za-z]+)|\^\{[^{}]+\})?$/.test(
      trimmed
    );
  const hasValidShorthandSup =
    /^(?:\d+(?:\.\d+)?|[A-Za-zΑ-Ωα-ω])\^(?:\([+-]?[A-Za-z0-9/.]+\)|[+-]?\d+(?:\.\d+)?|[A-Za-z]+|\{[^{}]+\})$/.test(
      trimmed
    );

  if (!hasLatexCommand && !hasBracedSubSup && !hasValidShorthandSub && !hasValidShorthandSup) {
    return false;
  }

  if (hasValidShorthandSub || hasValidShorthandSup) {
    return true;
  }

  // Strip out \text{...}, \mathrm{...}, \textbf{...} and check what remains
  const withoutTextMacros = trimmed.replace(
    /\\(?:text|mathrm|textbf|textit|operatorname)\{[^{}]*\}/g,
    ''
  );

  // If Vietnamese diacritics remain outside \text{...} (except inside a subscript like _dư), it is mixed prose
  const withoutSubscripts = withoutTextMacros.replace(
    /_(?:\{[^{}]*\}|[A-Za-z0-9àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ_]+)/g,
    ''
  );

  if (VIETNAMESE_DIACRITIC_RE.test(withoutSubscripts)) {
    return false;
  }

  // Strip LaTeX commands (`\sqrt`, `\frac`, `\Delta`, etc.) and check that there are no prose word sequences
  const withoutCommands = withoutSubscripts.replace(/\\[A-Za-z]+/g, ' ');
  if (/[A-Za-z]{4,}\s+[A-Za-z]{4,}/.test(withoutCommands)) {
    return false;
  }

  return true;
}

/**
 * Splits a plain text segment into text and inline-math sub-segments by detecting:
 * - Inline physics subscript/superscript tokens (e.g. `p_abs`, `h_l`, `v_0^2`, `U_AB`, `I_rms`, `10^-3`, `cmH_2O`)
 * - Inline LaTeX commands (`\Delta p`, `\sqrt{2gh}`, `\frac{1}{2}mv^2`)
 * while strictly preserving programming identifiers (`exp_g10_...`, `user_name`, `VERNIER_005`, `GATE_A`).
 */
function tokenizeInlineMathInText(text: string): ParsedSegment[] {
  if (!text) return [];

  if (isStandaloneMathExpression(text)) {
    return [{ type: 'inline-math', value: text.trim() }];
  }

  // Match inline math tokens inside mixed Vietnamese/English text:
  // 1. \frac{...}{...}(?:[A-Za-z0-9_^]+)? or \sqrt{...} or \Delta\s*[A-Za-z0-9_]+
  // 2. Physics variable with subscript/superscript:
  //    Must not be preceded by ASCII letters/digits/underscore/slash/dot.
  //    Prefix is either (?:[Δδ]?[A-Za-zΑ-Ωα-ω][\u20d7\u0304]?|cmH|eU|CV) followed by _ and subscript (and optional ^sup)
  //    OR number/single-letter followed by ^ and exponent.
  const inlineMathRegex =
    /(?<![A-Za-z0-9_/.\\])(?:\\frac\{[^{}]+\}\{[^{}]+\}(?:[A-Za-z0-9_^]+)?|\\sqrt\{[^{}]+\}|\\Delta\s*[A-Za-z0-9_]+|cmH_2O\b|(?:[Δδ]?[A-Za-zΑ-Ωα-ω][\u20d7\u0304]?|eU|CV)_(?:\{[^{}]+\}|[A-Za-z0-9Α-Ωα-ωàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ∥⊥]+(?:_[A-Za-z0-9àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]+)*)(?:\^(?:\{[^{}]+\}|\([+-]?[A-Za-z0-9/.]+\)|[+-]?\d+(?:\.\d+)?|[A-Za-z]+))?|(?:\d+(?:\.\d+)?|[A-Za-zΑ-Ωα-ω])\^(?:\{[^{}]+\}|\([+-]?[A-Za-z0-9/.]+\)|[+-]?\d+(?:\.\d+)?|[A-Za-z]+))(?!_[A-Za-z0-9])/g;

  const result: ParsedSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = inlineMathRegex.exec(text)) !== null) {
    const token = match[0];

    // Guard against multi-underscore ASCII snake_case tokens like a_b_c unless braced, Vietnamese, or known physics subscript
    const underscoreCount = (token.match(/_/g) || []).length;
    if (
      underscoreCount >= 2 &&
      !token.includes('{') &&
      !VIETNAMESE_DIACRITIC_RE.test(token) &&
      !/bám_max|bậc_2/.test(token)
    ) {
      continue;
    }

    if (match.index > lastIndex) {
      result.push({
        type: 'text',
        value: text.slice(lastIndex, match.index),
      });
    }

    result.push({
      type: 'inline-math',
      value: token,
    });

    lastIndex = inlineMathRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    result.push({
      type: 'text',
      value: text.slice(lastIndex),
    });
  }

  return result;
}

/**
 * Splits a string containing mixed text and LaTeX math into ordered segments:
 * - Display math: `$$...$$`, `\[...\]`, `\begin{align|align*|equation|equation*|cases|matrix|pmatrix|bmatrix|vmatrix}...`
 * - Inline math: `$...$`, `\(...\)`, or standalone/inline mathematical notation (`p_{abs}`, `p_abs`, `h_l`, `v_0^2`, etc.)
 */
export function tokenizeMathSegments(input: string, forceMath = false): ParsedSegment[] {
  if (!input) return [];

  if (forceMath && !input.includes('$') && !input.includes('\\[') && !input.includes('\\(')) {
    return [{ type: 'inline-math', value: input.trim() }];
  }

  const tokenRegex =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\begin\{(align\*?|equation\*?|gather\*?|cases|matrix|pmatrix|bmatrix|vmatrix)\}[\s\S]+?\\end\{\2\}|\\\([\s\S]+?\\\)|(?<!\\)\$[^\$\n]+?(?<!\\)\$)/g;

  const rawSegments: ParsedSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      rawSegments.push({
        type: 'text',
        value: input.slice(lastIndex, match.index),
      });
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      rawSegments.push({
        type: 'block-math',
        value: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      rawSegments.push({
        type: 'block-math',
        value: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('\\begin{')) {
      rawSegments.push({
        type: 'block-math',
        value: token.trim(),
      });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      rawSegments.push({
        type: 'inline-math',
        value: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      rawSegments.push({
        type: 'inline-math',
        value: token.slice(1, -1).trim(),
      });
    } else {
      rawSegments.push({
        type: 'text',
        value: token,
      });
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    rawSegments.push({
      type: 'text',
      value: input.slice(lastIndex),
    });
  }

  // Second pass: expand plain 'text' segments that contain standalone or inline math notation
  const finalSegments: ParsedSegment[] = [];
  for (const seg of rawSegments) {
    if (seg.type === 'text') {
      finalSegments.push(...tokenizeInlineMathInText(seg.value));
    } else {
      finalSegments.push(seg);
    }
  }

  return finalSegments;
}

/**
 * Renders a mathematical or mixed string directly to an HTML string using KaTeX.
 * Useful for unit testing and SSR verification.
 */
export function renderMathToHtml(
  content: string,
  options?: { block?: boolean; math?: boolean }
): string {
  if (!content) return '';
  const block = options?.block ?? false;
  const math = options?.math ?? false;

  const normalizedInput =
    block && !content.includes('$') && !content.includes('\\[')
      ? `$$${content}$$`
      : content;

  const segments = tokenizeMathSegments(normalizedInput, math);
  return segments
    .map((seg) => {
      if (seg.type === 'text') {
        return formatPlainLatexText(seg.value);
      }
      const isDisplay = seg.type === 'block-math';
      const normalizedMath = normalizeMathExpression(seg.value);
      try {
        return katex.renderToString(normalizedMath, {
          displayMode: isDisplay,
          throwOnError: true,
          strict: false,
          trust: false,
        });
      } catch {
        return `<span class="math-fallback">${seg.value}</span>`;
      }
    })
    .join('');
}

/**
 * Safely renders mixed text and LaTeX mathematical expressions using KaTeX.
 * Supports inline ($...$, \(...\)), display ($$...$$, \[...\], \begin{align|cases|matrix}...),
 * and undelimited mathematical notation (subscripts, superscripts, radicals, fractions, Greek symbols).
 */
export const MathRenderer: React.FC<MathRendererProps> = ({
  content,
  className = '',
  block = false,
  math = false,
  showWarnings = false,
}) => {
  const { segments, renderErrors } = useMemo(() => {
    if (!content) {
      return { segments: [] as ParsedSegment[], renderErrors: [] as string[] };
    }

    const errs = showWarnings ? validateLatexSnippet(content) : [];
    const normalized =
      block && !content.includes('$') && !content.includes('\\[')
        ? `$$${content}$$`
        : content;

    return {
      segments: tokenizeMathSegments(normalized, math),
      renderErrors: errs,
    };
  }, [content, block, math, showWarnings]);

  if (!content) return null;

  return (
    <span className={`math-renderer leading-relaxed ${className}`}>
      {segments.map((seg, index) => {
        if (seg.type === 'text') {
          return (
            <React.Fragment key={index}>
              {formatPlainLatexText(seg.value)}
            </React.Fragment>
          );
        }

        const isDisplay = seg.type === 'block-math';
        const normalizedMath = normalizeMathExpression(seg.value);
        try {
          const html = katex.renderToString(normalizedMath, {
            displayMode: isDisplay,
            throwOnError: true,
            strict: false,
            trust: false,
          });
          return (
            <span
              key={index}
              className={
                isDisplay
                  ? 'block my-2 overflow-x-auto py-1'
                  : 'inline-block align-middle mx-0.5'
              }
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch (err: any) {
          return (
            <span
              key={index}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 font-mono text-xs"
              title={err?.message || 'Lỗi cú pháp công thức LaTeX'}
            >
              <span>{seg.value}</span>
            </span>
          );
        }
      })}
      {showWarnings && renderErrors.length > 0 && (
        <span className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
          <span className="font-semibold">Cảnh báo LaTeX:</span>
          <span>{renderErrors[0]}</span>
        </span>
      )}
    </span>
  );
};

/**
 * Renders mathematical subscripts (`_`) and superscripts (`^`) inside SVG `<text>` elements
 * using native SVG `<tspan baselineShift="sub|super" fontSize="75%">` nodes.
 */
export function renderSvgMathText(text?: string): React.ReactNode {
  if (!text) return null;
  if (!text.includes('_') && !text.includes('^')) return text;
  if (/^(?:VERNIER|GATE|EXP|SPEC)_[A-Za-z0-9_]+$/i.test(text.trim())) {
    return text;
  }

  const tokenRe =
    /((?:[Δδ]?[A-Za-zΑ-Ωα-ω][\u20d7\u0304]?|cmH|eU|CV))_([A-Za-z0-9Α-Ωα-ωàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ∥⊥]+(?:_[A-Za-z0-9àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]+)*)(?:\^([+-]?\d+(?:\.\d+)?|[A-Za-z]+))?|(\d+(?:\.\d+)?|[A-Za-zΑ-Ωα-ω])\^([+-]?\d+(?:\.\d+)?|[A-Za-z]+)/g;

  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let key = 0;

  while ((m = tokenRe.exec(text)) !== null) {
    if (m.index > lastIdx) {
      nodes.push(text.slice(lastIdx, m.index));
    }
    if (m[1] !== undefined) {
      const base = m[1];
      const sub = m[2].replace(/_/g, ' ');
      const sup = m[3];
      nodes.push(
        <React.Fragment key={key++}>
          {base}
          <tspan baselineShift="sub" fontSize="75%">
            {sub}
          </tspan>
          {sup && (
            <tspan baselineShift="super" fontSize="75%">
              {sup}
            </tspan>
          )}
        </React.Fragment>
      );
    } else if (m[4] !== undefined) {
      nodes.push(
        <React.Fragment key={key++}>
          {m[4]}
          <tspan baselineShift="super" fontSize="75%">
            {m[5]}
          </tspan>
        </React.Fragment>
      );
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes.length > 0 ? <>{nodes}</> : text;
}

/**
 * Recursively transforms string children inside standard HTML and SVG JSX trees
 * so that mathematical subscripts (`_`), superscripts (`^`), and LaTeX expressions
 * are rendered through `MathRenderer` (for HTML) or `renderSvgMathText` (for SVG `<text>`),
 * while leaving Recharts/third-party components, `<option>` elements, and plain identifiers intact.
 */
export function enhanceMathTree(node: React.ReactNode, inSvg = false): React.ReactNode {
  if (node === null || node === undefined || typeof node === 'boolean' || typeof node === 'number') {
    return node;
  }

  if (typeof node === 'string') {
    if (!/[_^$\\]/.test(node)) return node;
    if (inSvg) {
      return renderSvgMathText(node);
    }
    const segs = tokenizeMathSegments(node);
    if (segs.some((s) => s.type !== 'text')) {
      return <MathRenderer content={node} />;
    }
    return node;
  }

  if (Array.isArray(node)) {
    // Coalesce adjacent string/number primitives so split JSX expressions like `10^{val}` or `E_{lvl.n}` form one string
    const coalesced: React.ReactNode[] = [];
    let hasCoalesced = false;
    for (const item of node) {
      if (
        (typeof item === 'string' || typeof item === 'number') &&
        coalesced.length > 0 &&
        typeof coalesced[coalesced.length - 1] === 'string'
      ) {
        coalesced[coalesced.length - 1] = `${coalesced[coalesced.length - 1]}${item}`;
        hasCoalesced = true;
      } else {
        coalesced.push(item);
      }
    }

    let changed = hasCoalesced;
    const mapped = coalesced.map((child, idx) => {
      const next = enhanceMathTree(child, inSvg);
      if (next !== child) changed = true;
      if (React.isValidElement(next) && next.key === null) {
        return React.cloneElement(next, { key: `math-node-${idx}` });
      }
      return next;
    });
    return changed ? mapped : node;
  }

  if (React.isValidElement(node)) {
    if (
      node.type === MathRenderer ||
      node.type === 'option' ||
      node.type === 'script' ||
      node.type === 'style' ||
      node.type === 'textarea' ||
      node.type === 'input'
    ) {
      return node;
    }

    if (typeof node.type === 'string' || node.type === React.Fragment) {
      const tagName = typeof node.type === 'string' ? node.type : '';
      const nextInSvg =
        inSvg || tagName === 'svg' || tagName === 'text' || tagName === 'tspan' || tagName === 'g';
      const props = node.props as { children?: React.ReactNode };
      if (props.children === undefined || props.children === null) {
        return node;
      }
      const nextChildren = enhanceMathTree(props.children, nextInSvg);
      if (nextChildren === props.children) {
        return node;
      }
      return React.cloneElement(node, undefined, nextChildren);
    }
  }

  return node;
}

