import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  CorrectionResolvedQuestion,
  HydratedQuestionAnnotation,
  ReconciledWorkspaceQuestions,
} from '../../types/correction';
import { getQuestionStem, STANDARD_10PT_SECTIONS } from '../../utils/examStandard';

import type { InkStroke } from '../../types/correction';
import type { QuestionAutosaveState } from '../../utils/correctionAutosave';

interface QuestionNavigatorSidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  reconciled: ReconciledWorkspaceQuestions;
  annotationsByKey: Record<string, HydratedQuestionAnnotation>;
  strokesByKey?: Record<string, InkStroke[]>;
  saveStatesByKey?: Record<string, QuestionAutosaveState>;
  activeQuestionKey: string;
  onSelectQuestion: (questionKey: string) => void;
  onSyncSourceSnapshot?: () => void;
  isSyncingSnapshot?: boolean;
  readOnly?: boolean;
}

function buildStemSnippet(raw: string): string {
  const plain = raw
    .replace(/\$\$[\s\S]*?\$\$/g, '[công thức]')
    .replace(/\$[^$]+\$/g, '[biểu thức]')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return 'Nội dung câu hỏi';
  return plain.length > 52 ? `${plain.slice(0, 52)}…` : plain;
}

interface SectionGroup {
  id: string;
  title: string;
  items: CorrectionResolvedQuestion[];
}

export const QuestionNavigatorSidebar: React.FC<QuestionNavigatorSidebarProps> = ({
  isOpen,
  onCloseMobile,
  reconciled,
  annotationsByKey,
  strokesByKey,
  saveStatesByKey,
  activeQuestionKey,
  onSelectQuestion,
  onSyncSourceSnapshot,
  isSyncingSnapshot = false,
  readOnly = false,
}) => {
  const [showOrphaned, setShowOrphaned] = useState(false);

  const sectionGroups = useMemo<SectionGroup[]>(() => {
    const items = reconciled.items;
    if (items.length === 0) return [];

    const distinctSections = new Set(items.map((it) => it.sectionId).filter(Boolean));
    if (distinctSections.size <= 1) {
      return [{ id: 'all', title: '', items }];
    }

    const sectionTitleById = new Map<string, string>(
      STANDARD_10PT_SECTIONS.map((s) => [s.id, s.title.split('—')[0].trim()])
    );

    const groups: SectionGroup[] = [];
    for (const item of items) {
      const secId = item.sectionId || 'other';
      const title = sectionTitleById.get(secId) || 'Câu hỏi khác';
      const last = groups[groups.length - 1];
      if (last && last.id === secId) {
        last.items.push(item);
      } else {
        groups.push({ id: secId, title, items: [item] });
      }
    }
    return groups;
  }, [reconciled.items]);

  const stimulusGroupCount = useMemo(() => {
    const ids = new Set<string>();
    for (const item of reconciled.items) {
      if (item.stimulusGroup?.id) ids.add(item.stimulusGroup.id);
    }
    return ids.size;
  }, [reconciled.items]);

  if (!isOpen) return null;

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#F8FAFC] border-r border-slate-200/90 select-none">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Mục lục câu hỏi
          </h2>
          <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
            {reconciled.items.length} câu
            {stimulusGroupCount > 0 ? ` · ${stimulusGroupCount} nhóm dữ kiện` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Đóng mục lục câu hỏi"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Non-destructive source exam change alert (teacher edit mode only) */}
      {!readOnly && (reconciled.sourceExamChanged || reconciled.orphanedAnnotations.length > 0) && (
        <div className="mx-3 mt-3 p-3 rounded-lg border border-amber-200 bg-amber-50/80 text-xs text-amber-900 space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <p className="font-medium">Đề gốc đã có cập nhật</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Các bài giải đã lưu vẫn được giữ nguyên theo mã câu hỏi ổn định.
              </p>
            </div>
          </div>

          {onSyncSourceSnapshot && reconciled.sourceExamChanged && (
            <button
              type="button"
              onClick={onSyncSourceSnapshot}
              disabled={isSyncingSnapshot}
              className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-amber-300 text-[11px] font-medium text-amber-900 hover:bg-amber-100/60 disabled:opacity-50 transition cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncingSnapshot ? 'animate-spin' : ''}`} />
              <span>Cập nhật mốc đối chiếu đề gốc</span>
            </button>
          )}

          {reconciled.orphanedAnnotations.length > 0 && (
            <div className="pt-1 border-t border-amber-200/80">
              <button
                type="button"
                onClick={() => setShowOrphaned((prev) => !prev)}
                className="w-full flex items-center justify-between text-[11px] font-medium text-amber-900 cursor-pointer"
              >
                <span className="tabular-nums">
                  {reconciled.orphanedAnnotations.length} bài giải của câu đã gỡ vẫn được bảo toàn
                </span>
                {showOrphaned ? (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
              {showOrphaned && (
                <ul className="mt-1.5 space-y-1 text-[11px] text-amber-800">
                  {reconciled.orphanedAnnotations.map((orphan) => (
                    <li
                      key={orphan.id}
                      className="px-2 py-1 rounded bg-white/80 border border-amber-200/70 truncate tabular-nums"
                    >
                      Mã {orphan.sourceQuestionId} · {orphan.strokeCount} nét
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Question List */}
      <nav aria-label="Danh sách câu hỏi" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {sectionGroups.map((group, groupIdx) => (
          <div key={`${group.id}_${groupIdx}`} className="space-y-1">
            {group.title && (
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </div>
            )}

            {group.items.map((item) => {
              const isActive = item.questionKey === activeQuestionKey;
              const ann = annotationsByKey[item.questionKey];
              const localStrokes = strokesByKey?.[item.questionKey];
              const strokeCount = localStrokes ? localStrokes.length : ann?.strokeCount || 0;
              const qSave = saveStatesByKey?.[item.questionKey];
              const snippet = buildStemSnippet(getQuestionStem(item.question));

              return (
                <button
                  key={item.questionKey}
                  type="button"
                  onClick={() => {
                    onSelectQuestion(item.questionKey);
                    onCloseMobile();
                  }}
                  aria-current={isActive ? 'true' : undefined}
                  className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/90'
                      : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tabular-nums">
                      Câu {item.displayNumber}
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      {item.stimulusGroup && (
                        <BookOpen
                          className="w-3 h-3 text-slate-400 shrink-0"
                          aria-label="Thuộc nhóm dữ kiện dùng chung"
                        />
                      )}
                      {!readOnly && qSave?.status === 'error' && (
                        <span className="text-red-600 font-medium">Lỗi lưu</span>
                      )}
                      {!readOnly && qSave?.status === 'unsaved' && (
                        <span className="text-amber-700">Chưa lưu</span>
                      )}
                      {strokeCount > 0 && (
                        <span className="tabular-nums text-slate-500">{strokeCount} nét</span>
                      )}
                    </div>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 truncate leading-snug">
                    {snippet}
                  </p>
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible rail */}
      <aside className="hidden lg:block w-64 shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile / tablet slide-over drawer */}
      <div className="lg:hidden fixed inset-0 z-40 flex">
        <div
          className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
        <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
          {sidebarContent}
        </aside>
      </div>
    </>
  );
};
