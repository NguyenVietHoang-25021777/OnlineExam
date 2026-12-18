import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import type { QuestionDiagram } from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { buildEffectiveDiagrams, DiagramRenderer } from '../common/DiagramRenderer';
import { SharedStimulusCard } from '../common/SharedStimulusCard';
import { getAuthenticatedFileUrl } from '../../services/dbService';
import {
  type ExportImageAssetDescriptor,
  PDF_IMAGE_PRELOAD_TIMEOUT_MS,
  preloadExportAssets,
} from '../../utils/correctionPdfExport';
import type {
  ExamPaperOptionItem,
  ExamPaperQuestionItem,
  SanitizedExamPaperData,
} from '../../utils/examPaperExport';
import { PDF_PRINT_PORTAL_ROOT_ID } from '../correction/CorrectionPdfPrintPortal';

const EXAM_PAPER_DYNAMIC_PAGE_STYLE_ID = 'smartexam-exam-paper-page-style';

export interface ExamPaperPdfPrintPortalProps {
  paperData: SanitizedExamPaperData;
  documentTitle: string;
  callerUid?: string;
  onComplete: () => void;
  onError?: (message: string) => void;
}

function collectPaperImageAssets(
  paperData: SanitizedExamPaperData
): ExportImageAssetDescriptor[] {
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

  for (const item of paperData.questions) {
    if (item.renderFullStimulus && item.stimulusGroup) {
      pushDiagramList(item.stimulusGroup.diagrams, item.stimulusGroup.images);
    }
    pushDiagramList(item.question.diagrams, item.question.images);
    if (Array.isArray(item.question.options)) {
      for (const opt of item.question.options) {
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

    img.onload = () => finish('loaded');
    img.onerror = () => finish('error');
    img.src = url;

    if (img.complete && img.naturalWidth > 0) {
      finish('loaded');
    }
  });
}

function shouldUseTwoColumnOptions(options: ExamPaperOptionItem[]): boolean {
  if (options.length < 2) return false;
  return options.every(
    (opt) =>
      opt.text.length <= 52 &&
      !opt.text.includes('\n') &&
      !(Array.isArray(opt.diagrams) && opt.diagrams.length > 0)
  );
}

function getStatusBadgeLabel(status?: ExamPaperQuestionItem['gradingStatus']): {
  text: string;
  className: string;
} | null {
  switch (status) {
    case 'correct':
      return {
        text: 'Đúng',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      };
    case 'partial':
      return {
        text: 'Đúng một phần',
        className: 'bg-amber-50 text-amber-800 border-amber-300',
      };
    case 'incorrect':
    case 'invalid_length':
      return {
        text: 'Chưa đúng',
        className: 'bg-rose-50 text-rose-800 border-rose-300',
      };
    case 'unanswered':
      return {
        text: 'Chưa trả lời',
        className: 'bg-slate-100 text-slate-600 border-slate-300',
      };
    case 'pending_review':
      return {
        text: 'Chờ chấm',
        className: 'bg-sky-50 text-sky-800 border-sky-300',
      };
    default:
      return null;
  }
}

export const ExamPaperPdfPrintPortal: React.FC<ExamPaperPdfPrintPortalProps> = ({
  paperData,
  documentTitle,
  callerUid,
  onComplete,
  onError,
}) => {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'preloading' | 'printing'>('preloading');
  const [resolvedUrlOverrides, setResolvedUrlOverrides] = useState<Record<string, string>>({});

  const originalTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : ''
  );
  const cancelledRef = useRef<boolean>(false);

  const cleanupPrintEnvironment = useCallback(() => {
    if (typeof document === 'undefined') return;
    const styleEl = document.getElementById(EXAM_PAPER_DYNAMIC_PAGE_STYLE_ID);
    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
    }
    if (originalTitleRef.current) {
      document.title = originalTitleRef.current;
    }
  }, []);

  // Create dedicated print portal root directly under document.body
  useEffect(() => {
    if (typeof document === 'undefined') return;
    originalTitleRef.current = document.title;

    let host = document.getElementById(PDF_PRINT_PORTAL_ROOT_ID) as HTMLDivElement | null;
    let created = false;
    if (!host) {
      host = document.createElement('div');
      host.id = PDF_PRINT_PORTAL_ROOT_ID;
      document.body.appendChild(host);
      created = true;
    }
    setPortalHost(host);

    return () => {
      cancelledRef.current = true;
      cleanupPrintEnvironment();
      if (created && host && host.parentNode) {
        host.parentNode.removeChild(host);
      }
    };
  }, [cleanupPrintEnvironment]);

  const exportImageAssets = useMemo(
    () => collectPaperImageAssets(paperData),
    [paperData]
  );

  // Step 1: Preload KaTeX fonts and refresh/preload all diagrams & images
  useEffect(() => {
    if (!portalHost || phase !== 'preloading') return;
    let active = true;

    const runPreload = async () => {
      try {
        const assetRole = paperData.viewerRole === 'student' ? 'student' : 'teacher';
        const result = await preloadExportAssets({
          assets: exportImageAssets,
          timeoutMs: PDF_IMAGE_PRELOAD_TIMEOUT_MS,
          fontsReadyPromise:
            typeof document !== 'undefined' && document.fonts?.ready
              ? document.fonts.ready
              : undefined,
          loadImage: browserLoadImage,
          refreshSignedUrl: async (storagePath: string) => {
            const fresh = await getAuthenticatedFileUrl(
              storagePath,
              callerUid,
              assetRole
            );
            return fresh || null;
          },
        });

        if (!active || cancelledRef.current) return;
        setResolvedUrlOverrides(result.resolvedUrlsByAssetKey);
        setPhase('printing');
      } catch (err) {
        if (!active || cancelledRef.current) return;
        cleanupPrintEnvironment();
        onError?.(
          err instanceof Error
            ? err.message
            : 'Không thể tải đầy đủ tài nguyên hình ảnh để xuất PDF.'
        );
        onComplete();
      }
    };

    runPreload();

    return () => {
      active = false;
    };
  }, [
    portalHost,
    phase,
    exportImageAssets,
    paperData.viewerRole,
    callerUid,
    cleanupPrintEnvironment,
    onComplete,
    onError,
  ]);

  // Step 2: Inject A4 @page margins, set PDF filename title, trigger window.print(), and clean up
  useEffect(() => {
    if (phase !== 'printing') return;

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

    if (typeof document !== 'undefined') {
      const existing = document.getElementById(EXAM_PAPER_DYNAMIC_PAGE_STYLE_ID);
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      const styleEl = document.createElement('style');
      styleEl.id = EXAM_PAPER_DYNAMIC_PAGE_STYLE_ID;
      styleEl.textContent = `@page { size: A4 portrait; margin: 14mm 14mm 16mm 14mm; }`;
      document.head.appendChild(styleEl);

      const safeTitle = documentTitle.trim();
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
        fallbackTimer = setTimeout(finalize, 800);
      });
    });

    return () => {
      if (raf1 !== null) cancelAnimationFrame(raf1);
      if (raf2 !== null) cancelAnimationFrame(raf2);
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      window.removeEventListener('afterprint', finalize);
    };
  }, [phase, documentTitle, cleanupPrintEnvironment, onComplete]);

  if (!portalHost) return null;

  const exportDateLabel = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const isTeacherAnswerKeyVisible =
    paperData.viewerRole !== 'student' && paperData.includeAnswerKey;

  return createPortal(
    <>
      {phase !== 'printing' && (
        <div
          data-pdf-progress-overlay="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px]"
        >
          <div className="px-5 py-4 rounded-xl bg-white border border-slate-200 shadow-xl flex items-center gap-3 text-xs text-slate-800">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
            <div>
              <p className="font-semibold">Đang chuẩn bị đề thi PDF…</p>
              <p className="text-[11px] text-slate-500">
                Đang tải phông công thức toán học và hình vẽ minh họa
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
              title="Hủy xuất PDF"
              aria-label="Hủy xuất PDF"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Printable A4 Exam Sheet (off-screen on monitor, full natural A4 flow in @media print) */}
      <div
        data-pdf-pages-stage="true"
        className="smartexam-exam-paper-sheet bg-white text-slate-900 font-sans text-[12.5px] leading-relaxed"
      >
        {/* Formal Exam Paper Header */}
        <header className="pb-3.5 mb-4 border-b-2 border-slate-900">
          <div className="flex items-start justify-between gap-6">
            <div className="space-y-0.5 max-w-[42%]">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
                ĐỀ KIỂM TRA / ĐỀ THI TRỰC TUYẾN
              </div>
              <div className="text-[12px] font-bold text-slate-900">
                Môn: {paperData.subjectName}
                {paperData.grade ? ` · Khối ${paperData.grade}` : ''}
              </div>
              <div className="text-[10.5px] text-slate-500">
                Ngày xuất bản: {exportDateLabel}
              </div>
            </div>

            <div className="text-right flex-1">
              <h1 className="text-[16px] font-extrabold text-slate-950 uppercase leading-snug">
                {paperData.title}
              </h1>
              <div className="mt-1 flex flex-wrap items-center justify-end gap-x-3 gap-y-0.5 text-[11px] font-medium text-slate-700 tabular-nums">
                <span>Thời gian làm bài: {paperData.durationMinutes} phút</span>
                <span>•</span>
                <span>Số câu hỏi: {paperData.totalQuestions}</span>
                <span>•</span>
                <span>Thang điểm: {paperData.totalPoints}</span>
              </div>
            </div>
          </div>

          {/* Student Info Bar */}
          {paperData.includeStudentAnswers && paperData.attemptMeta ? (
            <div className="mt-3 pt-2.5 border-t border-slate-300 grid grid-cols-3 gap-3 text-[11px]">
              <div>
                <span className="text-slate-500">Thí sinh: </span>
                <strong className="text-slate-900">
                  {paperData.attemptMeta.studentName || 'Học sinh'}
                </strong>
                {paperData.attemptMeta.studentClassName && (
                  <span className="text-slate-600">
                    {' '}
                    ({paperData.attemptMeta.studentClassName})
                  </span>
                )}
              </div>
              <div className="text-center">
                <span className="text-slate-500">Lượt thi: </span>
                <strong className="text-slate-900">
                  #{paperData.attemptMeta.attemptNumber}
                </strong>
                {paperData.attemptMeta.submittedAt && (
                  <span className="text-slate-500">
                    {' '}
                    · {new Date(paperData.attemptMeta.submittedAt).toLocaleString('vi-VN')}
                  </span>
                )}
              </div>
              <div className="text-right">
                <span className="text-slate-500">Kết quả: </span>
                <strong className="text-slate-950 text-[12px]">
                  {typeof paperData.attemptMeta.score === 'number'
                    ? `${paperData.attemptMeta.score} / ${paperData.attemptMeta.maxScore} điểm`
                    : 'Chờ chấm'}
                </strong>
              </div>
            </div>
          ) : (
            <div className="mt-3 pt-2.5 border-t border-slate-300 flex items-center justify-between gap-4 text-[11px] text-slate-700">
              <span>Họ và tên thí sinh: .....................................................................</span>
              <span>Lớp: ............................</span>
              <span>SBD: ..................</span>
            </div>
          )}
        </header>

        {/* Exam Sections & Questions */}
        <div className="space-y-5">
          {paperData.sections.map((section) => (
            <section key={section.id} className="space-y-3">
              {paperData.sections.length > 1 && (
                <div className="smartexam-exam-section-heading pt-1 pb-1.5 border-b border-slate-300">
                  <h2 className="text-[13px] font-extrabold text-slate-950 uppercase tracking-tight">
                    {section.title}
                  </h2>
                  {section.description && (
                    <p className="text-[11px] italic text-slate-600 mt-0.5">
                      {section.description}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3.5">
                {section.questions.map((item) => {
                  const statusBadge = item.hasStudentAttemptData
                    ? getStatusBadgeLabel(item.gradingStatus)
                    : null;
                  const twoCol = shouldUseTwoColumnOptions(item.options);
                  const hasDiagrams =
                    buildEffectiveDiagrams(item.question.diagrams, item.question.images)
                      .length > 0;

                  return (
                    <article
                      key={item.questionKey}
                      className="smartexam-exam-question-block pb-2.5 border-b border-slate-200/80 last:border-b-0"
                    >
                      {item.renderFullStimulus && item.stimulusGroup && (
                        <div className="mb-2.5">
                          <SharedStimulusCard
                            group={item.stimulusGroup}
                            displayQuestionNumbers={item.stimulusDisplayNumbers}
                            collapsible={false}
                            defaultExpanded={true}
                            compact={true}
                            printMode={true}
                            resolvedUrlOverrides={resolvedUrlOverrides}
                          />
                        </div>
                      )}

                      {item.renderCompactStimulusRef && item.stimulusGroup && (
                        <div className="mb-1.5 px-2.5 py-1 rounded bg-slate-50 border border-slate-200 text-[10.5px] text-slate-600 italic">
                          Sử dụng ngữ liệu chung của nhóm câu{' '}
                          {item.stimulusDisplayNumbers.join(', ')}
                          {item.stimulusGroup.title ? ` — ${item.stimulusGroup.title}` : ''}.
                        </div>
                      )}

                      {/* Question Stem Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-slate-950 mr-1.5">
                            Câu {item.displayNumber}
                            {item.points > 0 ? ` (${item.points} điểm):` : ':'}
                          </span>
                          <span className="text-slate-900">
                            <MathRenderer content={item.stem} />
                          </span>
                        </div>

                        {statusBadge && (
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded border text-[10px] font-bold ${statusBadge.className}`}
                          >
                            {statusBadge.text}
                            {typeof item.earnedScore === 'number'
                              ? ` (${item.earnedScore}/${item.maxScore})`
                              : ''}
                          </span>
                        )}
                      </div>

                      {/* Question Diagrams */}
                      {hasDiagrams && (
                        <div className="mt-2">
                          <DiagramRenderer
                            diagrams={item.question.diagrams}
                            images={item.question.images}
                            compact={true}
                            printMode={true}
                            resolvedUrlOverrides={resolvedUrlOverrides}
                          />
                        </div>
                      )}

                      {/* Multiple Choice / Single Choice Options */}
                      {item.options.length > 0 && (
                        <div
                          className={`mt-2 grid gap-x-5 gap-y-1.5 ${
                            twoCol ? 'grid-cols-2' : 'grid-cols-1'
                          }`}
                        >
                          {item.options.map((opt) => {
                            const highlightStudent =
                              item.hasStudentAttemptData && opt.isSelectedByStudent;
                            const highlightTeacherCorrect =
                              isTeacherAnswerKeyVisible && opt.isCorrectForTeacher;

                            return (
                              <div
                                key={opt.id}
                                className={`flex items-start gap-2 rounded-md px-2 py-1 border ${
                                  highlightTeacherCorrect
                                    ? 'bg-emerald-50 border-emerald-400'
                                    : highlightStudent
                                    ? 'bg-indigo-50 border-indigo-400'
                                    : 'border-transparent'
                                }`}
                              >
                                <span
                                  className={`font-bold shrink-0 ${
                                    highlightTeacherCorrect
                                      ? 'text-emerald-800'
                                      : highlightStudent
                                      ? 'text-indigo-800'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {opt.label}.
                                </span>
                                <div className="min-w-0 flex-1">
                                  {opt.text && <MathRenderer content={opt.text} />}
                                  {Array.isArray(opt.diagrams) && opt.diagrams.length > 0 && (
                                    <div className="mt-1">
                                      <DiagramRenderer
                                        diagrams={opt.diagrams}
                                        compact={true}
                                        printMode={true}
                                        resolvedUrlOverrides={resolvedUrlOverrides}
                                      />
                                    </div>
                                  )}
                                </div>
                                {highlightStudent && (
                                  <span className="shrink-0 text-[9.5px] font-bold text-indigo-700">
                                    [Đã chọn]
                                  </span>
                                )}
                                {highlightTeacherCorrect && (
                                  <span className="shrink-0 text-[9.5px] font-bold text-emerald-700">
                                    [Đáp án]
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Part II: 4-Statement True/False Table */}
                      {item.isFourStatementTrueFalse && item.trueFalseStatements.length > 0 && (
                        <div className="mt-2 border border-slate-300 rounded-md overflow-hidden">
                          <table className="w-full text-[11.5px] border-collapse">
                            <thead>
                              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                <th className="text-left px-2.5 py-1 font-bold">Mệnh đề</th>
                                <th className="text-center px-2 py-1 font-bold w-24 border-l border-slate-300">
                                  {item.hasStudentAttemptData ? 'Bài làm' : 'Đúng / Sai'}
                                </th>
                                {isTeacherAnswerKeyVisible && (
                                  <th className="text-center px-2 py-1 font-bold w-20 border-l border-slate-300">
                                    Đáp án
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody>
                              {item.trueFalseStatements.map((stmt) => (
                                <tr
                                  key={stmt.key}
                                  className="border-b border-slate-200 last:border-b-0"
                                >
                                  <td className="px-2.5 py-1.5 align-top">
                                    <div className="flex items-start gap-1.5">
                                      <span className="font-bold text-slate-900 shrink-0">
                                        {stmt.key})
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <MathRenderer content={stmt.text} />
                                        {Array.isArray(stmt.diagrams) &&
                                          stmt.diagrams.length > 0 && (
                                            <div className="mt-1">
                                              <DiagramRenderer
                                                diagrams={stmt.diagrams}
                                                compact={true}
                                                printMode={true}
                                                resolvedUrlOverrides={resolvedUrlOverrides}
                                              />
                                            </div>
                                          )}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-2 py-1.5 text-center align-middle border-l border-slate-200 font-semibold">
                                    {item.hasStudentAttemptData ? (
                                      stmt.studentChoice === true ? (
                                        <span className="text-indigo-800">Đúng</span>
                                      ) : stmt.studentChoice === false ? (
                                        <span className="text-indigo-800">Sai</span>
                                      ) : (
                                        <span className="text-slate-400">—</span>
                                      )
                                    ) : (
                                      <span className="text-slate-400 font-normal">
                                        ☐ Đ &nbsp; ☐ S
                                      </span>
                                    )}
                                  </td>
                                  {isTeacherAnswerKeyVisible && (
                                    <td className="px-2 py-1.5 text-center align-middle border-l border-slate-200 font-bold text-emerald-800">
                                      {stmt.correctChoiceForTeacher === true
                                        ? 'Đúng'
                                        : stmt.correctChoiceForTeacher === false
                                        ? 'Sai'
                                        : '—'}
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Short Answer / Numeric / Essay */}
                      {(item.questionType === 'short_answer' ||
                        item.questionType === 'fill_in_the_blank' ||
                        item.questionType === 'numeric' ||
                        item.questionType === 'essay' ||
                        (item.questionType === 'true_false' &&
                          !item.isFourStatementTrueFalse)) && (
                        <div className="mt-2">
                          {item.hasStudentAttemptData ? (
                            <div className="px-3 py-1.5 rounded-md bg-slate-50 border border-slate-300 text-[11.5px]">
                              <span className="font-bold text-slate-700 mr-1.5">
                                Bài làm:
                              </span>
                              {item.studentTextAnswer ? (
                                <span className="font-semibold text-indigo-900 whitespace-pre-wrap">
                                  <MathRenderer content={item.studentTextAnswer} />
                                </span>
                              ) : (
                                <span className="italic text-slate-400">Chưa trả lời</span>
                              )}
                            </div>
                          ) : (
                            <div className="text-[11.5px] text-slate-600 pt-1">
                              {item.questionType === 'essay' ? (
                                <div className="space-y-3 pt-1">
                                  <div className="border-b border-dotted border-slate-400 h-4" />
                                  <div className="border-b border-dotted border-slate-400 h-4" />
                                  <div className="border-b border-dotted border-slate-400 h-4" />
                                </div>
                              ) : (
                                <span>
                                  Trả lời: ......................................................
                                </span>
                              )}
                            </div>
                          )}

                          {isTeacherAnswerKeyVisible && item.teacherAnswerKeySummary && (
                            <div className="mt-1.5 px-2.5 py-1 rounded bg-emerald-50 border border-emerald-300 text-[11px] text-emerald-900">
                              <strong>Đáp án chuẩn:</strong>{' '}
                              <MathRenderer content={item.teacherAnswerKeySummary} />
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Teacher-only Answer Key Appendix (strictly never rendered for students) */}
        {isTeacherAnswerKeyVisible && (
          <section className="smartexam-exam-answer-key-page mt-6 pt-4 border-t-2 border-slate-900">
            <h2 className="text-[14px] font-extrabold uppercase text-slate-950 mb-3">
              Bảng đáp án chuẩn — {paperData.title}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              {paperData.questions.map((q) => (
                <div
                  key={`key_${q.questionKey}`}
                  className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-50/70 flex items-baseline gap-1.5"
                >
                  <span className="font-bold text-slate-900 shrink-0">
                    Câu {q.displayNumber}:
                  </span>
                  <span className="font-semibold text-emerald-800 break-words">
                    {q.teacherAnswerKeySummary || '—'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer note */}
        <footer className="mt-6 pt-2.5 border-t border-slate-300 text-center text-[10.5px] text-slate-500">
          ——— HẾT ———
        </footer>
      </div>
    </>,
    portalHost
  );
};
