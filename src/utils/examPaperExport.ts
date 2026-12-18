import type {
  ExamAttempt,
  Examination,
  ExamQuestion,
  Question,
  QuestionGradingResult,
  QuestionOption,
  SharedStimulusGroup,
  StandardExamSectionId,
  StudentAnswerItem,
  TrueFalseStatementKey,
} from '../types';
import {
  extractStatementAnswersMap,
  getOptionLabel,
  getOptionText,
  getQuestionStem,
  getQuestionType,
  inferStandardSectionId,
  sanitizeAttemptForStudentView,
  STANDARD_10PT_SECTIONS,
  TRUE_FALSE_STATEMENT_KEYS,
} from './examStandard';
import { isCompletedAttemptStatus } from './examAttempts';
import { resolveOrderedExamQuestions } from './sharedStimulus';

export type ExamPaperViewerRole = 'student' | 'teacher' | 'admin';

export interface StudentExamReviewEligibility {
  allowed: boolean;
  completedCount: number;
  reason?: string;
}

/**
 * Students may only review the full exam paper and export it to PDF AFTER
 * completing at least one attempt AND while the teacher has not disabled
 * `allowReviewAttempts`.
 */
export function canStudentReviewOrExportExam(
  exam: Pick<Examination, 'id' | 'allowReviewAttempts'> | null | undefined,
  studentAttempts: readonly ExamAttempt[] | null | undefined
): StudentExamReviewEligibility {
  if (!exam) {
    return {
      allowed: false,
      completedCount: 0,
      reason: 'Không tìm thấy thông tin đề thi.',
    };
  }

  const completedCount = (studentAttempts || []).filter(
    (att) => att && att.examId === exam.id && isCompletedAttemptStatus(att.status)
  ).length;

  if (completedCount <= 0) {
    return {
      allowed: false,
      completedCount: 0,
      reason: 'Bạn cần hoàn thành và nộp bài thi trước khi xem lại đề hoặc xuất file PDF.',
    };
  }

  if (exam.allowReviewAttempts === false) {
    return {
      allowed: false,
      completedCount,
      reason: 'Giáo viên chưa bật quyền xem lại đề cho bài thi này.',
    };
  }

  return {
    allowed: true,
    completedCount,
  };
}

/**
 * Defense-in-depth stripper: removes every answer-key and explanation property
 * from a question and its options before passing to student review or PDF export.
 */
export function stripAnswerKeysFromQuestionForStudent<T extends Partial<Question>>(
  question: T
): T {
  const cleanOptions: QuestionOption[] | undefined = Array.isArray(question.options)
    ? question.options.map((opt) => {
        const { isCorrect: _dropCorrect, ...restOpt } = opt as QuestionOption & {
          isCorrect?: boolean;
        };
        return { ...restOpt };
      })
    : undefined;

  const cloned: Record<string, any> = { ...question };
  delete cloned.correctAnswer;
  delete cloned.acceptedAnswers;
  delete cloned.statementAnswers;
  delete cloned.explanation;
  delete cloned.solution;
  delete cloned.gradingRule;
  delete cloned.rubric;

  if (cleanOptions) {
    cloned.options = cleanOptions;
  }

  return cloned as T;
}

export interface ExamPaperOptionItem {
  id: string;
  label: string;
  text: string;
  diagrams?: QuestionOption['diagrams'];
  isSelectedByStudent: boolean;
  /** Strictly undefined for students; only populated when teacher/admin enables answer key. */
  isCorrectForTeacher?: boolean;
}

export interface ExamPaperTrueFalseStatementItem {
  key: TrueFalseStatementKey;
  text: string;
  diagrams?: QuestionOption['diagrams'];
  studentChoice?: boolean;
  /** Strictly undefined for students; only populated when teacher/admin enables answer key. */
  correctChoiceForTeacher?: boolean;
}

