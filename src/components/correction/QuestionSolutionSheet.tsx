import React, { useState } from 'react';
import { AlertTriangle, BookOpen, ChevronDown, ChevronUp, Loader2, RefreshCw } from 'lucide-react';
import type {
  CorrectionResolvedQuestion,
  CorrectionToolSettings,
  CorrectionViewMode,
  HydratedQuestionAnnotation,
  InkStroke,
  PaperBackgroundStyle,
} from '../../types/correction';
import type { QuestionAutosaveState } from '../../utils/correctionAutosave';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { SharedStimulusCard } from '../common/SharedStimulusCard';
import {
  getOptionLabel,
  getOptionText,
  getQuestionStem,
  getQuestionType,
} from '../../utils/examStandard';
import {
  clampSolutionHeight,
  DEFAULT_SOLUTION_HEIGHT_PX,
  getReadOnlyTrueFalseStatements,
} from '../../utils/correctionWorkspace';
import { HandwritingCanvas } from './HandwritingCanvas';

interface QuestionSolutionSheetProps {
  item: CorrectionResolvedQuestion;
  annotation?: HydratedQuestionAnnotation;
  strokes: InkStroke[];
  paperStyle: PaperBackgroundStyle;
  toolSettings: CorrectionToolSettings;
  palmRejectionEnabled: boolean;
  lastStylusTimeRef: React.MutableRefObject<number | null>;
  spacePanActive: boolean;
  zoomLevel: number;
  viewMode: CorrectionViewMode;
  isActive?: boolean;
  saveState?: QuestionAutosaveState;
  onFocusQuestion?: (questionKey: string) => void;
  onCommitStrokes: (questionKey: string, nextStrokes: InkStroke[]) => void;
  onRetrySave?: (questionKey: string) => void;
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: 'Trắc nghiệm nhiều lựa chọn',
  multiple_choice: 'Trắc nghiệm nhiều đáp án',
  true_false: 'Trắc nghiệm Đúng / Sai',
  short_answer: 'Trả lời ngắn',
  fill_in_the_blank: 'Điền khuyết',
  numeric: 'Trả lời số',
  essay: 'Tự luận',
};

