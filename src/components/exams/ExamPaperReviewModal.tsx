import React, { useMemo, useState } from 'react';
import {
  X,
  FileDown,
  FileText,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Layers,
  Award,
  ShieldCheck,
  Printer,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { ExamAttempt, Examination } from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { buildEffectiveDiagrams, DiagramRenderer } from '../common/DiagramRenderer';
import { SharedStimulusCard } from '../common/SharedStimulusCard';
import {
  buildExamPdfDocumentTitle,
  buildSanitizedExamPaperData,
  type ExamPaperQuestionItem,
  type ExamPaperViewerRole,
} from '../../utils/examPaperExport';
import { ExamPaperPdfPrintPortal } from './ExamPaperPdfPrintPortal';

export interface ExamPaperReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: Examination;
  viewerRole: ExamPaperViewerRole;
  attempt?: ExamAttempt | null;
  studentName?: string;
  studentClassName?: string;
  callerUid?: string;
  /** Optional initial mode when an attempt is supplied (defaults to showing student answers) */
  initialIncludeStudentAnswers?: boolean;
  /** Optional auto-trigger print flow right after opening */
  autoStartPrint?: boolean;
}

type QuestionFilterMode = 'all' | 'correct' | 'needs_review';

function getQuestionStatusBadge(status?: ExamPaperQuestionItem['gradingStatus']) {
  switch (status) {
    case 'correct':
      return {
        label: 'Đúng',
        icon: CheckCircle2,
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'partial':
      return {
        label: 'Đúng một phần',
        icon: AlertCircle,
        className: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'incorrect':
    case 'invalid_length':
      return {
        label: 'Chưa đúng',
        icon: XCircle,
        className: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'unanswered':
      return {
        label: 'Chưa trả lời',
        icon: AlertCircle,
        className: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    case 'pending_review':
      return {
        label: 'Chờ chấm',
        icon: Clock,
        className: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    default:
      return null;
  }
}

export const ExamPaperReviewModal: React.FC<ExamPaperReviewModalProps> = ({
  isOpen,
  onClose,
  exam,
  viewerRole,
  attempt,
  studentName,
  studentClassName,
  callerUid,
  initialIncludeStudentAnswers = true,
  autoStartPrint = false,
}) => {
  const isStudent = viewerRole === 'student';
  const hasAttempt = Boolean(attempt);

  const [includeStudentAnswers, setIncludeStudentAnswers] = useState<boolean>(
    hasAttempt && initialIncludeStudentAnswers
  );
  // Strictly disabled and hidden for students
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<QuestionFilterMode>('all');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(autoStartPrint);
  const [exportError, setExportError] = useState<string | null>(null);

  const effectiveIncludeAnswerKey = !isStudent && includeAnswerKey;

  const paperData = useMemo(
    () =>
      buildSanitizedExamPaperData(exam, {
        viewerRole,
        attempt: includeStudentAnswers ? attempt : null,
        studentName,
        studentClassName,
        includeStudentAnswers: hasAttempt && includeStudentAnswers,
        includeAnswerKey: effectiveIncludeAnswerKey,
      }),
    [
      exam,
      viewerRole,
      attempt,
      studentName,
      studentClassName,
      hasAttempt,
      includeStudentAnswers,
      effectiveIncludeAnswerKey,
    ]
  );

  const filteredSections = useMemo(() => {
    if (!paperData.includeStudentAnswers || filterMode === 'all') {
      return paperData.sections;
    }
    return paperData.sections
      .map((sec) => ({
        ...sec,
        questions: sec.questions.filter((q) => {
          if (filterMode === 'correct') return q.gradingStatus === 'correct';
          return q.gradingStatus !== 'correct';
        }),
      }))
      .filter((sec) => sec.questions.length > 0);
  }, [paperData.sections, paperData.includeStudentAnswers, filterMode]);

  const statusCounts = useMemo(() => {
    let correct = 0;
    let needsReview = 0;
    for (const q of paperData.questions) {
      if (q.gradingStatus === 'correct') correct += 1;
      else needsReview += 1;
    }
    return { total: paperData.questions.length, correct, needsReview };
  }, [paperData.questions]);

  const pdfDocumentTitle = useMemo(
    () =>
      buildExamPdfDocumentTitle(exam, {
        includeStudentAnswers: paperData.includeStudentAnswers,
        includeAnswerKey: effectiveIncludeAnswerKey,
      }),
    [exam, paperData.includeStudentAnswers, effectiveIncludeAnswerKey]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Xem lại đề thi ${paperData.title}`}
    >
      {/* Top Sticky Action Header */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 shadow-sm shrink-0">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                {paperData.title}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                <span className="font-semibold text-indigo-700">{paperData.subjectName}</span>
                <span className="inline-flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  {paperData.totalQuestions} câu
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {paperData.durationMinutes} phút
                </span>
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  {paperData.totalPoints} điểm
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() => {
                setExportError(null);
                setIsExportingPdf(true);
              }}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExportingPdf ? 'Đang tạo PDF...' : 'Xuất đề PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
              title="Đóng"
              aria-label="Đóng cửa sổ xem lại đề"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mode & Filter Bar */}
        <div className="max-w-5xl mx-auto mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {hasAttempt && (
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setIncludeStudentAnswers(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    includeStudentAnswers
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Đề kèm bài làm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIncludeStudentAnswers(false);
                    setFilterMode('all');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    !includeStudentAnswers
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Đề gốc sạch
                </button>
              </div>
            )}

            {paperData.includeStudentAnswers && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Tất cả ({statusCounts.total})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('correct')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    filterMode === 'correct'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                  }`}
                >
                  Câu đúng ({statusCounts.correct})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('needs_review')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    filterMode === 'needs_review'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  Chưa đúng / Bỏ trống ({statusCounts.needsReview})
                </button>
              </div>
            )}

            {!isStudent && (
              <button
                type="button"
                onClick={() => setIncludeAnswerKey((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
                  includeAnswerKey
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {includeAnswerKey ? (
                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>
                  {includeAnswerKey ? 'Đang kèm đáp án chuẩn' : 'Kèm đáp án chuẩn'}
                </span>
              </button>
            )}
          </div>

          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              Chọn <strong>Lưu dưới dạng PDF (Save as PDF)</strong> trong hộp thoại in để tải file A4 sắc nét.
            </span>
          </div>
        </div>
      </div>

      {/* Main Scrollable Exam Paper Viewport */}
      <div className="flex-1 overflow-y-auto bg-slate-100/95 px-3 sm:px-6 py-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {exportError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{exportError}</span>
            </div>
          )}

          {isStudent && (
            <div className="px-4 py-2.5 rounded-xl bg-slate-900 text-slate-100 text-xs flex items-center gap-2.5 shadow-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Bạn đang xem lại toàn bộ nội dung đề thi đã hoàn thành. Đáp án chuẩn và lời giải chi tiết được ẩn theo quy định bài thi.
              </span>
            </div>
          )}

          {/* Paper Sheet */}
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm p-5 sm:p-9 space-y-6">
            {/* Formal Paper Header */}
            <header className="pb-5 border-b-2 border-slate-900">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    ĐỀ THI CHÍNH THỨC
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    Môn: {paperData.subjectName}
                    {paperData.grade ? ` · Khối ${paperData.grade}` : ''}
                  </div>
                </div>
                <div className="sm:text-right">
                  <h1 className="text-lg sm:text-xl font-extrabold text-slate-950 uppercase leading-snug">
                    {paperData.title}
                  </h1>
                  <p className="text-xs text-slate-600 mt-1 font-medium">
                    Thời gian làm bài: {paperData.durationMinutes} phút · {paperData.totalQuestions} câu · Thang điểm {paperData.totalPoints}
                  </p>
                </div>
              </div>

              {paperData.includeStudentAnswers && paperData.attemptMeta && (
                <div className="mt-4 pt-3.5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80">
                    <span className="text-slate-500">Thí sinh: </span>
                    <strong className="text-slate-900">
                      {paperData.attemptMeta.studentName || 'Học sinh'}
                    </strong>
                    {paperData.attemptMeta.studentClassName && (
                      <span className="text-slate-500">
                        {' '}
                        · {paperData.attemptMeta.studentClassName}
                      </span>
                    )}
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80">
                    <span className="text-slate-500">Lượt làm bài: </span>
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
                  <div className="px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900">
                    <span className="text-indigo-700">Điểm số: </span>
                    <strong className="text-sm font-black">
                      {typeof paperData.attemptMeta.score === 'number'
                        ? `${paperData.attemptMeta.score} / ${paperData.attemptMeta.maxScore} điểm`
                        : 'Chờ chấm'}
                    </strong>
                  </div>
                </div>
              )}
            </header>

            {/* Sections & Questions */}
            {filteredSections.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Không có câu hỏi nào thuộc bộ lọc hiện tại.
              </div>
            ) : (
              <div className="space-y-8">
                {filteredSections.map((section) => (
                  <section key={section.id} className="space-y-5">
                    {paperData.sections.length > 1 && (
                      <div className="pb-2 border-b border-slate-200">
                        <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight">
                          {section.title}
                        </h3>
                        {section.description && (
                          <p className="text-xs italic text-slate-500 mt-0.5">
                            {section.description}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-6">
                      {section.questions.map((item) => {
                        const badge = item.hasStudentAttemptData
                          ? getQuestionStatusBadge(item.gradingStatus)
                          : null;
                        const BadgeIcon = badge?.icon;
                        const hasDiagrams =
                          buildEffectiveDiagrams(
                            item.question.diagrams,
                            item.question.images
                          ).length > 0;

                        return (
                          <article
                            key={item.questionKey}
                            className="pb-6 border-b border-slate-100 last:border-b-0 last:pb-0 space-y-3"
                          >
                            {item.renderFullStimulus && item.stimulusGroup && (
                              <SharedStimulusCard
                                group={item.stimulusGroup}
                                displayQuestionNumbers={item.stimulusDisplayNumbers}
                                collapsible={false}
                                defaultExpanded={true}
                              />
                            )}

                            {item.renderCompactStimulusRef && item.stimulusGroup && (
                              <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 italic">
                                Dựa vào ngữ liệu chung của nhóm câu{' '}
                                {item.stimulusDisplayNumbers.join(', ')}
                                {item.stimulusGroup.title
                                  ? ` — ${item.stimulusGroup.title}`
                                  : ''}
                                .
                              </div>
                            )}

                            {/* Question Header & Stem */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0 text-sm text-slate-900 leading-relaxed">
                                <span className="inline-flex items-center font-extrabold text-slate-950 mr-1.5">
                                  Câu {item.displayNumber}
                                  {item.points > 0 ? ` (${item.points}đ):` : ':'}
                                </span>
                                <MathRenderer content={item.stem} />
                              </div>

                              {badge && BadgeIcon && (
                                <span
                                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${badge.className}`}
                                >
                                  <BadgeIcon className="w-3.5 h-3.5" />
                                  <span>{badge.label}</span>
                                  {typeof item.earnedScore === 'number' && (
                                    <span className="opacity-80">
                                      ({item.earnedScore}/{item.maxScore})
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>

                            {hasDiagrams && (
                              <div className="pt-1">
                                <DiagramRenderer
                                  diagrams={item.question.diagrams}
                                  images={item.question.images}
                                />
                              </div>
                            )}

                            {/* Options A / B / C / D */}
                            {item.options.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                                {item.options.map((opt) => {
                                  const isSelected =
                                    item.hasStudentAttemptData && opt.isSelectedByStudent;
                                  const isTeacherCorrect =
                                    effectiveIncludeAnswerKey && opt.isCorrectForTeacher;

                                  return (
                                    <div
                                      key={opt.id}
                                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-sm transition ${
                                        isTeacherCorrect
                                          ? 'bg-emerald-50/90 border-emerald-400 text-slate-900'
                                          : isSelected
                                          ? 'bg-indigo-50/90 border-indigo-400 text-slate-900'
                                          : 'bg-slate-50/60 border-slate-200/80 text-slate-800'
                                      }`}
                                    >
                                      <span
                                        className={`w-6 h-6 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                                          isTeacherCorrect
                                            ? 'bg-emerald-600 text-white'
                                            : isSelected
                                            ? 'bg-indigo-600 text-white'
                                            : 'bg-white border border-slate-300 text-slate-700'
                                        }`}
                                      >
                                        {opt.label}
                                      </span>
                                      <div className="min-w-0 flex-1 space-y-1.5">
                                        {opt.text && <MathRenderer content={opt.text} />}
                                        {Array.isArray(opt.diagrams) &&
                                          opt.diagrams.length > 0 && (
                                            <DiagramRenderer diagrams={opt.diagrams} compact />
                                          )}
                                        <div className="flex flex-wrap gap-1.5">
                                          {isSelected && (
                                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                                              Bạn đã chọn
                                            </span>
                                          )}
                                          {isTeacherCorrect && (
                                            <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                              Đáp án chuẩn
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* 4-Statement True/False */}
                            {item.isFourStatementTrueFalse &&
                              item.trueFalseStatements.length > 0 && (
                                <div className="border border-slate-200 rounded-xl overflow-hidden">
                                  <table className="w-full text-sm border-collapse">
                                    <thead>
                                      <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                                        <th className="text-left px-3.5 py-2 font-bold">
                                          Mệnh đề
                                        </th>
                                        {item.hasStudentAttemptData && (
                                          <th className="text-center px-3 py-2 font-bold w-28 border-l border-slate-200">
                                            Bạn đã chọn
                                          </th>
                                        )}
                                        {effectiveIncludeAnswerKey && (
                                          <th className="text-center px-3 py-2 font-bold w-24 border-l border-slate-200">
                                            Đáp án
                                          </th>
                                        )}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {item.trueFalseStatements.map((stmt) => (
                                        <tr
                                          key={stmt.key}
                                          className="border-b border-slate-100 last:border-b-0"
                                        >
                                          <td className="px-3.5 py-2.5 align-top">
                                            <div className="flex items-start gap-2">
                                              <span className="font-bold text-slate-900 shrink-0">
                                                {stmt.key})
                                              </span>
                                              <div className="min-w-0 flex-1">
                                                <MathRenderer content={stmt.text} />
                                                {Array.isArray(stmt.diagrams) &&
                                                  stmt.diagrams.length > 0 && (
                                                    <div className="mt-1.5">
                                                      <DiagramRenderer
                                                        diagrams={stmt.diagrams}
                                                        compact
                                                      />
                                                    </div>
                                                  )}
                                              </div>
                                            </div>
                                          </td>
                                          {item.hasStudentAttemptData && (
                                            <td className="px-3 py-2.5 text-center align-middle border-l border-slate-100 text-xs font-bold">
                                              {stmt.studentChoice === true ? (
                                                <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                  Đúng
                                                </span>
                                              ) : stmt.studentChoice === false ? (
                                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">
                                                  Sai
                                                </span>
                                              ) : (
                                                <span className="text-slate-400 font-normal">
                                                  Chưa chọn
                                                </span>
                                              )}
                                            </td>
                                          )}
                                          {effectiveIncludeAnswerKey && (
                                            <td className="px-3 py-2.5 text-center align-middle border-l border-slate-100 text-xs font-bold text-emerald-700">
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
                              <div className="space-y-2">
                                {item.hasStudentAttemptData && (
                                  <div className="px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 text-sm">
                                    <span className="font-bold text-indigo-800 mr-2">
                                      Bài làm của bạn:
                                    </span>
                                    {item.studentTextAnswer ? (
                                      <span className="font-semibold text-slate-900 whitespace-pre-wrap">
                                        <MathRenderer content={item.studentTextAnswer} />
                                      </span>
                                    ) : (
                                      <span className="italic text-slate-400">Chưa trả lời</span>
                                    )}
                                  </div>
                                )}
                                {effectiveIncludeAnswerKey && item.teacherAnswerKeySummary && (
                                  <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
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
            )}
          </div>
        </div>
      </div>

      {/* Print Portal mounted only when user triggers Xuất đề PDF */}
      {isExportingPdf && (
        <ExamPaperPdfPrintPortal
          paperData={paperData}
          documentTitle={pdfDocumentTitle}
          callerUid={callerUid}
          onComplete={() => setIsExportingPdf(false)}
          onError={(msg) => {
            setExportError(msg);
            setIsExportingPdf(false);
          }}
        />
      )}
    </div>
  );
};