export interface ExamPaperQuestionItem {
  questionKey: string;
  displayNumber: number;
  question: ExamQuestion | Question;
  questionType: Question['questionType'];
  sectionId: StandardExamSectionId | 'essay';
  sectionTitle: string;
  stem: string;
  points: number;
  stimulusGroup?: SharedStimulusGroup;
  stimulusDisplayNumbers: number[];
  renderFullStimulus: boolean;
  renderCompactStimulusRef: boolean;
  isFourStatementTrueFalse: boolean;
  options: ExamPaperOptionItem[];
  trueFalseStatements: ExamPaperTrueFalseStatementItem[];
  /** Student response metadata (only populated when includeStudentAnswers && attempt) */
  hasStudentAttemptData: boolean;
  studentTextAnswer: string;
  isAnswered: boolean;
  gradingStatus?: QuestionGradingResult['gradingStatus'];
  earnedScore?: number;
  maxScore: number;
  feedback?: string;
  /** Strictly undefined for students; only populated when teacher/admin enables answer key. */
  teacherAnswerKeySummary?: string;
  teacherExplanation?: string;
}

export interface ExamPaperSection {
  id: string;
  sectionKey: StandardExamSectionId | 'essay';
  title: string;
  description?: string;
  questions: ExamPaperQuestionItem[];
}

export interface SanitizedExamPaperData {
  examId: string;
  title: string;
  subjectName: string;
  grade?: string;
  description?: string;
  durationMinutes: number;
  totalQuestions: number;
  totalPoints: number;
  viewerRole: ExamPaperViewerRole;
  includeStudentAnswers: boolean;
  includeAnswerKey: boolean;
  attemptMeta?: {
    attemptId: string;
    attemptNumber: number;
    studentName?: string;
    studentClassName?: string;
    score?: number;
    maxScore: number;
    submittedAt?: string;
    correctCount?: number;
    wrongCount?: number;
    unansweredCount?: number;
  };
  sections: ExamPaperSection[];
  questions: ExamPaperQuestionItem[];
}

export interface ExamPaperBuildOptions {
  viewerRole: ExamPaperViewerRole;
  attempt?: ExamAttempt | null;
  studentName?: string;
  studentClassName?: string;
  includeStudentAnswers?: boolean;
  includeAnswerKey?: boolean;
}

function getSectionMeta(
  sectionKey: StandardExamSectionId | 'essay',
  exam: Examination
): { title: string; description?: string } {
  if (sectionKey === 'essay') {
    return {
      title: 'Phần tự luận',
      description: 'Thí sinh trình bày lời giải chi tiết vào giấy làm bài.',
    };
  }
  const configured = Array.isArray(exam.sections)
    ? exam.sections.find((s) => s.id === sectionKey)
    : undefined;
  const standard = STANDARD_10PT_SECTIONS.find((s) => s.id === sectionKey);

  if (sectionKey === 'part_1_mcq') {
    return {
      title: configured?.title || 'Phần I. Trắc nghiệm nhiều phương án lựa chọn',
      description:
        exam.examTemplateType === 'standard_10pt'
          ? configured?.description || standard?.description
          : 'Mỗi câu hỏi thí sinh chỉ chọn một phương án.',
    };
  }
  if (sectionKey === 'part_2_tf') {
    return {
      title: configured?.title || 'Phần II. Trắc nghiệm Đúng / Sai',
      description:
        exam.examTemplateType === 'standard_10pt'
          ? configured?.description || standard?.description
          : 'Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn Đúng hoặc Sai.',
    };
  }
  return {
    title: configured?.title || 'Phần III. Trắc nghiệm trả lời ngắn',
    description:
      exam.examTemplateType === 'standard_10pt'
        ? configured?.description || standard?.description
        : 'Thí sinh ghi đáp án ngắn gọn cho mỗi câu hỏi.',
  };
}

function extractRawStudentAnswer(
  attempt: ExamAttempt | null | undefined,
  questionId: string,
  gradingResult?: QuestionGradingResult
): unknown {
  if (!attempt) return undefined;
  const answersField: any = attempt.answers;
  if (Array.isArray(answersField)) {
    const found = answersField.find(
      (item: StudentAnswerItem) => item && item.questionId === questionId
    );
    if (found && found.answer !== undefined) return found.answer;
  } else if (answersField && typeof answersField === 'object') {
    const entry = answersField[questionId];
    if (entry && typeof entry === 'object' && 'answer' in entry) {
      return entry.answer;
    }
    if (entry !== undefined) return entry;
  }
  return gradingResult?.studentAnswer;
}