export const QuestionSolutionSheet: React.FC<QuestionSolutionSheetProps> = React.memo(
  ({
    item,
    annotation,
    strokes,
    paperStyle,
    toolSettings,
    palmRejectionEnabled,
    lastStylusTimeRef,
    spacePanActive,
    zoomLevel,
    viewMode,
    isActive = false,
    saveState,
    onFocusQuestion,
    onCommitStrokes,
    onRetrySave,
  }) => {
    const [showCollapsedStimulus, setShowCollapsedStimulus] = useState(false);

    const { question, displayNumber, stimulusGroup } = item;
    const qType = getQuestionType(question);
    const stem = getQuestionStem(question);
    const typeLabel = QUESTION_TYPE_LABELS[qType] || 'Câu hỏi';
    const pointsValue =
      typeof question.points === 'number' && Number.isFinite(question.points) && question.points > 0
        ? question.points
        : null;

    const hasQuestionDiagrams = Boolean(
      (question.diagrams && question.diagrams.length > 0) ||
        (question.images && question.images.length > 0)
    );

    const showFullStimulus = Boolean(
      stimulusGroup && (viewMode === 'focus' || item.isFirstInStimulusGroup)
    );
    const showCompactStimulusToggle = Boolean(
      stimulusGroup && viewMode === 'notebook' && !item.isFirstInStimulusGroup
    );

    // Fixed Phase B/C solution height (manual resizing & auto-expansion belong to Phase D)
    const areaHeightPx = clampSolutionHeight(
      annotation?.areaHeightPx ?? DEFAULT_SOLUTION_HEIGHT_PX
    );

    const effectivePaperStyle = annotation?.paperStyle || paperStyle;

    const options = Array.isArray(question.options) ? question.options : [];
    const hasLongOptions = options.some(
      (opt) =>
        getOptionText(opt).length > 70 ||
        Boolean(opt.diagrams && opt.diagrams.length > 0)
    );

    const stimulusRangeText =
      item.stimulusDisplayNumbers && item.stimulusDisplayNumbers.length > 0
        ? `Câu ${item.stimulusDisplayNumbers.join(', ')}`
        : null;

    const strokeCount = strokes.length;

    return (
      <article
        id={`correction-q-${item.annotationDocId}`}
        data-question-key={item.questionKey}
        onClick={() => onFocusQuestion?.(item.questionKey)}
        className={`w-full max-w-[900px] mx-auto bg-white rounded-xl border transition-colors ${
          isActive && viewMode === 'notebook'
            ? 'border-slate-300 shadow-[0_2px_10px_rgba(15,23,42,0.06)]'
            : 'border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
        }`}
      >
        {/* Shared Stimulus Block (Read-only, reuses existing SharedStimulusCard) */}
        {showFullStimulus && stimulusGroup && (
          <div className="px-6 sm:px-8 pt-6">
            <SharedStimulusCard
              group={stimulusGroup}
              questionPositionInGroup={item.stimulusPosition}
              totalQuestionsInGroup={item.stimulusTotal}
              displayQuestionNumbers={item.stimulusDisplayNumbers}
              collapsible={true}
              defaultExpanded={true}
            />
          </div>
        )}

        {showCompactStimulusToggle && stimulusGroup && (
          <div className="px-6 sm:px-8 pt-5">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCollapsedStimulus((prev) => !prev);
                }}
                className="w-full px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="font-medium truncate">
                    Dữ kiện dùng chung: {stimulusGroup.title}
                  </span>
                  {stimulusRangeText && (
                    <span className="text-slate-500 shrink-0">({stimulusRangeText})</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-500 shrink-0">
                  <span>{showCollapsedStimulus ? 'Thu gọn' : 'Xem lại'}</span>
                  {showCollapsedStimulus ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>
              {showCollapsedStimulus && (
                <div className="px-3.5 pb-3.5 pt-1">
                  <SharedStimulusCard
                    group={stimulusGroup}
                    questionPositionInGroup={item.stimulusPosition}
                    totalQuestionsInGroup={item.stimulusTotal}
                    displayQuestionNumbers={item.stimulusDisplayNumbers}
                    collapsible={false}
                    defaultExpanded={true}
                    compact={true}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Read-Only Source Question Block (NO answer keys displayed) */}
        <div className="px-6 sm:px-8 pt-6 pb-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h2 className="text-base font-semibold text-slate-900 tabular-nums">
                Câu {displayNumber}
              </h2>
              <span className="text-xs text-slate-500">·</span>
              <span className="text-xs text-slate-500">{typeLabel}</span>
              {pointsValue !== null && (
                <>
                  <span className="text-xs text-slate-500">·</span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {pointsValue} điểm
                  </span>
                </>
              )}
            </div>

            {item.sourceStemChanged && (
              <span className="text-[11px] text-amber-700">
                Nội dung đề gốc đã chỉnh sửa
              </span>
            )}
          </div>

          {/* Question Stem (LaTeX via existing MathRenderer) */}
          <div className="text-[15px] leading-relaxed text-slate-900">
            {stem ? (
              <MathRenderer content={stem} />
            ) : (
              <p className="text-slate-400 italic text-sm">(Câu hỏi không có văn bản đề bài)</p>
            )}
          </div>

          {/* Question Diagrams & Images (Read-only via existing DiagramRenderer) */}
          {hasQuestionDiagrams && (
            <div className="pt-1">
              <DiagramRenderer
                diagrams={question.diagrams}
                images={question.images}
                editable={false}
              />
            </div>
          )}

          {/* Question Type-Specific Read-Only Content (No answer keys leaked) */}
          {(qType === 'single_choice' || qType === 'multiple_choice') && options.length > 0 && (
            <div
              className={`grid gap-2.5 pt-1 ${
                hasLongOptions ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {options.map((opt, idx) => {
                const label = getOptionLabel(opt, idx, false);
                const text = getOptionText(opt);
                const hasOptionMedia = Boolean(opt.diagrams && opt.diagrams.length > 0);

                return (
                  <div
                    key={opt.id || `${item.questionKey}_opt_${idx}`}
                    className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200/80 bg-slate-50/40 text-sm text-slate-800"
                  >
                    <span className="font-semibold text-slate-700 shrink-0 tabular-nums">
                      {label}.
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      {text && <MathRenderer content={text} />}
                      {hasOptionMedia && (
                        <DiagramRenderer
                          diagrams={opt.diagrams}
                          editable={false}
                          variant="option"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {qType === 'true_false' && (
            <div className="space-y-2 pt-1">
              {getReadOnlyTrueFalseStatements(question.options).map((stmt, idx) => {
                const label = getOptionLabel(stmt, idx, true);
                const text = getOptionText(stmt);
                const hasStmtMedia = Boolean(stmt.diagrams && stmt.diagrams.length > 0);

                return (
                  <div
                    key={stmt.id || `${item.questionKey}_tf_${idx}`}
                    className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border border-slate-200/80 bg-slate-50/40 text-sm text-slate-800"
                  >
                    <span className="font-semibold text-slate-700 shrink-0">{label})</span>
                    <div className="min-w-0 flex-1 space-y-2">
                      {text ? (
                        <MathRenderer content={text} />
                      ) : (
                        <span className="text-slate-400 italic text-xs">
                          (Chưa có nội dung mệnh đề)
                        </span>
                      )}
                      {hasStmtMedia && (
                        <DiagramRenderer
                          diagrams={stmt.diagrams}
                          editable={false}
                          variant="option"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {(qType === 'short_answer' || qType === 'fill_in_the_blank' || qType === 'numeric') && (
            <p className="text-xs text-slate-500 pt-1">
              Câu hỏi trả lời ngắn — trình bày bài giải chi tiết ở vùng giấy bên dưới.
            </p>
          )}

          {qType === 'essay' && (
            <p className="text-xs text-slate-500 pt-1">
              Câu hỏi tự luận — trình bày bài giải chi tiết ở vùng giấy bên dưới.
            </p>
          )}
        </div>

        {/* Dedicated Independent Paper Solution Canvas */}
        <section
          aria-label={`Vùng bài giải câu ${displayNumber}`}
          data-solution-area-for={item.questionKey}
          data-annotation-doc-id={item.annotationDocId}
          className="relative border-t border-slate-200/90 bg-white rounded-b-xl"
        >
          {/* Quiet Paper Header Strip (non-intrusive, sits above canvas) */}
          <div className="px-6 sm:px-8 py-2 border-b border-slate-100 flex items-center justify-between gap-3 text-[11px] text-slate-400 select-none">
            <span className="font-medium text-slate-500">
              Bài giải · Câu {displayNumber}
            </span>

            <div className="flex items-center gap-2.5">
              {strokeCount > 0 && (
                <span className="tabular-nums text-slate-500">{strokeCount} nét</span>
              )}

              {saveState?.status === 'unsaved' && (
                <span className="text-amber-700 font-medium">Chưa lưu</span>
              )}
              {saveState?.status === 'saving' && (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Đang lưu</span>
                </span>
              )}
              {saveState?.status === 'saved' && (
                <span className="text-slate-400">Đã lưu</span>
              )}
              {saveState?.status === 'error' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRetrySave?.(item.questionKey);
                  }}
                  title={saveState.lastError || 'Lỗi lưu bài giải'}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 font-medium hover:bg-red-100 transition cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Lưu thất bại · Thử lại</span>
                </button>
              )}
            </div>
          </div>

          {annotation?.integrityStatus === 'incomplete_chunks' && (
            <div className="mx-6 sm:mx-8 mt-2.5 px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 text-[11px] text-amber-800 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                Một phần dữ liệu nét vẽ cũ không tải đủ ({annotation.missingChunkIndices?.length || 1} mảnh bị thiếu). Các nét còn lại vẫn được giữ nguyên.
              </span>
            </div>
          )}

          {/* Interactive Vector Ink Canvas */}
          <HandwritingCanvas
            questionKey={item.questionKey}
            strokes={strokes}
            areaHeightPx={areaHeightPx}
            paperStyle={effectivePaperStyle}
            toolSettings={toolSettings}
            palmRejectionEnabled={palmRejectionEnabled}
            lastStylusTimeRef={lastStylusTimeRef}
            spacePanActive={spacePanActive}
            zoomLevel={zoomLevel}
            onCommitStrokes={onCommitStrokes}
            onActivateQuestion={onFocusQuestion}
          />
        </section>
      </article>
    );
  }
);

QuestionSolutionSheet.displayName = 'QuestionSolutionSheet';
