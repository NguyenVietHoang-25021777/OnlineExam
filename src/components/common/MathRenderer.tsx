import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { validateLatexSnippet } from '../../utils/latexParser';

interface MathRendererProps {
  content: string;
  className?: string;
  block?: boolean;
  showWarnings?: boolean;
}

interface ParsedSegment {
  type: 'text' | 'inline-math' | 'block-math';
  value: string;
}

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
 * Splits a string containing mixed text and LaTeX math into ordered segments:
 * - Display math: `$$...$$`, `\[...\]`, `\begin{align|align*|equation|equation*|cases|matrix|pmatrix|bmatrix|vmatrix}...`
 * - Inline math: `$...$`, `\(...\)`
 */
function tokenizeMathSegments(input: string): ParsedSegment[] {
  if (!input) return [];

  const tokenRegex =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\begin\{(align\*?|equation\*?|gather\*?|cases|matrix|pmatrix|bmatrix|vmatrix)\}[\s\S]+?\\end\{\2\}|\\\([\s\S]+?\\\)|(?<!\\)\$[^\$\n]+?(?<!\\)\$)/g;

  const segments: ParsedSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: input.slice(lastIndex, match.index),
      });
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        type: 'block-math',
        value: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({
        type: 'block-math',
        value: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('\\begin{')) {
      segments.push({
        type: 'block-math',
        value: token.trim(),
      });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({
        type: 'inline-math',
        value: token.slice(2, -2).trim(),
      });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({
        type: 'inline-math',
        value: token.slice(1, -1).trim(),
      });
    } else {
      segments.push({
        type: 'text',
        value: token,
      });
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      value: input.slice(lastIndex),
    });
  }

  return segments;
}

/**
 * Safely renders mixed text and LaTeX mathematical expressions using KaTeX.
 * Supports inline ($...$, \(...\)) and display ($$...$$, \[...\], \begin{align|cases|matrix}...)
 * math, sanitizes HTML/scripts by using React text nodes for non-math text and KaTeX's
 * trust: false mode, and optionally displays syntax warnings for malformed LaTeX.
 */
export const MathRenderer: React.FC<MathRendererProps> = ({
  content,
  className = '',
  block = false,
  showWarnings = false,
}) => {
  const { segments, renderErrors } = useMemo(() => {
    if (!content) {
      return { segments: [] as ParsedSegment[], renderErrors: [] as string[] };
    }

    const errs = showWarnings ? validateLatexSnippet(content) : [];
    const normalized = block && !content.includes('$') && !content.includes('\\[')
      ? `$$${content}$$`
      : content;

    return {
      segments: tokenizeMathSegments(normalized),
      renderErrors: errs,
    };
  }, [content, block, showWarnings]);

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
        try {
          const html = katex.renderToString(seg.value, {
            displayMode: isDisplay,
            throwOnError: showWarnings,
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
              <span>{isDisplay ? `$$${seg.value}$$` : `$${seg.value}$`}</span>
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
