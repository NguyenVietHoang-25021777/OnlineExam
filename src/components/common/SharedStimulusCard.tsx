import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, FileText, Table2 } from 'lucide-react';
import { SharedStimulusGroup } from '../../types';
import { MathRenderer } from './MathRenderer';
import { DiagramRenderer } from './DiagramRenderer';

interface SharedStimulusCardProps {
  group: SharedStimulusGroup;
  /** 1-based position of current question inside this group (e.g., 1 of 2) */
  questionPositionInGroup?: number;
  /** Total linked questions in this group */
  totalQuestionsInGroup?: number;
  /** Display question numbers in exam order, e.g. [1, 2] */
  displayQuestionNumbers?: number[];
  /** Allow collapsing on mobile/small screens (or all screens) */
  collapsible?: boolean;
  /** Initial expanded state */
  defaultExpanded?: boolean;
  /** Compact spacing for preview/modals */
  compact?: boolean;
  /** Print-optimized mode: disables collapsing, passes printMode & overrides to DiagramRenderer */
  printMode?: boolean;
  resolvedUrlOverrides?: Readonly<Record<string, string>>;
}

export const SharedStimulusCard: React.FC<SharedStimulusCardProps> = ({
  group,
  questionPositionInGroup,
  totalQuestionsInGroup,
  displayQuestionNumbers,
  collapsible = true,
  defaultExpanded = true,
  compact = false,
  printMode = false,
  resolvedUrlOverrides,
}) => {
  const [expanded, setExpanded] = useState(printMode ? true : defaultExpanded);
  const isExpanded = printMode ? true : expanded;
  const allowCollapse = printMode ? false : collapsible;

  const hasContent = Boolean(group.content && group.content.trim().length > 0);
  const hasDiagrams = Boolean(
    (group.diagrams && group.diagrams.length > 0) || (group.images && group.images.length > 0)
  );
  const hasTables = Boolean(group.tables && group.tables.length > 0);

  if (!hasContent && !hasDiagrams && !hasTables) {
    return null;
  }

  const questionRangeLabel =
    displayQuestionNumbers && displayQuestionNumbers.length > 0
      ? displayQuestionNumbers.length === 1
        ? `Câu ${displayQuestionNumbers[0]}`
        : `Câu ${displayQuestionNumbers.join(', ')}`
      : null;

  return (
    <section
      aria-label={`Dữ kiện dùng chung: ${group.title}`}
      className={`rounded-2xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50/75 via-white to-sky-50/40 shadow-2xs overflow-hidden ${
        compact ? 'text-xs' : 'text-sm'
      }`}
    >
      {/* Header Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100/90 bg-indigo-50/70 ${
          compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                Dữ kiện dùng chung
              </span>
              {questionRangeLabel && (
                <span className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 text-[10px] font-bold">
                  {questionRangeLabel}
                </span>
              )}
              {typeof questionPositionInGroup === 'number' &&
                typeof totalQuestionsInGroup === 'number' &&
                totalQuestionsInGroup > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold">
                    Câu {questionPositionInGroup} / {totalQuestionsInGroup} trong nhóm
                  </span>
                )}
            </div>
            <h4 className="font-bold text-slate-900 text-xs sm:text-sm truncate mt-0.5">
              {group.title}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {group.sourcePages && group.sourcePages.length > 0 && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/90 border border-slate-200 text-[10px] font-medium text-slate-500">
              <FileText className="w-3 h-3" />
              Trang {group.sourcePages.join(', ')}
            </span>
          )}
          {allowCollapse && (
            <button
              type="button"
              onClick={() => setExpanded(prev => !prev)}
              aria-expanded={isExpanded}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold transition-colors cursor-pointer"
            >
              <span>{isExpanded ? 'Thu gọn dữ kiện' : 'Xem dữ kiện chung'}</span>
              {isExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Body */}
      {isExpanded && (
        <div className={`${compact ? 'p-3.5 space-y-3' : 'p-4 sm:p-5 space-y-4'}`}>
          {group.introDirective && (
            <p className="text-xs font-semibold italic text-indigo-900/80 border-l-2 border-indigo-400 pl-2.5">
              {group.introDirective}
            </p>
          )}

          {hasContent && (
            <div
              className={`text-slate-800 leading-relaxed whitespace-pre-line ${
                compact ? 'text-xs' : 'text-sm sm:text-[15px]'
              }`}
            >
              <MathRenderer content={group.content} />
            </div>
          )}

          {hasDiagrams && (
            <div className="pt-1">
              <DiagramRenderer
                diagrams={group.diagrams}
                images={group.images}
                compact={compact}
                printMode={printMode}
                resolvedUrlOverrides={resolvedUrlOverrides}
              />
            </div>
          )}

          {hasTables && (
            <div className="space-y-3">
              {group.tables!.map(table => (
                <div
                  key={table.id}
                  className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                >
                  {table.caption && (
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                      <Table2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <MathRenderer content={table.caption} />
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      {table.headers && table.headers.length > 0 && (
                        <thead>
                          <tr className="bg-slate-100/80 border-b border-slate-200">
                            {table.headers.map((header, hIdx) => (
                              <th
                                key={hIdx}
                                className="px-3 py-2 font-bold text-slate-800 border-r last:border-r-0 border-slate-200"
                              >
                                <MathRenderer content={header} />
                              </th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody>
                        {(table.rows || []).map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b last:border-b-0 border-slate-100 even:bg-slate-50/40"
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3 py-2 text-slate-700 border-r last:border-r-0 border-slate-100 align-top"
                              >
                                <MathRenderer content={cell} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
