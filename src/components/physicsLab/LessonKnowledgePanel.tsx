import React, { useEffect } from 'react';
import { BookOpen, Calculator, ChevronRight, Lightbulb, X } from 'lucide-react';
import { MathRenderer } from '../common/MathRenderer';
import {
  findExperimentOrReservedById,
  KNTTCurriculumLesson,
  SPECIALIZED_LEARNING_TOPICS,
} from './physicsCatalog';
import { getKNTTLessonKnowledge } from './knttLessonKnowledge';

interface LessonKnowledgeContentProps {
  lesson: KNTTCurriculumLesson;
  onOpenLinkedEntry?: (entryId: string, lesson: KNTTCurriculumLesson) => void;
  showLinkedActions?: boolean;
}

/**
 * Clean, textbook-grade presentation of core KNTT physics concepts and key SI formulas.
 * Uses hairline dividers and structured typographic rhythm rather than nested card boxes.
 */
export const LessonKnowledgeContent: React.FC<LessonKnowledgeContentProps> = ({
  lesson,
  onOpenLinkedEntry,
  showLinkedActions = true,
}) => {
  const knowledge = getKNTTLessonKnowledge(lesson.id);

  if (!knowledge) {
    return (
      <div className="py-6 text-center text-xs text-slate-500">
        Chưa có dữ liệu tóm tắt kiến thức cho bài học này.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section 1: Core Concepts */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
          <div className="flex items-center gap-2 text-slate-900">
            <BookOpen className="w-4 h-4 text-sky-600 shrink-0" />
            <h4 className="text-sm font-semibold tracking-tight">Kiến thức cơ bản trọng tâm</h4>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {knowledge.coreConcepts.length} ý chính
          </span>
        </div>

        <ol className="space-y-2.5">
          {knowledge.coreConcepts.map((concept, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 text-[13px] sm:text-sm text-slate-700 leading-relaxed"
            >
              <span className="text-xs font-mono font-semibold text-sky-700 tabular-nums pt-0.5 shrink-0 w-5">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <div className="min-w-0 flex-1">
                <MathRenderer content={concept} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Section 2: Important Formulas */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
          <div className="flex items-center gap-2 text-slate-900">
            <Calculator className="w-4 h-4 text-sky-600 shrink-0" />
            <h4 className="text-sm font-semibold tracking-tight">
              Công thức quan trọng (SGK Kết nối tri thức)
            </h4>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {knowledge.importantFormulas.length > 0
              ? `${knowledge.importantFormulas.length} công thức`
              : 'Bài lí thuyết định tính'}
          </span>
        </div>

        {knowledge.importantFormulas.length === 0 ? (
          <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed">
            Bài học này tập trung vào khái niệm nền tảng, quy tắc thực hành và bản chất hiện tượng
            vật lí; không yêu cầu ghi nhớ công thức tính toán định lượng riêng.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/80 border border-slate-200 rounded-xl overflow-hidden bg-white">
            {knowledge.importantFormulas.map((formula, idx) => (
              <div
                key={idx}
                className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center hover:bg-slate-50/50 transition-colors"
              >
                {/* Left: Formula Name, Variable Legend & Notes */}
                <div className="md:col-span-7 space-y-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-[13px] sm:text-sm font-semibold text-slate-900">
                      <MathRenderer content={formula.name} />
                    </span>
                    {formula.unit && (
                      <span className="text-xs text-slate-500">
                        · Đơn vị: <MathRenderer content={formula.unit} />
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 leading-relaxed">
                    <MathRenderer content={formula.variables} />
                  </div>
                  {formula.note && (
                    <div className="text-xs text-sky-800/90 leading-relaxed pt-0.5">
                      Lưu ý: <MathRenderer content={formula.note} />
                    </div>
                  )}
                </div>

                {/* Right: KaTeX Display Equation */}
                <div className="md:col-span-5 flex md:justify-end">
                  <div className="w-full md:w-auto px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/90 text-slate-900 text-sm overflow-x-auto text-center">
                    <MathRenderer content={formula.latex} math />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: Quick Study & Exam Notes */}
      {knowledge.keyNotes && knowledge.keyNotes.length > 0 && (
        <section className="pt-4 border-t border-slate-200/80 space-y-2">
          <div className="flex items-center gap-2 text-slate-900">
            <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
            <h4 className="text-xs font-semibold text-slate-800">Ghi nhớ nhanh & Lưu ý áp dụng</h4>
          </div>
          <ul className="space-y-1.5">
            {knowledge.keyNotes.map((note, idx) => (
              <li
                key={idx}
                className="text-xs sm:text-[13px] text-slate-600 leading-relaxed pl-6"
              >
                <MathRenderer content={note} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Section 4: Linked Simulations / Specialized Topics */}
      {showLinkedActions && onOpenLinkedEntry && lesson.linkedExperimentIds.length > 0 && (
        <section className="pt-4 border-t border-slate-200/80 space-y-2.5">
          <div className="text-xs font-semibold text-slate-700">
            Thực hành ngay trên mô phỏng liên kết
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {lesson.linkedExperimentIds.map(linkedId => {
              const specTarget = SPECIALIZED_LEARNING_TOPICS.find(t => t.id === linkedId);
              if (specTarget) {
                return (
                  <button
                    key={linkedId}
                    type="button"
                    onClick={() => onOpenLinkedEntry(linkedId, lesson)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      Mở {specTarget.code}: {specTarget.titleVi}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                );
              }

              const expTarget = findExperimentOrReservedById(linkedId);
              if (!expTarget) return null;
              const isImpl = expTarget.implementationStatus === 'implemented';

              return (
                <button
                  key={linkedId}
                  type="button"
                  onClick={() => onOpenLinkedEntry(linkedId, lesson)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isImpl
                      ? 'bg-sky-600 hover:bg-sky-700 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  }`}
                >
                  <span>
                    {isImpl
                      ? `Mở TN #${expTarget.number}: ${expTarget.titleVi}`
                      : `Xem hồ sơ #${expTarget.number}: ${expTarget.titleVi}`}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

interface LessonKnowledgeModalProps {
  lesson: KNTTCurriculumLesson | null;
  onClose: () => void;
  onOpenLinkedEntry: (entryId: string, lesson: KNTTCurriculumLesson) => void;
}

export const LessonKnowledgeModal: React.FC<LessonKnowledgeModalProps> = ({
  lesson,
  onClose,
  onOpenLinkedEntry,
}) => {
  useEffect(() => {
    if (!lesson) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lesson, onClose]);

  if (!lesson) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-knowledge-modal-title"
    >
      <div
        className="bg-white rounded-xl max-w-3xl w-full max-h-[88vh] flex flex-col border border-slate-200 shadow-xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">Vật lí {lesson.grade}</span>
              <span aria-hidden="true">·</span>
              <span>
                {lesson.textbookType === 'MAIN' ? 'SGK Kết nối tri thức' : 'Chuyên đề học tập KNTT'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {lesson.chapterOrTopicCode}: {lesson.chapterOrTopicTitleVi}
              </span>
            </div>
            <h3
              id="lesson-knowledge-modal-title"
              className="text-base sm:text-lg font-bold text-slate-900 leading-snug"
            >
              {lesson.lessonNumberLabel}: {lesson.lessonTitleVi}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng kiến thức"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto flex-1">
          <LessonKnowledgeContent
            lesson={lesson}
            onOpenLinkedEntry={(entryId, ctxLesson) => {
              onClose();
              onOpenLinkedEntry(entryId, ctxLesson);
            }}
          />
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
