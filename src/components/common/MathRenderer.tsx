import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

interface MathRendererProps {
  content: string;
  className?: string;
}

export const MathRenderer: React.FC<MathRendererProps> = ({ content, className = '' }) => {
  const renderedHtml = useMemo(() => {
    if (!content) return '';

    try {
      // Split by $$ for display math first, then by $ for inline math
      const displayParts = content.split(/(\$\$[\s\S]*?\$\$)/g);

      return displayParts.map((displayPart) => {
        if (displayPart.startsWith('$$') && displayPart.endsWith('$$')) {
          const math = displayPart.slice(2, -2).trim();
          try {
            return katex.renderToString(math, { displayMode: true, throwOnError: false });
          } catch {
            return `<code>${displayPart}</code>`;
          }
        }

        // Inline math with single $
        const inlineParts = displayPart.split(/(\$[^\$]+?\$)/g);
        return inlineParts.map((part) => {
          if (part.startsWith('$') && part.endsWith('$')) {
            const math = part.slice(1, -1).trim();
            try {
              return katex.renderToString(math, { displayMode: false, throwOnError: false });
            } catch {
              return `<code>${part}</code>`;
            }
          }
          // Escape HTML characters in normal text and convert newlines to <br/>
          return part
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\n/g, '<br/>');
        }).join('');
      }).join('');
    } catch {
      return content.replace(/\n/g, '<br/>');
    }
  }, [content]);

  return (
    <div
      className={`prose-sm leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
};