function parseTrueFalseAnswerRecord(
  rawAnswer: unknown
): Partial<Record<TrueFalseStatementKey, boolean>> {
  const out: Partial<Record<TrueFalseStatementKey, boolean>> = {};
  if (!rawAnswer) return out;
  let obj: Record<string, any> | null = null;
  if (typeof rawAnswer === 'object' && !Array.isArray(rawAnswer)) {
    obj = rawAnswer as Record<string, any>;
  } else if (typeof rawAnswer === 'string' && rawAnswer.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawAnswer);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } catch {
      obj = null;
    }
  }
  if (!obj) return out;

  for (const key of TRUE_FALSE_STATEMENT_KEYS) {
    const rawVal = obj[key] ?? obj[key.toUpperCase()];
    if (typeof rawVal === 'boolean') {
      out[key] = rawVal;
    } else if (typeof rawVal === 'string') {
      const norm = rawVal.trim().toLowerCase();
      if (norm === 'true' || norm === 'đúng' || norm === 'dung') out[key] = true;
      else if (norm === 'false' || norm === 'sai') out[key] = false;
    }
  }
  return out;
}

function isOptionMatchedByToken(
  opt: QuestionOption,
  index: number,
  token: string
): boolean {
  const normToken = token.trim().toLowerCase();
  if (!normToken) return false;
  const optId = String(opt.id || '').trim().toLowerCase();
  const optLabel = getOptionLabel(opt, index, false).trim().toLowerCase();
  const optText = getOptionText(opt).trim().toLowerCase();
  return (
    (optId !== '' && normToken === optId) ||
    (optLabel !== '' && normToken === optLabel) ||
    (optText !== '' && normToken === optText)
  );
}

function resolveSelectedOptionTokens(rawAnswer: unknown): string[] {
  if (rawAnswer === undefined || rawAnswer === null) return [];
  if (Array.isArray(rawAnswer)) {
    return rawAnswer.map((v) => String(v ?? '').trim()).filter(Boolean);
  }
  if (typeof rawAnswer === 'string') {
    const trimmed = rawAnswer.trim();
    return trimmed ? [trimmed] : [];
  }
  return [String(rawAnswer).trim()].filter(Boolean);
}

function buildTeacherAnswerKeySummary(
  rawQuestion: ExamQuestion | Question,
  isFourStatementTF: boolean
): string {
  const qType = getQuestionType(rawQuestion);
  const options = Array.isArray(rawQuestion.options) ? rawQuestion.options : [];

  if (qType === 'single_choice' || qType === 'multiple_choice') {
    const correctLabels = options
      .map((opt, idx) =>
        opt.isCorrect ? getOptionLabel(opt, idx, false).toUpperCase() : ''
      )
      .filter(Boolean);
    if (correctLabels.length > 0) return correctLabels.join(', ');
    if (Array.isArray(rawQuestion.correctAnswer)) {
      return rawQuestion.correctAnswer.map(String).join(', ');
    }
    return rawQuestion.correctAnswer ? String(rawQuestion.correctAnswer) : '—';
  }

  if (qType === 'true_false' && isFourStatementTF) {
    const stmtMap = extractStatementAnswersMap(rawQuestion);
    return TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
      const opt = options[idx];
      const val =
        typeof stmtMap[key] === 'boolean'
          ? stmtMap[key]
          : typeof opt?.isCorrect === 'boolean'
          ? opt.isCorrect
          : undefined;
      return `${key}) ${val === true ? 'Đ' : val === false ? 'S' : '?'}`;
    }).join(' · ');
  }

  if (Array.isArray(rawQuestion.correctAnswer)) {
    return rawQuestion.correctAnswer.map(String).join(' / ') || '—';
  }
  return rawQuestion.correctAnswer ? String(rawQuestion.correctAnswer) : '—';
}

/**
 * Builds the complete, role-sanitized exam paper model used both by the
 * on-screen ExamPaperReviewModal and the A4 ExamPaperPdfPrintPortal.
 */
