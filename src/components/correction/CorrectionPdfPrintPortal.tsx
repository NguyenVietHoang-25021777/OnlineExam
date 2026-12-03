import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import type { QuestionDiagram } from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { buildEffectiveDiagrams, DiagramRenderer } from '../common/DiagramRenderer';
import { SharedStimulusCard } from '../common/SharedStimulusCard';
import { getAuthenticatedFileUrl } from '../../services/dbService';
import {
  getOptionLabel,
  getOptionText,
  getQuestionStem,
  getQuestionType,
} from '../../utils/examStandard';
import {
  CORRECTION_LOGICAL_SHEET_WIDTH,
  getReadOnlyTrueFalseStatements,
} from '../../utils/correctionWorkspace';
import { serializeInkSliceToSvg } from '../../utils/inkSvgSerializer';
import {
  type CorrectionPdfExportConfig,
  type ExportImageAssetDescriptor,
  getA4PageGeometry,
  type MeasuredExportQuestion,
  type PaginatedBlock,
  type PaginatedExportDocument,
  paginateExportDocument,
  PDF_IMAGE_PRELOAD_TIMEOUT_MS,
  preloadExportAssets,
  type PreparedExportQuestion,
} from '../../utils/correctionPdfExport';

export const PDF_PRINT_PORTAL_ROOT_ID = 'smartexam-pdf-print-root';
const DYNAMIC_PAGE_STYLE_ID = 'smartexam-pdf-page-style';

const QUESTION_TYPE_LABELS: Record<string, string> = {
  single_choice: 'Trắc nghiệm nhiều lựa chọn',
  multiple_choice: 'Trắc nghiệm nhiều đáp án',
  true_false: 'Trắc nghiệm Đúng / Sai',
  short_answer: 'Trả lời ngắn',
  fill_in_the_blank: 'Điền khuyết',
  numeric: 'Trả lời số',
  essay: 'Tự luận',
};

export interface CorrectionPdfPrintPortalProps {
  config: CorrectionPdfExportConfig;
  preparedQuestions: readonly PreparedExportQuestion[];
  subjectName?: string;
  callerUid?: string;
  onComplete: () => void;
  onError?: (message: string) => void;
}

function collectExportImageAssets(
  preparedQuestions: readonly PreparedExportQuestion[],
  includeOriginalQuestions: boolean
): ExportImageAssetDescriptor[] {
  if (!includeOriginalQuestions) return [];
  const assets: ExportImageAssetDescriptor[] = [];
  const seenKeys = new Set<string>();

  const pushDiagramList = (diagrams?: QuestionDiagram[], images?: string[]) => {
    const effective = buildEffectiveDiagrams(diagrams, images);
    for (const diag of effective) {
      if (diag.status !== 'rendered' || !diag.imageUrl) continue;
      const key = diag.storagePath || diag.imageUrl;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      assets.push({
        assetKey: key,
        url: diag.imageUrl,
        storagePath: diag.storagePath,
      });
    }
  };

  for (const pq of preparedQuestions) {
    if (pq.renderFullStimulus && pq.item.stimulusGroup) {
      pushDiagramList(pq.item.stimulusGroup.diagrams, pq.item.stimulusGroup.images);
    }
    pushDiagramList(pq.item.question.diagrams, pq.item.question.images);
    if (Array.isArray(pq.item.question.options)) {
      for (const opt of pq.item.question.options) {
        pushDiagramList(opt.diagrams);
      }
    }
  }

  return assets;
}

function browserLoadImage(
  url: string,
  timeoutMs: number
): Promise<'loaded' | 'error' | 'timeout'> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve('loaded');
      return;
    }
    let settled = false;
    const img = new Image();
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      img.onload = null;
      img.onerror = null;
      resolve('timeout');
    }, timeoutMs);

    const finish = (outcome: 'loaded' | 'error') => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(outcome);
    };

    img.onload = () => {
      if (img.naturalWidth > 0 || url.startsWith('data:image/svg+xml')) {
        finish('loaded');
      } else {
        finish('error');
      }
    };
    img.onerror = () => finish('error');
    img.decoding = 'sync';
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      finish('loaded');
    }
  });
}

