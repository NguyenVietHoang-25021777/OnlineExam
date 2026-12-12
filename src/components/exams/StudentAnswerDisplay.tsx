import React from 'react';
import type { Question } from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { resolveStudentAnswerDisplay } from '../../utils/examAnswerDisplay';

interface StudentAnswerDisplayProps {
  question: Pick<Question, 'questionType' | 'type' | 'options'>;
  rawAnswer: unknown;
  /** Optional prefix label rendered before the answer (e.g. "Bài làm của bạn:" or "HS chọn:") */
  prefixLabel?: string;
  /** Color theme class for the prefix label */
  prefixClassName?: string;
  /** Render slightly more compact spacing for teacher monitor rows */
  compact?: boolean;
}

/**
 * Renders a student's chosen answer with both its option label (A/B/C/D or a/b/c/d)
 * AND full option/statement content processed through KaTeX MathRenderer.
 * Never accesses or reveals correct answer keys.
 */
export const StudentAnswerDisplay: React.FC<StudentAnswerDisplayProps> = ({
  question,
  rawAnswer,
  prefixLabel,
  prefixClassName = 'font-bold text-slate-700',
  compact = false,
}) => {
  const resolved = resolveStudentAnswerDisplay(question, rawAnswer);

  if (resolved.kind === 'unanswered') {
    return (
      <div className="flex flex-wrap items-baseline gap-1.5">
        {prefixLabel && <span className={prefixClassName}>{prefixLabel}</span>}
        <span className="italic text-slate-400 font-medium">Chưa trả lời</span>
      </div>
    );
  }

  if (resolved.kind === 'options') {
    if (resolved.items.length === 1) {
      const item = resolved.items[0];
      return (
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
            {prefixLabel && <span className={`${prefixClassName} shrink-0`}>{prefixLabel}</span>}
            <span className="inline-flex items-baseline gap-1.5 min-w-0 text-slate-900">
              <span className="font-bold text-indigo-700 shrink-0">{item.label}.</span>
              {item.text ? (
                <span className="font-medium break-words">
                  <MathRenderer content={item.text} />
                </span>
              ) : null}
            </span>
          </div>
          {item.diagrams && item.diagrams.length > 0 && (
            <DiagramRenderer diagrams={item.diagrams} compact />
          )}
        </div>
      );
    }

    return (
      <div className="space-y-1.5 min-w-0">
        {prefixLabel && <div className={prefixClassName}>{prefixLabel}</div>}
        <ul className="space-y-1">
          {resolved.items.map((item, idx) => (
            <li key={`${item.label}-${idx}`} className="flex items-baseline gap-1.5 text-slate-900">
              <span className="font-bold text-indigo-700 shrink-0">{item.label}.</span>
              <span className="font-medium break-words min-w-0">
                {item.text ? <MathRenderer content={item.text} /> : item.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (resolved.kind === 'true_false') {
    return (
      <div className="space-y-1.5 min-w-0 w-full">
        {prefixLabel && <div className={prefixClassName}>{prefixLabel}</div>}
        <div className={`grid grid-cols-1 ${compact ? 'gap-1' : 'gap-1.5'}`}>
          {resolved.statements.map(stmt => (
            <div
              key={stmt.key}
              className="flex items-start justify-between gap-2 py-1 px-2 rounded-lg bg-slate-50/90 border border-slate-200/70"
            >
              <div className="flex items-baseline gap-1.5 min-w-0 text-slate-800">
                <span className="font-bold text-slate-700 shrink-0">{stmt.key})</span>
                {stmt.text ? (
                  <span className="break-words min-w-0">
                    <MathRenderer content={stmt.text} />
                  </span>
                ) : (
                  <span className="text-slate-400">Ý {stmt.key}</span>
                )}
              </div>
              <span
                className={`shrink-0 font-bold ${
                  stmt.choice === true
                    ? 'text-emerald-700'
                    : stmt.choice === false
                    ? 'text-rose-700'
                    : 'text-slate-400 font-normal'
                }`}
              >
                {stmt.choice === true ? 'Đúng' : stmt.choice === false ? 'Sai' : '—'}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Short answer / numeric / fill-in-the-blank / essay
  return (
    <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
      {prefixLabel && <span className={`${prefixClassName} shrink-0`}>{prefixLabel}</span>}
      <span className="font-semibold text-slate-900 break-words min-w-0 whitespace-pre-wrap">
        <MathRenderer content={resolved.value} />
      </span>
    </div>
  );
};