export function buildSanitizedExamPaperData(
  exam: Examination,
  options: ExamPaperBuildOptions
): SanitizedExamPaperData {
  const isStudent = options.viewerRole === 'student';
  // HARD SECURITY RULE: students can NEVER receive answer keys under any circumstances
  const includeAnswerKey = !isStudent && Boolean(options.includeAnswerKey);

  const safeAttempt = options.attempt
    ? isStudent
      ? sanitizeAttemptForStudentView(options.attempt)
      : options.attempt
    : null;
  const includeStudentAnswers = Boolean(options.includeStudentAnswers && safeAttempt);

  const preferredOrderIds =
    safeAttempt &&
    Array.isArray(safeAttempt.randomizedQuestionIds) &&
    safeAttempt.randomizedQuestionIds.length > 0
      ? safeAttempt.randomizedQuestionIds
      : undefined;

  const orderedQuestions = resolveOrderedExamQuestions(
    Array.isArray(exam.questions) ? exam.questions : [],
    exam.stimulusGroups,
    preferredOrderIds
  );

  const stimulusGroupById = new Map<string, SharedStimulusGroup>(
    (exam.stimulusGroups || []).map((g) => [g.id, g])
  );

  // Build display question numbers per stimulus group
  const stimulusNumbersMap = new Map<string, number[]>();
  orderedQuestions.forEach((q, idx) => {
    const stim = q.stimulusGroupId ? stimulusGroupById.get(q.stimulusGroupId) : undefined;
    if (stim) {
      const arr = stimulusNumbersMap.get(stim.id) || [];
      arr.push(idx + 1);
      stimulusNumbersMap.set(stim.id, arr);
    }
  });

  const seenStimulusIds = new Set<string>();
  const gradingResultsMap: Record<string, QuestionGradingResult> =
    (safeAttempt?.gradingResults as Record<string, QuestionGradingResult>) || {};

  const paperQuestions: ExamPaperQuestionItem[] = orderedQuestions.map((rawQuestion, idx) => {
    const displayNumber = idx + 1;
    const questionId = rawQuestion.id || rawQuestion.questionId || `q_${displayNumber}`;
    const safeQuestion = isStudent
      ? stripAnswerKeysFromQuestionForStudent(rawQuestion)
      : rawQuestion;

    const qType = getQuestionType(safeQuestion);
    const isFourStatementTrueFalse =
      qType === 'true_false' &&
      (safeQuestion.sectionId === 'part_2_tf' ||
        (Array.isArray(safeQuestion.options) && safeQuestion.options.length === 4) ||
        Boolean(!isStudent && rawQuestion.statementAnswers));

    const sectionKey: StandardExamSectionId | 'essay' =
      qType === 'essay' ? 'essay' : inferStandardSectionId(safeQuestion);
    const sectionMeta = getSectionMeta(sectionKey, exam);

    const stimulusGroup = rawQuestion.stimulusGroupId
      ? stimulusGroupById.get(rawQuestion.stimulusGroupId)
      : undefined;

    let renderFullStimulus = false;
    let renderCompactStimulusRef = false;
    const stimulusDisplayNumbers = stimulusGroup
      ? stimulusNumbersMap.get(stimulusGroup.id) || [displayNumber]
      : [];

    if (stimulusGroup) {
      if (!seenStimulusIds.has(stimulusGroup.id)) {
        seenStimulusIds.add(stimulusGroup.id);
        renderFullStimulus = true;
      } else {
        renderCompactStimulusRef = true;
      }
    }

    const gradingResult = includeStudentAnswers ? gradingResultsMap[questionId] : undefined;
    const rawStudentAnswer = includeStudentAnswers
      ? extractRawStudentAnswer(safeAttempt, questionId, gradingResult)
      : undefined;

    const selectedTokens = includeStudentAnswers
      ? resolveSelectedOptionTokens(rawStudentAnswer)
      : [];

    const teacherStmtMap: Partial<Record<TrueFalseStatementKey, boolean>> = includeAnswerKey
      ? extractStatementAnswersMap(rawQuestion)
      : {};
    const rawOptions = Array.isArray(rawQuestion.options) ? rawQuestion.options : [];
    const safeOptions = Array.isArray(safeQuestion.options) ? safeQuestion.options : [];

    // Resolve teacher-only MCQ correct answer tokens if needed
    const teacherCorrectAnswerFallback = includeAnswerKey
      ? Array.isArray(rawQuestion.correctAnswer)
        ? rawQuestion.correctAnswer.map((v: unknown) => String(v ?? '').trim().toLowerCase())
        : rawQuestion.correctAnswer
        ? [String(rawQuestion.correctAnswer).trim().toLowerCase()]
        : []
      : [];

    const mappedOptions: ExamPaperOptionItem[] =
      qType === 'single_choice' || qType === 'multiple_choice'
        ? safeOptions.map((opt: QuestionOption, optIdx: number) => {
            const label = getOptionLabel(opt, optIdx, false).toUpperCase();
            const text = getOptionText(opt);
            const isSelectedByStudent =
              includeStudentAnswers &&
              selectedTokens.some((tok) => isOptionMatchedByToken(opt, optIdx, tok));

            let isCorrectForTeacher: boolean | undefined = undefined;
            if (includeAnswerKey) {
              const rawOpt = rawOptions[optIdx];
              const byFlag = Boolean(rawOpt?.isCorrect);
              const byFallback = teacherCorrectAnswerFallback.some(
                (tok: string) =>
                  tok === label.toLowerCase() ||
                  (opt.id && tok === String(opt.id).trim().toLowerCase())
              );
              isCorrectForTeacher = byFlag || byFallback;
            }

            return {
              id: opt.id || label,
              label,
              text,
              diagrams: opt.diagrams,
              isSelectedByStudent,
              isCorrectForTeacher,
            };
          })
        : [];

    const studentTfMap =
      includeStudentAnswers && isFourStatementTrueFalse
        ? parseTrueFalseAnswerRecord(rawStudentAnswer)
        : {};

    const trueFalseStatements: ExamPaperTrueFalseStatementItem[] = isFourStatementTrueFalse
      ? TRUE_FALSE_STATEMENT_KEYS.map((stmtKey, stmtIdx) => {
          const safeOpt =
            safeOptions.find(
              (o: QuestionOption) =>
                o.label?.trim().toLowerCase() === stmtKey ||
                o.id?.trim().toLowerCase() === stmtKey ||
                Boolean(o.id && o.id.toLowerCase().endsWith(`_${stmtKey}`))
            ) || safeOptions[stmtIdx];
          const rawOpt = rawOptions[stmtIdx];
          const text = safeOpt ? getOptionText(safeOpt) : '';
          let correctChoiceForTeacher: boolean | undefined = undefined;
          if (includeAnswerKey) {
            if (typeof teacherStmtMap[stmtKey] === 'boolean') {
              correctChoiceForTeacher = teacherStmtMap[stmtKey];
            } else if (typeof rawOpt?.isCorrect === 'boolean') {
              correctChoiceForTeacher = rawOpt.isCorrect;
            }
          }
          return {
            key: stmtKey,
            text,
            diagrams: safeOpt?.diagrams,
            studentChoice: includeStudentAnswers ? studentTfMap[stmtKey] : undefined,
            correctChoiceForTeacher,
          };
        })
      : [];

    let studentTextAnswer = '';
    if (includeStudentAnswers) {
      if (qType === 'short_answer' || qType === 'fill_in_the_blank' || qType === 'numeric' || qType === 'essay') {
        studentTextAnswer =
          rawStudentAnswer === undefined || rawStudentAnswer === null
            ? ''
            : String(rawStudentAnswer).trim();
      } else if (qType === 'true_false' && !isFourStatementTrueFalse) {
        const rawStr = String(rawStudentAnswer ?? '').trim().toLowerCase();
        if (rawStr === 'true' || rawStr === 'đúng' || rawStr === 'dung') studentTextAnswer = 'Đúng';
        else if (rawStr === 'false' || rawStr === 'sai') studentTextAnswer = 'Sai';
      }
    }

    const isAnswered = includeStudentAnswers
      ? isFourStatementTrueFalse
        ? TRUE_FALSE_STATEMENT_KEYS.some((k) => typeof studentTfMap[k] === 'boolean')
        : qType === 'single_choice' || qType === 'multiple_choice'
        ? selectedTokens.length > 0
        : studentTextAnswer.length > 0
      : false;

    const maxScore = Number(gradingResult?.maxScore ?? safeQuestion.points ?? 0);

    return {
      questionKey: `${questionId}_${displayNumber}`,
      displayNumber,
      question: safeQuestion,
      questionType: qType,
      sectionId: sectionKey,
      sectionTitle: sectionMeta.title,
      stem: getQuestionStem(safeQuestion),
      points: Number(safeQuestion.points ?? 0),
      stimulusGroup,
      stimulusDisplayNumbers,
      renderFullStimulus,
      renderCompactStimulusRef,
      isFourStatementTrueFalse,
      options: mappedOptions,
      trueFalseStatements,
      hasStudentAttemptData: includeStudentAnswers,
      studentTextAnswer,
      isAnswered,
      gradingStatus: includeStudentAnswers ? gradingResult?.gradingStatus : undefined,
      earnedScore: includeStudentAnswers ? gradingResult?.score : undefined,
      maxScore,
      feedback: includeStudentAnswers ? gradingResult?.feedback : undefined,
      teacherAnswerKeySummary: includeAnswerKey
        ? buildTeacherAnswerKeySummary(rawQuestion, isFourStatementTrueFalse)
        : undefined,
      teacherExplanation:
        includeAnswerKey && rawQuestion.explanation ? rawQuestion.explanation.trim() : undefined,
    };
  });

  // Group contiguous section runs so monotonic display numbering 1..N is never broken
  const sections: ExamPaperSection[] = [];
  for (const item of paperQuestions) {
    const lastSec = sections[sections.length - 1];
    if (lastSec && lastSec.sectionKey === item.sectionId) {
      lastSec.questions.push(item);
    } else {
      const meta = getSectionMeta(item.sectionId, exam);
      sections.push({
        id: `${item.sectionId}_${sections.length}`,
        sectionKey: item.sectionId,
        title: meta.title,
        description: meta.description,
        questions: [item],
      });
    }
  }

  const computedTotalPoints =
    typeof exam.totalPoints === 'number' && exam.totalPoints > 0
      ? exam.totalPoints
      : Math.round(paperQuestions.reduce((sum, q) => sum + (q.points || 0), 0) * 100) / 100;

  return {
    examId: exam.id,
    title: exam.title || 'Đề thi trực tuyến',
    subjectName: exam.subjectName || 'Tổng hợp',
    grade: formatExamGradeLabel(exam.gradeLevel),
    description: exam.description,
    durationMinutes: Number(exam.durationMinutes || 45),
    totalQuestions: paperQuestions.length,
    totalPoints: computedTotalPoints,
    viewerRole: options.viewerRole,
    includeStudentAnswers,
    includeAnswerKey,
    attemptMeta:
      includeStudentAnswers && safeAttempt
        ? {
            attemptId: safeAttempt.id,
            attemptNumber: safeAttempt.attemptNumber || 1,
            studentName: options.studentName || safeAttempt.studentName,
            studentClassName: options.studentClassName || safeAttempt.className,
            score: typeof safeAttempt.score === 'number' ? safeAttempt.score : undefined,
            maxScore: Number(safeAttempt.maxScore || computedTotalPoints || 10),
            submittedAt:
              safeAttempt.submitTime || safeAttempt.submittedAt || safeAttempt.updatedAt,
            correctCount: safeAttempt.correctCount,
            wrongCount: safeAttempt.wrongCount,
            unansweredCount: safeAttempt.unansweredCount,
          }
        : undefined,
    sections,
    questions: paperQuestions,
  };
}