function formatExportDateVi(): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return '';
  }
}

interface QuestionContentBlocksProps {
  pq: PreparedExportQuestion;
  resolvedUrlOverrides: Readonly<Record<string, string>>;
}

const PrintCompactStimulusRef: React.FC<{ pq: PreparedExportQuestion }> = ({ pq }) => {
  if (!pq.item.stimulusGroup) return null;
  return (
    <div className="mb-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-600">
      <span className="font-semibold text-slate-700">
        Dữ kiện dùng chung: {pq.item.stimulusGroup.title}
      </span>
      {pq.firstExportedStimulusDisplayNumber !== undefined && (
        <span> · Xem chi tiết tại Câu {pq.firstExportedStimulusDisplayNumber}</span>
      )}
    </div>
  );
};

const PrintQuestionStemBlock: React.FC<{ pq: PreparedExportQuestion }> = ({ pq }) => {
  const { question, displayNumber } = pq.item;
  const qType = getQuestionType(question);
  const stem = getQuestionStem(question);
  const typeLabel = QUESTION_TYPE_LABELS[qType] || 'Câu hỏi';
  const pointsValue =
    typeof question.points === 'number' && Number.isFinite(question.points) && question.points > 0
      ? question.points
      : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-b border-slate-200/80 pb-1">
        <h3 className="text-[14px] font-bold text-slate-900 tabular-nums">
          Câu {displayNumber}
        </h3>
        <span className="text-[11px] text-slate-400">·</span>
        <span className="text-[11px] text-slate-600">{typeLabel}</span>
        {pointsValue !== null && (
          <>
            <span className="text-[11px] text-slate-400">·</span>
            <span className="text-[11px] text-slate-600 tabular-nums">{pointsValue} điểm</span>
          </>
        )}
      </div>

      <div className="text-[13.5px] leading-relaxed text-slate-900">
        {stem ? (
          <MathRenderer content={stem} />
        ) : (
          <span className="text-slate-400 italic text-xs">(Câu hỏi không có văn bản đề bài)</span>
        )}
      </div>
    </div>
  );
};

const PrintQuestionDiagramsBlock: React.FC<QuestionContentBlocksProps> = ({
  pq,
  resolvedUrlOverrides,
}) => {
  const { question } = pq.item;
  const hasDiagrams = Boolean(
    (question.diagrams && question.diagrams.length > 0) ||
      (question.images && question.images.length > 0)
  );
  if (!hasDiagrams) return null;

  return (
    <div className="pt-2">
      <DiagramRenderer
        diagrams={question.diagrams}
        images={question.images}
        editable={false}
        compact={true}
        printMode={true}
        resolvedUrlOverrides={resolvedUrlOverrides}
      />
    </div>
  );
};

