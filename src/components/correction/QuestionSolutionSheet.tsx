import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  computeContentMaxY,
  getReadOnlyTrueFalseStatements,
  MAX_SOLUTION_HEIGHT_PX,
  MIN_SOLUTION_HEIGHT_PX,
} from '../../utils/correctionWorkspace';
import {
  computeManualResizeHeight,
  MANUAL_RESIZE_KEYBOARD_STEP_PX,
} from '../../utils/correctionResizing';
import { buildPaperPatternStyle, HandwritingCanvas } from './HandwritingCanvas';

interface QuestionSolutionSheetProps {
  item: CorrectionResolvedQuestion;
  annotation?: HydratedQuestionAnnotation;
  strokes: InkStroke[];
  areaHeightPx: number;
  paperStyle: PaperBackgroundStyle;
  toolSettings: CorrectionToolSettings;
  palmRejectionEnabled: boolean;
  autoExpandEnabled: boolean;
  lastStylusTimeRef: React.MutableRefObject<number | null>;
  spacePanActive: boolean;
  zoomLevel: number;
  viewMode: CorrectionViewMode;
  isActive?: boolean;
  readOnly?: boolean;
  saveState?: QuestionAutosaveState;
  onFocusQuestion?: (questionKey: string) => void;
  onCommitStrokes: (questionKey: string, nextStrokes: InkStroke[]) => void;
  onResizeHeight: (
    questionKey: string,
    nextHeightPx: number,
    options?: { commit?: boolean }
  ) => void;
  onAutoExpandHeight: (questionKey: string, nextHeightPx: number) => void;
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
    areaHeightPx: rawAreaHeightPx,
    paperStyle,
    toolSettings,
    palmRejectionEnabled,
    autoExpandEnabled,
    lastStylusTimeRef,
    spacePanActive,
    zoomLevel,
    viewMode,
    isActive = false,
    readOnly = false,
    saveState,
    onFocusQuestion,
    onCommitStrokes,
    onResizeHeight,
    onAutoExpandHeight,
    onRetrySave,
  }) => {
    const [showCollapsedStimulus, setShowCollapsedStimulus] = useState(false);
    const [isResizing, setIsResizing] = useState(false);
    const promptOverlayTopRef = useRef<HTMLDivElement | null>(null);
    const [measuredPromptTopHeight, setMeasuredPromptTopHeight] = useState<number>(0);

    const areaHeightPx = clampSolutionHeight(rawAreaHeightPx);
    const areaHeightRef = useRef<number>(areaHeightPx);
    areaHeightRef.current = areaHeightPx;
    const zoomLevelRef = useRef<number>(zoomLevel);
    zoomLevelRef.current = zoomLevel;

    // Continuously measure the question prompt + solution header block height so the unified
    // ink overlay aligns logical y=0 with the exact top edge of the ruled solution area
    // while allowing teachers to underline and highlight directly over the question prompt (y < 0).
    useEffect(() => {
      const el = promptOverlayTopRef.current;
      if (!el) return;
      const measure = () => {
        const next = Math.max(0, Math.round(el.offsetHeight));
        setMeasuredPromptTopHeight((prev) => (prev === next ? prev : next));
      };
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
      }
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }, [item.questionKey]);

    const resizeDragRef = useRef<{
      pointerId: number;
      startClientY: number;
      startHeightPx: number;
      latestHeightPx: number;
      changed: boolean;
      prevBodyUserSelect: string;
      prevBodyCursor: string;
    } | null>(null);

    const restoreBodyResizeStyles = useCallback(() => {
      const drag = resizeDragRef.current;
      if (!drag || typeof document === 'undefined') return;
      document.body.style.userSelect = drag.prevBodyUserSelect;
      document.body.style.cursor = drag.prevBodyCursor;
    }, []);

    useEffect(() => {
      return () => {
        restoreBodyResizeStyles();
        resizeDragRef.current = null;
      };
    }, [restoreBodyResizeStyles]);

    const handleResizePointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        onFocusQuestion?.(item.questionKey);

        const prevBodyUserSelect =
          typeof document !== 'undefined' ? document.body.style.userSelect : '';
        const prevBodyCursor =
          typeof document !== 'undefined' ? document.body.style.cursor : '';
        if (typeof document !== 'undefined') {
          document.body.style.userSelect = 'none';
          document.body.style.cursor = 'ns-resize';
        }

        const startHeight = areaHeightRef.current;
        resizeDragRef.current = {
          pointerId: e.pointerId,
          startClientY: e.clientY,
          startHeightPx: startHeight,
          latestHeightPx: startHeight,
          changed: false,
          prevBodyUserSelect,
          prevBodyCursor,
        };
        setIsResizing(true);

        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic test events
        }
      },
      [item.questionKey, onFocusQuestion]
    );

    const handleResizePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const drag = resizeDragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();

        const nextHeight = computeManualResizeHeight(
          drag.startHeightPx,
          drag.startClientY,
          e.clientY,
          zoomLevelRef.current
        );
        if (nextHeight !== drag.latestHeightPx) {
          drag.latestHeightPx = nextHeight;
          drag.changed = drag.changed || nextHeight !== drag.startHeightPx;
          onResizeHeight(item.questionKey, nextHeight, { commit: false });
        }
      },
      [item.questionKey, onResizeHeight]
    );

    const finishResizeDrag = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const drag = resizeDragRef.current;
        if (!drag || drag.pointerId !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();

        try {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release capture errors
        }

        const finalHeight = computeManualResizeHeight(
          drag.startHeightPx,
          drag.startClientY,
          e.clientY,
          zoomLevelRef.current
        );
        const didChange = drag.changed || finalHeight !== drag.startHeightPx;

        restoreBodyResizeStyles();
        resizeDragRef.current = null;
        setIsResizing(false);

        if (didChange) {
          onResizeHeight(item.questionKey, finalHeight, { commit: true });
        }
      },
      [item.questionKey, onResizeHeight, restoreBodyResizeStyles]
    );

    const handleResizeKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLDivElement>) => {
        const step = e.shiftKey
          ? MANUAL_RESIZE_KEYBOARD_STEP_PX * 4
          : MANUAL_RESIZE_KEYBOARD_STEP_PX;
        let targetHeight: number | null = null;
        if (e.key === 'ArrowDown' || e.key === 'PageDown') {
          targetHeight = clampSolutionHeight(areaHeightRef.current + step);
        } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
          targetHeight = clampSolutionHeight(areaHeightRef.current - step);
        } else if (e.key === 'Home') {
          targetHeight = MIN_SOLUTION_HEIGHT_PX;
        }
        if (targetHeight !== null && targetHeight !== areaHeightRef.current) {
          e.preventDefault();
          e.stopPropagation();
          onResizeHeight(item.questionKey, targetHeight, { commit: true });
        }
      },
      [item.questionKey, onResizeHeight]
    );

    const localContentMaxY = useMemo(() => computeContentMaxY(strokes, 0), [strokes]);
    const hasHiddenStrokesBelow = localContentMaxY > areaHeightPx + 4;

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

    // Always honor the workspace's active paperStyle so toggling ruled/grid/dot/blank
    // immediately updates every sheet without legacy saved 'blank' annotations shadowing it.
    const effectivePaperStyle = paperStyle;
    const paperPatternStyle = useMemo(
      () => buildPaperPatternStyle(effectivePaperStyle),
      [effectivePaperStyle]
    );
    const clampedPromptOverlayHeightPx = Math.min(1950, Math.max(0, measuredPromptTopHeight));
    const overlayAnchorTopPx = Math.max(0, measuredPromptTopHeight - clampedPromptOverlayHeightPx);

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

        {/* Unified Prompt + Solution Area Overlay Wrapper (allows underlining/highlighting directly on prompt) */}
        <div className="relative">
          <div ref={promptOverlayTopRef}>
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

            {/* Dedicated Paper Header Strip (sits immediately above ruled writing area) */}
            <div className="border-t border-slate-200/90 px-6 sm:px-8 py-2 border-b border-b-slate-100 flex items-center justify-between gap-3 text-[11px] text-slate-400 select-none bg-slate-50/40">
              <span className="font-medium text-slate-500">
                Bài giải · Câu {displayNumber}
                {!readOnly && (
                  <span className="hidden sm:inline font-normal text-slate-400">
                    {' '}
                    · Có thể gạch chân trực tiếp lên đề bài
                  </span>
                )}
              </span>

              <div className="relative z-20 flex items-center gap-2.5">
                {strokeCount > 0 && (
                  <span className="tabular-nums text-slate-500">{strokeCount} nét</span>
                )}

                {!readOnly && saveState?.status === 'unsaved' && (
                  <span className="text-amber-700 font-medium">Chưa lưu</span>
                )}
                {!readOnly && saveState?.status === 'saving' && (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Đang lưu</span>
                  </span>
                )}
                {!readOnly && saveState?.status === 'saved' && (
                  <span className="text-slate-400">Đã lưu</span>
                )}
                {!readOnly && saveState?.status === 'error' && (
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
          </div>

          {/* Dedicated Ruled / Grid / Dot Solution Paper Area (logical y = 0 starts here) */}
          <section
            aria-label={`Vùng bài giải câu ${displayNumber}`}
            data-solution-area-for={item.questionKey}
            data-annotation-doc-id={item.annotationDocId}
            style={{
              height: `${areaHeightPx}px`,
              ...paperPatternStyle,
            }}
            className={`relative w-full bg-white ${readOnly ? 'rounded-b-xl' : ''}`}
          />

          {/* Unified Interactive / Read-Only Vector Ink Layer spanning Prompt (y < 0) + Solution Area (y >= 0) */}
          <div
            style={{ top: `${overlayAnchorTopPx}px` }}
            className="absolute inset-x-0 z-10 pointer-events-none"
          >
            <HandwritingCanvas
              questionKey={item.questionKey}
              strokes={strokes}
              areaHeightPx={areaHeightPx}
              topOffsetPx={clampedPromptOverlayHeightPx}
              overlayMode={true}
              readOnly={readOnly}
              paperStyle={effectivePaperStyle}
              toolSettings={toolSettings}
              palmRejectionEnabled={palmRejectionEnabled}
              autoExpandEnabled={autoExpandEnabled}
              lastStylusTimeRef={lastStylusTimeRef}
              spacePanActive={spacePanActive}
              zoomLevel={zoomLevel}
              onAutoExpandHeight={onAutoExpandHeight}
              onCommitStrokes={onCommitStrokes}
              onActivateQuestion={onFocusQuestion}
            />
          </div>
        </div>

        {/* Independent Bottom Edge Resize Handle (Teacher edit mode only) */}
        {!readOnly && (
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label={`Kéo để thay đổi chiều cao vùng viết câu ${displayNumber}`}
            aria-valuemin={MIN_SOLUTION_HEIGHT_PX}
            aria-valuemax={MAX_SOLUTION_HEIGHT_PX}
            aria-valuenow={areaHeightPx}
            tabIndex={0}
            data-resize-handle={item.questionKey}
            title="Kéo lên hoặc xuống để thay đổi chiều cao vùng viết"
            onPointerDown={handleResizePointerDown}
            onPointerMove={handleResizePointerMove}
            onPointerUp={finishResizeDrag}
            onPointerCancel={finishResizeDrag}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleResizeKeyDown}
            style={{ touchAction: 'none' }}
            className={`group relative h-7 w-full rounded-b-xl border-t flex items-center justify-center cursor-ns-resize select-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 ${
              isResizing
                ? 'border-blue-300 bg-blue-50/70'
                : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100/80'
            }`}
          >
            {/* Subtle centered drag grip pill */}
            <span
              aria-hidden="true"
              className={`h-1 rounded-full transition-all ${
                isResizing
                  ? 'w-14 bg-blue-500'
                  : 'w-10 bg-slate-300 group-hover:w-12 group-hover:bg-slate-400'
              }`}
            />

            {/* Unobtrusive height readout on hover/drag & hidden-content cue */}
            <div className="pointer-events-none absolute inset-x-4 sm:inset-x-6 flex items-center justify-between text-[10px] tabular-nums">
              <span
                className={`transition-opacity ${
                  isResizing
                    ? 'opacity-100 text-blue-700 font-medium'
                    : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 text-slate-400'
                }`}
              >
                {areaHeightPx} px
                {areaHeightPx >= MAX_SOLUTION_HEIGHT_PX ? ' · Tối đa' : ''}
              </span>

              {hasHiddenStrokesBelow ? (
                <span className="text-amber-700/90 font-medium">
                  Có nét vẽ phía dưới · Kéo xuống để xem
                </span>
              ) : (
                <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 text-slate-400 transition-opacity hidden sm:inline">
                  Kéo để chỉnh chiều cao
                </span>
              )}
            </div>
          </div>
        )}
      </article>
    );
  }
);

QuestionSolutionSheet.displayName = 'QuestionSolutionSheet';