/**
 * Generates a clean, filesystem-friendly PDF document title used as the browser's
 * suggested Save-as-PDF filename when printing.
 */
export function buildExamPdfDocumentTitle(
  exam: Pick<Examination, 'title' | 'subjectName'>,
  options?: { includeStudentAnswers?: boolean; includeAnswerKey?: boolean }
): string {
  const baseTitle = (exam.title || exam.subjectName || 'De_thi')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const suffix = options?.includeStudentAnswers
    ? ' - Kem bai lam'
    : options?.includeAnswerKey
    ? ' - Kem dap an'
    : ' - De thi';

  const combined = `${baseTitle}${suffix}`.trim();
  return combined.length > 90 ? combined.slice(0, 90).trim() : combined;
}

/**
 * Formats an exam's grade level without ever duplicating the "Khối" or "Lớp" prefix
 * (e.g. "Khối 12" -> "Khối 12", "12" -> "Khối 12", "Khối Khối 12" -> "Khối 12").
 */
export function formatExamGradeLabel(rawGrade?: string): string | undefined {
  if (!rawGrade || typeof rawGrade !== 'string') return undefined;
  let cleaned = rawGrade.trim().replace(/\s+/g, ' ');
  if (!cleaned) return undefined;
  // Collapse any accidentally repeated "Khối" prefix
  cleaned = cleaned.replace(/^(khối\s+){2,}/i, 'Khối ');
  if (/^(khối|lớp)\b/i.test(cleaned)) {
    return cleaned;
  }
  return `Khối ${cleaned}`;
}