const PrintQuestionOptionsBlock: React.FC<QuestionContentBlocksProps> = ({
  pq,
  resolvedUrlOverrides,
}) => {
  const { question } = pq.item;
  const qType = getQuestionType(question);
  const options = Array.isArray(question.options) ? question.options : [];

  if ((qType === 'single_choice' || qType === 'multiple_choice') && options.length > 0) {
    const hasLongOptions = options.some(
      (opt) =>
        getOptionText(opt).length > 64 || Boolean(opt.diagrams && opt.diagrams.length > 0)
    );
    return (
      <div className={`grid gap-2 pt-2 ${hasLongOptions ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {options.map((opt, idx) => {
          const label = getOptionLabel(opt, idx, false);
          const text = getOptionText(opt);
          const hasOptionMedia = Boolean(opt.diagrams && opt.diagrams.length > 0);
          return (
            <div
              key={opt.id || `${pq.questionKey}_opt_${idx}`}
              className="flex items-start gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/40 text-[12.5px] text-slate-800"
            >
              <span className="font-semibold text-slate-800 shrink-0 tabular-nums">{label}.</span>
              <div className="min-w-0 flex-1 space-y-1.5">
                {text && <MathRenderer content={text} />}
                {hasOptionMedia && (
                  <DiagramRenderer
                    diagrams={opt.diagrams}
                    editable={false}
                    variant="option"
                    printMode={true}
                    resolvedUrlOverrides={resolvedUrlOverrides}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (qType === 'true_false') {
    return (
      <div className="space-y-1.5 pt-2">
        {getReadOnlyTrueFalseStatements(question.options).map((stmt, idx) => {
          const label = getOptionLabel(stmt, idx, true);
          const text = getOptionText(stmt);
          const hasStmtMedia = Boolean(stmt.diagrams && stmt.diagrams.length > 0);
          return (
            <div
              key={stmt.id || `${pq.questionKey}_tf_${idx}`}
              className="flex items-start gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/40 text-[12.5px] text-slate-800"
            >
              <span className="font-semibold text-slate-800 shrink-0">{label})</span>
              <div className="min-w-0 flex-1 space-y-1.5">
                {text ? (
                  <MathRenderer content={text} />
                ) : (
                  <span className="text-slate-400 italic text-xs">(Chưa có nội dung mệnh đề)</span>
                )}
                {hasStmtMedia && (
                  <DiagramRenderer
                    diagrams={stmt.diagrams}
                    editable={false}
                    variant="option"
                    printMode={true}
                    resolvedUrlOverrides={resolvedUrlOverrides}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return null;
};

/**
 * Top-Level React Print Portal (`#smartexam-pdf-print-root`) implementing:
 * - Asset & KaTeX font preloading with signed-URL refresh and bounded timeouts
 * - Pass 1: Off-screen DOM measurement using actual MathRenderer, DiagramRenderer, SharedStimulusCard
 * - Pass 2: Deterministic multi-page A4 assembly with foreground vector SVG ink slices
 * - Native `window.print()` lifecycle and guaranteed cleanup on completion, cancel, or unmount.
 */
export const CorrectionPdfPrintPortal: React.FC<CorrectionPdfPrintPortalProps> = ({
  config,
  preparedQuestions,
  subjectName,
  callerUid,
  onComplete,
  onError,
}) => {
  const [phase, setPhase] = useState<'preloading' | 'measuring' | 'printing'>('preloading');
  const [resolvedUrlOverrides, setResolvedUrlOverrides] = useState<Record<string, string>>({});
  const [paginatedDoc, setPaginatedDoc] = useState<PaginatedExportDocument | null>(null);

  const measureStageRef = useRef<HTMLDivElement | null>(null);
  const cancelledRef = useRef(false);
  const cleanupDoneRef = useRef(false);
  const originalTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : ''
  );

  const geometry = useMemo(
    () => getA4PageGeometry(config.orientation, config.includePageNumbers),
    [config.orientation, config.includePageNumbers]
  );

  const preparedByKey = useMemo(() => {
    const map = new Map<string, PreparedExportQuestion>();
    for (const pq of preparedQuestions) {
      map.set(pq.questionKey, pq);
    }
    return map;
  }, [preparedQuestions]);

  const exportDateLabel = useMemo(() => formatExportDateVi(), []);

  // Ensure stable portal container attached directly under document.body
  const portalHost = useMemo(() => {
    if (typeof document === 'undefined') return null;
    let existing = document.getElementById(PDF_PRINT_PORTAL_ROOT_ID);
    if (!existing) {
      existing = document.createElement('div');
      existing.id = PDF_PRINT_PORTAL_ROOT_ID;
      document.body.appendChild(existing);
    }
    return existing;
  }, []);

  const cleanupPrintEnvironment = useCallback(() => {
    if (cleanupDoneRef.current) return;
    cleanupDoneRef.current = true;
    if (typeof document !== 'undefined') {
      const styleEl = document.getElementById(DYNAMIC_PAGE_STYLE_ID);
      if (styleEl && styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl);
      }
      if (originalTitleRef.current) {
        document.title = originalTitleRef.current;
      }
      const host = document.getElementById(PDF_PRINT_PORTAL_ROOT_ID);
      if (host && host.parentNode && host.childNodes.length === 0) {
        host.parentNode.removeChild(host);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupPrintEnvironment();
      if (typeof document !== 'undefined') {
        const host = document.getElementById(PDF_PRINT_PORTAL_ROOT_ID);
        if (host && host.parentNode) {
          host.parentNode.removeChild(host);
        }
      }
    };
  }, [cleanupPrintEnvironment]);

  // Step 1: Preload fonts and all printable diagram images with signed-URL refresh
  useEffect(() => {
    let active = true;
    cancelledRef.current = false;

    const runPreload = async () => {
      try {
        const assets = collectExportImageAssets(
          preparedQuestions,
          config.includeOriginalQuestions
        );
        const fontsReadyPromise =
          typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready
            ? document.fonts.ready
            : Promise.resolve();

        const readiness = await preloadExportAssets({
          assets,
          timeoutMs: PDF_IMAGE_PRELOAD_TIMEOUT_MS,
          fontsReadyPromise,
          loadImage: browserLoadImage,
          refreshSignedUrl: async (storagePath) => {
            const fresh = await getAuthenticatedFileUrl(storagePath, callerUid, 'teacher');
            return fresh || null;
          },
        });

        if (!active || cancelledRef.current) return;
        setResolvedUrlOverrides(readiness.resolvedUrlsByAssetKey);
        setPhase('measuring');
      } catch (err) {
        if (!active || cancelledRef.current) return;
        cleanupPrintEnvironment();
        onError?.(
          err instanceof Error
            ? err.message
            : 'Không thể chuẩn bị tài nguyên trang in. Vui lòng thử lại.'
        );
        onComplete();
      }
    };

    void runPreload();
    return () => {
      active = false;
    };
  }, [preparedQuestions, config.includeOriginalQuestions, callerUid, cleanupPrintEnvironment, onComplete, onError]);

  // Step 2: Pass-1 Off-Screen DOM Measurement -> Pass-2 Deterministic Pagination
  useLayoutEffect(() => {
    if (phase !== 'measuring') return;
    let cancelled = false;
    let raf1: number | null = null;
    let raf2: number | null = null;

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (cancelled || cancelledRef.current) return;
        const stage = measureStageRef.current;
        if (!stage) {
          cleanupPrintEnvironment();
          onComplete();
          return;
        }

        const headerEl = stage.querySelector('[data-measure-header="true"]') as HTMLElement | null;
        const documentHeaderHeightPx = headerEl
          ? Math.ceil(headerEl.getBoundingClientRect().height)
          : 0;

        const measuredQuestions: MeasuredExportQuestion[] = preparedQuestions.map((pq) => {
          const getH = (selector: string) => {
            const el = stage.querySelector(selector) as HTMLElement | null;
            return el ? Math.ceil(el.getBoundingClientRect().height) : 0;
          };
          const qAttr = CSS.escape ? CSS.escape(pq.questionKey) : pq.questionKey.replace(/"/g, '\\"');
          return {
            prepared: pq,
            stimulusHeightPx: pq.renderFullStimulus
              ? getH(`[data-measure-stimulus="${qAttr}"]`)
              : 0,
            compactStimulusRefHeightPx: pq.renderCompactStimulusRef
              ? getH(`[data-measure-compact-stim="${qAttr}"]`)
              : 0,
            questionStemHeightPx: config.includeOriginalQuestions
              ? getH(`[data-measure-stem="${qAttr}"]`)
              : 0,
            questionDiagramsHeightPx: config.includeOriginalQuestions
              ? getH(`[data-measure-diagrams="${qAttr}"]`)
              : 0,
            questionOptionsHeightPx: config.includeOriginalQuestions
              ? getH(`[data-measure-options="${qAttr}"]`)
              : 0,
          };
        });

        const doc = paginateExportDocument({
          geometry,
          config,
          documentHeaderHeightPx,
          measuredQuestions,
        });

        if (doc.totalPages === 0) {
          cleanupPrintEnvironment();
          onError?.('Không có nội dung phù hợp để xuất PDF.');
          onComplete();
          return;
        }

        setPaginatedDoc(doc);
        setPhase('printing');
      });
    });

    return () => {
      cancelled = true;
      if (raf1 !== null) cancelAnimationFrame(raf1);
      if (raf2 !== null) cancelAnimationFrame(raf2);
    };
  }, [phase, preparedQuestions, geometry, config, cleanupPrintEnvironment, onComplete, onError]);

  // Step 3: Inject dynamic @page rule, yield for paint, invoke window.print(), and clean up
  useEffect(() => {
    if (phase !== 'printing' || !paginatedDoc) return;

    let finished = false;
    let raf1: number | null = null;
    let raf2: number | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const finalize = () => {
      if (finished) return;
      finished = true;
      window.removeEventListener('afterprint', finalize);
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      cleanupPrintEnvironment();
      onComplete();
    };

    // Inject orientation-exact @page CSS
    if (typeof document !== 'undefined') {
      const existing = document.getElementById(DYNAMIC_PAGE_STYLE_ID);
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      const styleEl = document.createElement('style');
      styleEl.id = DYNAMIC_PAGE_STYLE_ID;
      styleEl.textContent = `@page { size: A4 ${config.orientation}; margin: 0; }`;
      document.head.appendChild(styleEl);

      // Suggest clean PDF filename via temporary document.title (always restored on cleanup)
      const safeTitle = config.documentTitle.trim();
      if (safeTitle) {
        document.title = safeTitle;
      }
    }

    window.addEventListener('afterprint', finalize);

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (cancelledRef.current || finished) return;
        try {
          window.print();
        } catch {
          finalize();
          return;
        }
        // Fallback for browsers where afterprint does not fire reliably after synchronous print() return
        fallbackTimer = setTimeout(finalize, 600);
      });
    });

    return () => {
      if (raf1 !== null) cancelAnimationFrame(raf1);
      if (raf2 !== null) cancelAnimationFrame(raf2);
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      window.removeEventListener('afterprint', finalize);
    };
  }, [phase, paginatedDoc, config.orientation, config.documentTitle, cleanupPrintEnvironment, onComplete]);

  if (!portalHost) return null;

  const renderDocumentHeader = () => {
    const titleText = config.documentTitle.trim();
    if (!titleText && !subjectName) return null;
    return (
      <header className="pb-3 border-b-2 border-slate-900">
        {titleText && (
          <h1 className="text-[18px] font-bold text-slate-900 leading-snug">{titleText}</h1>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600 tabular-nums">
          {subjectName && <span>Môn: {subjectName}</span>}
          <span>Số câu xuất: {preparedQuestions.length}</span>
          {exportDateLabel && <span>Ngày xuất: {exportDateLabel}</span>}
        </div>
      </header>
    );
  };

  const renderPaginatedBlock = (block: PaginatedBlock, idx: number) => {
    if (block.kind === 'document_header') {
      return (
        <div key={`hdr_${idx}`} className="mb-3">
          {renderDocumentHeader()}
        </div>
      );
    }

    const pq = preparedByKey.get(block.questionKey);
    if (!pq) return null;

    if (block.kind === 'shared_stimulus' && pq.item.stimulusGroup) {
      return (
        <div
          key={`stim_${pq.questionKey}_${idx}`}
          className="mb-3"
          style={
            block.constrainedMaxHeightPx
              ? { maxHeight: `${block.constrainedMaxHeightPx}px`, overflow: 'hidden' }
              : undefined
          }
        >
          <SharedStimulusCard
            group={pq.item.stimulusGroup}
            displayQuestionNumbers={pq.item.stimulusDisplayNumbers}
            collapsible={false}
            defaultExpanded={true}
            compact={true}
            printMode={true}
            resolvedUrlOverrides={resolvedUrlOverrides}
          />
        </div>
      );
    }

    if (block.kind === 'question_stem_group') {
      return (
        <div
          key={`stem_${pq.questionKey}_${idx}`}
          className="mb-2"
          style={
            block.constrainedMaxHeightPx
              ? { maxHeight: `${block.constrainedMaxHeightPx}px`, overflow: 'hidden' }
              : undefined
          }
        >
          {block.includeCompactStimulusRef && <PrintCompactStimulusRef pq={pq} />}
          <PrintQuestionStemBlock pq={pq} />
          {block.includeDiagrams && (
            <PrintQuestionDiagramsBlock pq={pq} resolvedUrlOverrides={resolvedUrlOverrides} />
          )}
          {block.includeOptions && (
            <PrintQuestionOptionsBlock pq={pq} resolvedUrlOverrides={resolvedUrlOverrides} />
          )}
        </div>
      );
    }

    if (block.kind === 'question_diagrams') {
      return (
        <div
          key={`diag_${pq.questionKey}_${idx}`}
          className="mb-2"
          style={
            block.constrainedMaxHeightPx
              ? { maxHeight: `${block.constrainedMaxHeightPx}px`, overflow: 'hidden' }
              : undefined
          }
        >
          <PrintQuestionDiagramsBlock pq={pq} resolvedUrlOverrides={resolvedUrlOverrides} />
        </div>
      );
    }

    if (block.kind === 'question_options') {
      return (
        <div
          key={`opt_${pq.questionKey}_${idx}`}
          className="mb-2"
          style={
            block.constrainedMaxHeightPx
              ? { maxHeight: `${block.constrainedMaxHeightPx}px`, overflow: 'hidden' }
              : undefined
          }
        >
          <PrintQuestionOptionsBlock pq={pq} resolvedUrlOverrides={resolvedUrlOverrides} />
        </div>
      );
    }

    if (block.kind === 'solution_slice') {
      const serialized = serializeInkSliceToSvg(block.slice.strokes, {
        sliceUid: block.slice.sliceUid,
        yStart: block.slice.yStart,
        sliceHeight: block.slice.sliceHeight,
        logicalWidth: CORRECTION_LOGICAL_SHEET_WIDTH,
        paperStyle: block.paperStyle,
        ariaLabel: `Bài giải viết tay Câu ${block.displayNumber}`,
      });

      const headerLabel = block.slice.isContinuation
        ? `Bài giải · Câu ${block.displayNumber} (tiếp theo)`
        : config.includeOriginalQuestions
        ? `Bài giải · Câu ${block.displayNumber}`
        : `Câu ${block.displayNumber} · Bài giải viết tay`;

      return (
        <section
          key={`sol_${block.slice.sliceUid}`}
          className="mb-3 mx-auto border border-slate-200 rounded-lg overflow-hidden bg-white"
          style={{ width: `${geometry.inkPrintWidthPx}px` }}
        >
          <div
            className="px-3 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between text-[11px] text-slate-600"
            style={{ height: `${block.headerHeightPx}px` }}
          >
            <span className="font-semibold text-slate-700">{headerLabel}</span>
            {!block.slice.isContinuation && block.totalQuestionStrokeCount > 0 && (
              <span className="text-[10px] text-slate-400 tabular-nums">
                {block.totalQuestionStrokeCount} nét
              </span>
            )}
          </div>

          <div
            style={{
              width: `${geometry.inkPrintWidthPx}px`,
              height: `${block.slice.printedHeightPx}px`,
              overflow: 'hidden',
            }}
            dangerouslySetInnerHTML={{ __html: serialized.svgMarkup }}
          />
        </section>
      );
    }

    return null;
  };

  return createPortal(
    <>
      {/* Non-printing preparing overlay so teacher gets responsive feedback */}
      {phase !== 'printing' && (
        <div
          data-pdf-progress-overlay="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 backdrop-blur-[1px]"
        >
          <div className="px-5 py-4 rounded-xl bg-white border border-slate-200 shadow-xl flex items-center gap-3 text-xs text-slate-800">
            <Loader2 className="w-4 h-4 animate-spin text-slate-900 shrink-0" />
            <div>
              <p className="font-semibold">Đang chuẩn bị trang in…</p>
              <p className="text-[11px] text-slate-500">
                {phase === 'preloading'
                  ? 'Đang tải phông công thức và hình ảnh minh họa'
                  : 'Đang đo bố cục và phân trang A4 vector'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                cancelledRef.current = true;
                cleanupPrintEnvironment();
                onComplete();
              }}
              className="ml-2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Hủy chuẩn bị in"
              aria-label="Hủy chuẩn bị in"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Pass 1: Off-screen layout-measurable staging container (never display:none, hidden in @media print) */}
      {phase === 'measuring' && (
        <div
          ref={measureStageRef}
          data-pdf-measure-stage="true"
          style={{ width: `${geometry.contentWidthPx}px` }}
        >
          <div data-measure-header="true">{renderDocumentHeader()}</div>

          {config.includeOriginalQuestions &&
            preparedQuestions.map((pq) => (
              <div key={`m_${pq.questionKey}`}>
                {pq.renderFullStimulus && pq.item.stimulusGroup && (
                  <div data-measure-stimulus={pq.questionKey}>
                    <SharedStimulusCard
                      group={pq.item.stimulusGroup}
                      displayQuestionNumbers={pq.item.stimulusDisplayNumbers}
                      collapsible={false}
                      defaultExpanded={true}
                      compact={true}
                      printMode={true}
                      resolvedUrlOverrides={resolvedUrlOverrides}
                    />
                  </div>
                )}

                {pq.renderCompactStimulusRef && (
                  <div data-measure-compact-stim={pq.questionKey}>
                    <PrintCompactStimulusRef pq={pq} />
                  </div>
                )}

                <div data-measure-stem={pq.questionKey}>
                  <PrintQuestionStemBlock pq={pq} />
                </div>

                <div data-measure-diagrams={pq.questionKey}>
                  <PrintQuestionDiagramsBlock
                    pq={pq}
                    resolvedUrlOverrides={resolvedUrlOverrides}
                  />
                </div>

                <div data-measure-options={pq.questionKey}>
                  <PrintQuestionOptionsBlock
                    pq={pq}
                    resolvedUrlOverrides={resolvedUrlOverrides}
                  />
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Pass 2: Deterministic Pre-Paginated A4 Pages (visible exclusively in @media print) */}
      {phase === 'printing' && paginatedDoc && (
        <div data-pdf-pages-stage="true">
          {paginatedDoc.pages.map((page) => (
            <div
              key={`page_${page.pageNumber}`}
              className="smartexam-pdf-page relative flex flex-col justify-between bg-white text-slate-900"
              style={{
                width: `${geometry.pageWidthPx}px`,
                height: `${geometry.pageHeightPx}px`,
                paddingTop: `${geometry.marginTopPx}px`,
                paddingRight: `${geometry.marginRightPx}px`,
                paddingBottom: `${geometry.marginBottomPx}px`,
                paddingLeft: `${geometry.marginLeftPx}px`,
              }}
            >
              <div
                className="flex-1 overflow-hidden"
                style={{ maxHeight: `${geometry.usableContentHeightPx}px` }}
              >
                {page.blocks.map((block, bIdx) => renderPaginatedBlock(block, bIdx))}
              </div>

              {config.includePageNumbers && (
                <footer
                  className="shrink-0 pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500 tabular-nums"
                  style={{ height: `${geometry.footerReservedPx}px` }}
                >
                  <span className="truncate max-w-[70%]">
                    {config.documentTitle.trim() || 'SmartExam · Bài chữa đề'}
                  </span>
                  <span className="font-medium text-slate-600 shrink-0">
                    Trang {page.pageNumber} / {page.totalPages}
                  </span>
                </footer>
              )}
            </div>
          ))}
        </div>
      )}
    </>,
    portalHost
  );
};
