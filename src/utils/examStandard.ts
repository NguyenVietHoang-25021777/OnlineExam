import type {
  Examination,
  ExamQuestion,
  ExamResultReleaseMode,
  ExamSectionConfig,
  ExamSectionScoreBreakdown,
  ExamTemplateType,
  Question,
  QuestionGradingResult,
  QuestionOption,
  StandardExamSectionId,
  TrueFalseStatementKey,
} from '../types/index.js';

export const TRUE_FALSE_STATEMENT_KEYS: TrueFalseStatementKey[] = ['a', 'b', 'c', 'd'];

export const STANDARD_10PT_SECTIONS: ExamSectionConfig[] = [
  {
    id: 'part_1_mcq',
    title: 'Phần I — Trắc nghiệm nhiều phương án lựa chọn',
    description: 'Thí sinh trả lời từ câu 1 đến câu 18. Mỗi câu hỏi thí sinh chỉ chọn một phương án đúng (0.25 điểm / câu).',
    questionType: 'single_choice',
    questionCount: 18,
    pointsPerQuestion: 0.25,
    maxPoints: 4.5,
    totalPoints: 4.5,
  },
  {
    id: 'part_2_tf',
    title: 'Phần II — Trắc nghiệm Đúng / Sai',
    description: 'Thí sinh trả lời từ câu 1 đến câu 4. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn Đúng hoặc Sai (tối đa 1.0 điểm / câu).',
    questionType: 'true_false',
    questionCount: 4,
    pointsPerQuestion: 1.0,
    maxPoints: 4.0,
    totalPoints: 4.0,
  },
  {
    id: 'part_3_short',
    title: 'Phần III — Trắc nghiệm trả lời ngắn',
    description: 'Thí sinh trả lời từ câu 1 đến câu 6. Đáp án từ 1 đến 4 ký tự (0.25 điểm / câu).',
    questionType: 'short_answer',
    questionCount: 6,
    pointsPerQuestion: 0.25,
    maxPoints: 1.5,
    totalPoints: 1.5,
  },
];

export const STANDARD_10PT_TOTAL_QUESTIONS = 28;
export const STANDARD_10PT_TOTAL_POINTS = 10.0;

export function getQuestionStem(q: Partial<Question>): string {
  return (q.content || q.questionText || '').trim();
}

export function getQuestionType(q: Partial<Question>): Question['questionType'] {
  return q.type || q.questionType || 'single_choice';
}

export function getOptionText(opt: Partial<QuestionOption>): string {
  return (opt.content ?? opt.text ?? '').trim();
}

export function getOptionLabel(opt: Partial<QuestionOption>, fallbackIndex?: number, isTrueFalse?: boolean): string {
  if (opt.label) return opt.label;
  if (opt.id && /^[A-Da-d]$/.test(opt.id)) return opt.id;
  if (typeof fallbackIndex === 'number') {
    return isTrueFalse
      ? TRUE_FALSE_STATEMENT_KEYS[fallbackIndex] || String(fallbackIndex + 1)
      : ['A', 'B', 'C', 'D', 'E', 'F'][fallbackIndex] || String(fallbackIndex + 1);
  }
  return opt.id || '';
}

/**
 * Exact partial-credit lookup table for a 4-statement True/False question (Part II):
 * 0 correct -> 0 points
 * 1 correct -> 0.1 points
 * 2 correct -> 0.25 points
 * 3 correct -> 0.5 points
 * 4 correct -> 1.0 point
 */
export function calculateTrueFalse4StatementScore(correctCount: number, maxPoints: number = 1.0): number {
  let baseScore = 0;
  switch (correctCount) {
    case 4:
      baseScore = 1.0;
      break;
    case 3:
      baseScore = 0.5;
      break;
    case 2:
      baseScore = 0.25;
      break;
    case 1:
      baseScore = 0.1;
      break;
    case 0:
    default:
      baseScore = 0;
      break;
  }
  const scaled = baseScore * (maxPoints / 1.0);
  return Math.round(scaled * 10000) / 10000;
}

/**
 * Normalizes a short-answer string for comparison:
 * - trims leading/trailing whitespace and collapses internal whitespace
 * - normalizes Unicode minus signs (−, –, —) to ASCII '-'
 * - converts decimal comma to decimal dot for numeric answers (e.g., "1,5" -> "1.5", "-2,3" -> "-2.3", ",5" -> "0.5")
 * - canonicalizes equivalent numeric decimals (e.g., "+5" -> "5", "10.0" -> "10", "1.50" -> "1.5", "-0.0" -> "0")
 *   without stripping leading zeros from integer codes (e.g., "0123" stays "0123")
 * - lowercases characters for case-insensitive matching
 */
export function normalizeShortAnswer(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw)
    .trim()
    .replace(/\s+/g, '')
    .replace(/[\u2212\u2013\u2014]/g, '-');
  if (!str) return '';
  if (/^[+-]?(?:\d+,\d+|,\d+)$/.test(str)) {
    str = str.replace(',', '.');
  }
  if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(str)) {
    if (str.startsWith('+')) {
      str = str.slice(1);
    }
    if (str.startsWith('.')) {
      str = `0${str}`;
    } else if (str.startsWith('-.')) {
      str = `-0${str.slice(1)}`;
    }
    if (str.includes('.')) {
      str = str.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
    }
    if (str === '-0') {
      str = '0';
    }
  }
  return str.toLowerCase();
}

export interface ShortAnswerValidationResult {
  valid: boolean;
  isEmpty: boolean;
  normalized: string;
  length: number;
  error?: string;
}

/**
 * Validates Part III short-answer input according to the 1–4 character rule:
 * - Empty input is treated as unanswered (valid in exam attempt, isEmpty = true).
 * - Non-empty input must be 1 to 4 characters after trimming.
 * - Inputs longer than 4 characters are rejected (never silently truncated).
 */
export function validateShortAnswerInput(
  raw: unknown,
  requireNonEmptyForAnswerKey: boolean = false
): ShortAnswerValidationResult {
  const str = raw === null || raw === undefined ? '' : String(raw).trim();
  if (str.length === 0) {
    if (requireNonEmptyForAnswerKey) {
      return {
        valid: false,
        isEmpty: true,
        normalized: '',
        length: 0,
        error: 'Đáp án trả lời ngắn không được để trống (yêu cầu từ 1 đến 4 ký tự).',
      };
    }
    return {
      valid: true,
      isEmpty: true,
      normalized: '',
      length: 0,
    };
  }

  if (str.length > 4) {
    return {
      valid: false,
      isEmpty: false,
      normalized: normalizeShortAnswer(str),
      length: str.length,
      error: `Đáp án trả lời ngắn vượt quá giới hạn 4 ký tự (hiện tại: ${str.length} ký tự). Hệ thống không tự động cắt bớt ký tự.`,
    };
  }

  return {
    valid: true,
    isEmpty: false,
    normalized: normalizeShortAnswer(str),
    length: str.length,
  };
}

/**
 * Ensures a True/False question has 4 statements labeled a, b, c, d.
 */
export function ensureFourStatements(
  options?: QuestionOption[],
  statementAnswers?: Record<string, boolean>
): QuestionOption[] {
  return TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
    const existing =
      options?.find(
        (o) =>
          o.label?.toLowerCase() === key ||
          o.id?.toLowerCase() === key ||
          o.id?.endsWith(`_${key}`)
      ) || options?.[idx];
    const isCorrect =
      statementAnswers && typeof statementAnswers[key] === 'boolean'
        ? statementAnswers[key]
        : typeof existing?.isCorrect === 'boolean'
        ? existing.isCorrect
        : false;
    const textVal = existing?.content ?? existing?.text ?? '';
    return {
      id: existing?.id || key,
      label: key,
      text: textVal,
      content: textVal,
      isCorrect,
      ...(existing?.diagrams && existing.diagrams.length > 0
        ? { diagrams: existing.diagrams }
        : {}),
    };
  });
}

/**
 * Extracts the boolean map { a, b, c, d } from a question's statementAnswers or options.
 */
export function extractStatementAnswersMap(
  question: Partial<Question | ExamQuestion>
): Record<TrueFalseStatementKey, boolean | undefined> {
  const result: Record<TrueFalseStatementKey, boolean | undefined> = {
    a: undefined,
    b: undefined,
    c: undefined,
    d: undefined,
  };

  if (question.statementAnswers && typeof question.statementAnswers === 'object') {
    for (const key of TRUE_FALSE_STATEMENT_KEYS) {
      if (typeof question.statementAnswers[key] === 'boolean') {
        result[key] = question.statementAnswers[key];
      }
    }
  }

  if (Array.isArray(question.options) && question.options.length >= 4) {
    TRUE_FALSE_STATEMENT_KEYS.forEach((key, idx) => {
      if (result[key] === undefined) {
        const opt =
          question.options?.find((o) => {
            const oLabel = o.label?.trim().toLowerCase();
            const oId = o.id?.trim().toLowerCase();
            return oLabel === key || oId === key || Boolean(oId && oId.endsWith(`_${key}`));
          }) || question.options?.[idx];
        if (opt && typeof opt.isCorrect === 'boolean') {
          result[key] = opt.isCorrect;
        }
      }
    });
  }

  return result;
}

/**
 * Infers which standardized section a question belongs to.
 */
export function inferStandardSectionId(
  question: Partial<Question | ExamQuestion>
): StandardExamSectionId {
  if (question.sectionId) return question.sectionId;
  const qType = getQuestionType(question);
  if (qType === 'true_false') return 'part_2_tf';
  if (qType === 'short_answer' || qType === 'fill_in_the_blank' || qType === 'numeric') {
    return 'part_3_short';
  }
  return 'part_1_mcq';
}

export const CUSTOM_EXAM_TYPE_WEIGHTS: Record<StandardExamSectionId, number> = {
  part_1_mcq: 1,
  part_2_tf: 4,
  part_3_short: 1,
};

export const CUSTOM_EXAM_DEFAULT_MAX_POINTS = 10;

export function getCustomExamQuestionWeight(
  question: Partial<Question | ExamQuestion>
): number {
  const secId = inferStandardSectionId(question);
  return CUSTOM_EXAM_TYPE_WEIGHTS[secId] ?? 1;
}

export interface CustomExamPointDistribution {
  targetTotalPoints: number;
  totalWeight: number;
  unitPoint: number;
  counts: Record<StandardExamSectionId, number>;
  pointsPerType: Record<StandardExamSectionId, number>;
  pointsByIndex: number[];
  actualTotalPoints: number;
}

/**
 * Formats a point value cleanly for display without trailing zeros (e.g. 2.5, 0.25, 3.33).
 */
export function formatExamPoints(points: number, maxDecimals: number = 2): string {
  if (!Number.isFinite(points)) return '0';
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(points * factor) / factor;
  return Number(rounded.toFixed(maxDecimals)).toString();
}

/**
 * Computes weighted auto-balanced points for custom exams so total max points equals targetTotalPoints (default 10).
 * Type weights:
 * - Multiple choice (part_1_mcq): 1
 * - True/False 4 statements (part_2_tf): 4 (retains 10% / 25% / 50% / 100% partial-credit rule)
 * - Short answer (part_3_short): 1
 */
export function calculateCustomExamPointDistribution(
  questions: Array<Partial<Question | ExamQuestion>>,
  targetTotalPoints: number = CUSTOM_EXAM_DEFAULT_MAX_POINTS
): CustomExamPointDistribution {
  const safeTarget =
    Number.isFinite(targetTotalPoints) && targetTotalPoints > 0
      ? Math.round(targetTotalPoints * 10000) / 10000
      : CUSTOM_EXAM_DEFAULT_MAX_POINTS;

  const counts: Record<StandardExamSectionId, number> = {
    part_1_mcq: 0,
    part_2_tf: 0,
    part_3_short: 0,
  };

  if (!Array.isArray(questions) || questions.length === 0) {
    return {
      targetTotalPoints: safeTarget,
      totalWeight: 0,
      unitPoint: 0,
      counts,
      pointsPerType: { part_1_mcq: 0, part_2_tf: 0, part_3_short: 0 },
      pointsByIndex: [],
      actualTotalPoints: 0,
    };
  }

  const weights = questions.map((q) => {
    const secId = inferStandardSectionId(q);
    counts[secId] = (counts[secId] || 0) + 1;
    return CUSTOM_EXAM_TYPE_WEIGHTS[secId] ?? 1;
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const exactUnitPoint = totalWeight > 0 ? safeTarget / totalWeight : 0;

  // Use 4-decimal precision (0.0001) so repeating decimals stay fair per question
  // while absorbing any sub-0.001 rounding residual on the final question so sum === safeTarget.
  const SCALE = 10000;
  const targetUnits = Math.round(safeTarget * SCALE);
  const rawUnits = weights.map((w) => Math.round(((safeTarget * w) / totalWeight) * SCALE));
  const sumUnits = rawUnits.reduce((acc, u) => acc + u, 0);
  const residualUnits = targetUnits - sumUnits;
  if (residualUnits !== 0 && rawUnits.length > 0) {
    rawUnits[rawUnits.length - 1] += residualUnits;
  }

  const pointsByIndex = rawUnits.map((u) => u / SCALE);
  const actualTotalPoints = Math.round(pointsByIndex.reduce((acc, p) => acc + p, 0) * 100) / 100;
  const round4 = (n: number) => Math.round(n * SCALE) / SCALE;

  return {
    targetTotalPoints: safeTarget,
    totalWeight,
    unitPoint: round4(exactUnitPoint),
    counts,
    pointsPerType: {
      part_1_mcq: counts.part_1_mcq > 0 ? round4(exactUnitPoint * CUSTOM_EXAM_TYPE_WEIGHTS.part_1_mcq) : 0,
      part_2_tf: counts.part_2_tf > 0 ? round4(exactUnitPoint * CUSTOM_EXAM_TYPE_WEIGHTS.part_2_tf) : 0,
      part_3_short: counts.part_3_short > 0 ? round4(exactUnitPoint * CUSTOM_EXAM_TYPE_WEIGHTS.part_3_short) : 0,
    },
    pointsByIndex,
    actualTotalPoints,
  };
}

/**
 * Returns a new array of questions with `points` auto-balanced by type weight
 * (MCQ = 1, True/False = 4, Short Answer = 1) so total points equals targetTotalPoints (default 10).
 */
export function balanceCustomExamQuestionPoints<T extends Partial<Question | ExamQuestion>>(
  questions: T[],
  targetTotalPoints: number = CUSTOM_EXAM_DEFAULT_MAX_POINTS
): T[] {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const distribution = calculateCustomExamPointDistribution(questions, targetTotalPoints);
  return questions.map((q, idx) => ({
    ...q,
    points: distribution.pointsByIndex[idx],
  }));
}

/**
 * Checks whether an existing list of custom exam questions already matches the weighted
 * balanced distribution for targetTotalPoints (within 0.005 tolerance).
 */
export function isCustomExamPointsAutoBalanced(
  questions: Array<Partial<Question | ExamQuestion>>,
  targetTotalPoints: number = CUSTOM_EXAM_DEFAULT_MAX_POINTS
): boolean {
  if (!Array.isArray(questions) || questions.length === 0) return true;
  const dist = calculateCustomExamPointDistribution(questions, targetTotalPoints);
  return questions.every((q, idx) => {
    const pts = Number(q.points);
    if (!Number.isFinite(pts)) return false;
    return Math.abs(pts - dist.pointsByIndex[idx]) <= 0.005;
  });
}

export interface ExamValidationIssue {
  sectionId?: StandardExamSectionId;
  questionId?: string;
  questionOrder?: number;
  message: string;
}

export interface ExamPublishValidationResult {
  valid: boolean;
  totalQuestions: number;
  totalPoints: number;
  issues: ExamValidationIssue[];
  sectionCounts: Record<StandardExamSectionId, number>;
}

/**
 * Validates an examination before publishing.
 */
export function validateExaminationForPublish(
  exam: Partial<Examination>
): ExamPublishValidationResult {
  const issues: ExamValidationIssue[] = [];
  const questions = Array.isArray(exam.questions) ? exam.questions : [];
  const templateType: ExamTemplateType =
    exam.examTemplateType || exam.templateType || 'custom';

  const sectionCounts: Record<StandardExamSectionId, number> = {
    part_1_mcq: 0,
    part_2_tf: 0,
    part_3_short: 0,
  };

  let calculatedTotalPoints = 0;

  const seenIds = new Set<string>();
  questions.forEach((q, idx) => {
    const qId = q.questionId || q.id || `idx_${idx}`;
    if (seenIds.has(qId)) {
      issues.push({
        questionId: qId,
        questionOrder: idx + 1,
        message: `Câu hỏi số ${idx + 1} bị trùng lặp ID (${qId}). Hệ thống không cho phép nhân bản câu hỏi tự động.`,
      });
    }
    seenIds.add(qId);
  });

  questions.forEach((q, idx) => {
    const qNum = idx + 1;
    const secId = inferStandardSectionId(q);
    const qType = getQuestionType(q);
    const stem = getQuestionStem(q);
    sectionCounts[secId] = (sectionCounts[secId] || 0) + 1;
    calculatedTotalPoints += Number(q.points || 0);

    const hasStemMedia =
      (Array.isArray(q.diagrams) && q.diagrams.length > 0) ||
      (Array.isArray(q.images) && q.images.length > 0);

    if (!stem && !hasStemMedia) {
      issues.push({
        sectionId: secId,
        questionId: q.id,
        questionOrder: qNum,
        message: `Câu ${qNum}: Chưa nhập nội dung câu hỏi hoặc hình ảnh minh họa.`,
      });
    }

    if (templateType === 'standard_10pt') {
      if (secId === 'part_1_mcq') {
        if (qType !== 'multiple_choice' && qType !== 'single_choice') {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần I): Phải là câu hỏi trắc nghiệm 1 đáp án đúng.`,
          });
        }
        if (Math.abs(Number(q.points) - 0.25) > 0.001) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần I): Điểm số phải đúng 0.25 điểm (hiện tại: ${q.points}).`,
          });
        }
        const opts = Array.isArray(q.options) ? q.options : [];
        if (opts.length < 2) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần I): Cần ít nhất 2 phương án lựa chọn (khuyến nghị 4 phương án A, B, C, D).`,
          });
        }
        const emptyOpt = opts.find(
          (o) => !getOptionText(o) && !(Array.isArray(o.diagrams) && o.diagrams.length > 0)
        );
        if (emptyOpt) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần I): Phương án ${getOptionLabel(emptyOpt)} chưa có nội dung hoặc hình ảnh.`,
          });
        }
        const correctOpts = opts.filter((o) => o.isCorrect);
        const hasCorrectAnswerStr = typeof q.correctAnswer === 'string' && q.correctAnswer.trim().length > 0;
        if (correctOpts.length !== 1 && !hasCorrectAnswerStr) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần I): Phải chọn đúng 1 đáp án đúng (A, B, C hoặc D).`,
          });
        }
      } else if (secId === 'part_2_tf') {
        if (qType !== 'true_false') {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần II): Phải là câu hỏi Đúng/Sai 4 mệnh đề a, b, c, d.`,
          });
        }
        if (Math.abs(Number(q.points) - 1.0) > 0.001) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần II): Điểm tối đa phải đúng 1.0 điểm (hiện tại: ${q.points}).`,
          });
        }
        const opts = Array.isArray(q.options) ? q.options : [];
        if (opts.length !== 4) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần II): Phải có đủ 4 mệnh đề a), b), c), d) (hiện có ${opts.length}).`,
          });
        } else {
          opts.forEach((o, sIdx) => {
            const label = TRUE_FALSE_STATEMENT_KEYS[sIdx];
            const hasOptMedia = Array.isArray(o.diagrams) && o.diagrams.length > 0;
            if (!getOptionText(o) && !hasOptMedia) {
              issues.push({
                sectionId: secId,
                questionId: q.id,
                questionOrder: qNum,
                message: `Câu ${qNum} (Phần II): Mệnh đề ${label}) chưa có nội dung hoặc hình ảnh.`,
              });
            }
          });
        }
        const stmtMap = extractStatementAnswersMap(q);
        for (const key of TRUE_FALSE_STATEMENT_KEYS) {
          if (typeof stmtMap[key] !== 'boolean') {
            issues.push({
              sectionId: secId,
              questionId: q.id,
              questionOrder: qNum,
              message: `Câu ${qNum} (Phần II): Mệnh đề ${key}) chưa được cấu hình đáp án Đúng hoặc Sai.`,
            });
          }
        }
      } else if (secId === 'part_3_short') {
        if (qType !== 'short_answer' && qType !== 'fill_in_the_blank' && qType !== 'numeric') {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần III): Phải là câu hỏi trả lời ngắn.`,
          });
        }
        if (Math.abs(Number(q.points) - 0.25) > 0.001) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần III): Điểm số phải đúng 0.25 điểm (hiện tại: ${q.points}).`,
          });
        }
        const primaryAnswer = Array.isArray(q.correctAnswer)
          ? q.correctAnswer[0]
          : q.correctAnswer;
        const valRes = validateShortAnswerInput(primaryAnswer, true);
        if (!valRes.valid) {
          issues.push({
            sectionId: secId,
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum} (Phần III): ${valRes.error}`,
          });
        }
        if (Array.isArray(q.acceptedAnswers)) {
          q.acceptedAnswers.forEach((alt) => {
            if (alt && String(alt).trim()) {
              const altRes = validateShortAnswerInput(alt, true);
              if (!altRes.valid) {
                issues.push({
                  sectionId: secId,
                  questionId: q.id,
                  questionOrder: qNum,
                  message: `Câu ${qNum} (Phần III) - Đáp án phụ "${alt}": ${altRes.error}`,
                });
              }
            }
          });
        }
      }
    } else {
      if (qType === 'multiple_choice' || qType === 'single_choice') {
        const opts = Array.isArray(q.options) ? q.options : [];
        const hasCorrect =
          opts.some((o) => o.isCorrect) ||
          (typeof q.correctAnswer === 'string' && q.correctAnswer.trim() !== '');
        if (!hasCorrect) {
          issues.push({
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum}: Chưa cấu hình đáp án đúng cho câu trắc nghiệm.`,
          });
        }
      } else if (qType === 'true_false') {
        const opts = Array.isArray(q.options) ? q.options : [];
        if (opts.length === 4) {
          const stmtMap = extractStatementAnswersMap(q);
          for (const key of TRUE_FALSE_STATEMENT_KEYS) {
            if (typeof stmtMap[key] !== 'boolean') {
              issues.push({
                questionId: q.id,
                questionOrder: qNum,
                message: `Câu ${qNum}: Mệnh đề ${key}) chưa chọn Đúng/Sai.`,
              });
            }
          }
        } else if (q.correctAnswer === undefined || q.correctAnswer === '') {
          issues.push({
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum}: Chưa cấu hình đáp án Đúng/Sai.`,
          });
        }
      } else if (qType === 'short_answer' || qType === 'fill_in_the_blank' || qType === 'numeric') {
        const primaryAnswer = Array.isArray(q.correctAnswer) ? q.correctAnswer[0] : q.correctAnswer;
        const valRes = validateShortAnswerInput(primaryAnswer, true);
        if (!valRes.valid) {
          issues.push({
            questionId: q.id,
            questionOrder: qNum,
            message: `Câu ${qNum}: ${valRes.error}`,
          });
        }
      }
    }
  });

  if (templateType === 'standard_10pt') {
    if (sectionCounts.part_1_mcq !== 18) {
      issues.push({
        sectionId: 'part_1_mcq',
        message: `Phần I yêu cầu đúng 18 câu trắc nghiệm (hiện có ${sectionCounts.part_1_mcq}/18 câu).`,
      });
    }
    if (sectionCounts.part_2_tf !== 4) {
      issues.push({
        sectionId: 'part_2_tf',
        message: `Phần II yêu cầu đúng 4 câu Đúng/Sai (hiện có ${sectionCounts.part_2_tf}/4 câu).`,
      });
    }
    if (sectionCounts.part_3_short !== 6) {
      issues.push({
        sectionId: 'part_3_short',
        message: `Phần III yêu cầu đúng 6 câu trả lời ngắn (hiện có ${sectionCounts.part_3_short}/6 câu).`,
      });
    }
    if (questions.length !== STANDARD_10PT_TOTAL_QUESTIONS) {
      issues.push({
        message: `Đề thi chuẩn 10 điểm phải có tổng cộng ${STANDARD_10PT_TOTAL_QUESTIONS} câu hỏi (hiện có ${questions.length} câu).`,
      });
    }
    if (Math.abs(calculatedTotalPoints - STANDARD_10PT_TOTAL_POINTS) > 0.001) {
      issues.push({
        message: `Tổng điểm đề thi chuẩn phải đúng ${STANDARD_10PT_TOTAL_POINTS} điểm (hiện tại: ${Math.round(calculatedTotalPoints * 100) / 100} điểm).`,
      });
    }
  } else if (questions.length === 0) {
    issues.push({
      message: 'Đề thi phải có ít nhất 1 câu hỏi trước khi xuất bản.',
    });
  }

  return {
    valid: issues.length === 0,
    totalQuestions: questions.length,
    totalPoints: Math.round(calculatedTotalPoints * 100) / 100,
    issues,
    sectionCounts,
  };
}

export interface ProtectedAnswerKeyEntry {
  questionId: string;
  id: string;
  type: Question['questionType'];
  sectionId?: StandardExamSectionId;
  points: number;
  correctAnswer?: string | string[];
  acceptedAnswers?: string[];
  statementAnswers?: Record<TrueFalseStatementKey, boolean>;
  optionCorrectMap?: Record<string, boolean>;
  explanation?: string;
}

export interface ProtectedExamAnswerKeyDocument {
  examId: string;
  teacherId?: string;
  examTemplateType: ExamTemplateType;
  resultReleaseMode: ExamResultReleaseMode;
  totalPoints: number;
  updatedAt: string;
  entries: Record<string, ProtectedAnswerKeyEntry>;
}

export function buildProtectedAnswerKeyDocument(exam: Examination): ProtectedExamAnswerKeyDocument {
  const entries: Record<string, ProtectedAnswerKeyEntry> = {};
  (exam.questions || []).forEach((q) => {
    const qKey = q.id || q.questionId || '';
    const qType = getQuestionType(q);
    const optionCorrectMap: Record<string, boolean> = {};
    (q.options || []).forEach((opt, idx) => {
      if (opt.id) optionCorrectMap[opt.id] = Boolean(opt.isCorrect);
      const lbl = getOptionLabel(opt, idx, qType === 'true_false');
      if (lbl) optionCorrectMap[`label_${lbl}`] = Boolean(opt.isCorrect);
    });

    const stmtMapRaw = extractStatementAnswersMap(q);
    const isFourStatementTf =
      qType === 'true_false' &&
      ((Array.isArray(q.options) && q.options.length === 4) ||
        TRUE_FALSE_STATEMENT_KEYS.some((k) => typeof stmtMapRaw[k] === 'boolean'));
    const statementAnswers: Record<TrueFalseStatementKey, boolean> | undefined = isFourStatementTf
      ? {
          a: Boolean(stmtMapRaw.a),
          b: Boolean(stmtMapRaw.b),
          c: Boolean(stmtMapRaw.c),
          d: Boolean(stmtMapRaw.d),
        }
      : undefined;

    entries[qKey] = {
      questionId: q.questionId || q.id,
      id: q.id,
      type: qType,
      sectionId: q.sectionId || inferStandardSectionId(q),
      points: Number(q.points || 0),
      correctAnswer: q.correctAnswer,
      acceptedAnswers: q.acceptedAnswers,
      statementAnswers,
      optionCorrectMap,
      explanation: q.explanation,
    };
    if (q.questionId && q.questionId !== qKey) {
      entries[q.questionId] = entries[qKey];
    }
  });

  return {
    examId: exam.id,
    ...(exam.teacherId ? { teacherId: exam.teacherId } : {}),
    examTemplateType: exam.examTemplateType || exam.templateType || 'custom',
    resultReleaseMode: exam.resultReleaseMode || 'score_only',
    totalPoints: Number(exam.totalPoints || 10),
    updatedAt: new Date().toISOString(),
    entries,
  };
}

export function stripAnswerKeysFromExamination(exam: Examination): Examination {
  const sanitizedQuestions: ExamQuestion[] = (exam.questions || []).map((q) => {
    const qType = getQuestionType(q);
    const cleanOptions = Array.isArray(q.options)
      ? q.options.map((opt, idx) => {
          const txt = getOptionText(opt);
          const lbl = getOptionLabel(opt, idx, qType === 'true_false');
          return {
            id: opt.id || lbl,
            label: lbl,
            text: txt,
            content: txt,
            ...(Array.isArray(opt.diagrams) && opt.diagrams.length > 0
              ? { diagrams: opt.diagrams }
              : {}),
          };
        })
      : [];

    const stem = getQuestionStem(q);
    const copy: ExamQuestion = {
      ...q,
      questionText: stem,
      content: stem,
      questionType: qType,
      type: qType,
      options: cleanOptions,
    };
    delete copy.correctAnswer;
    delete copy.acceptedAnswers;
    delete copy.statementAnswers;
    delete copy.explanation;
    return copy;
  });

  return {
    ...exam,
    ...(Array.isArray(exam.stimulusGroups) && exam.stimulusGroups.length > 0
      ? { stimulusGroups: exam.stimulusGroups }
      : {}),
    questions: sanitizedQuestions,
  };
}

export function mergeAnswerKeysIntoExamination(
  exam: Examination,
  keyDoc?: ProtectedExamAnswerKeyDocument | null
): Examination {
  if (!keyDoc || !keyDoc.entries) return exam;

  const mergedQuestions: ExamQuestion[] = (exam.questions || []).map((q) => {
    const entry = keyDoc.entries[q.id] || (q.questionId ? keyDoc.entries[q.questionId] : undefined);
    if (!entry) return q;

    const qType = getQuestionType(q);
    const mergedOptions = Array.isArray(q.options)
      ? q.options.map((opt, idx) => {
          const lbl = getOptionLabel(opt, idx, qType === 'true_false');
          const normalizedLbl = lbl.trim().toLowerCase() as TrueFalseStatementKey;
          const normalizedId = String(opt.id || '').trim().toLowerCase();
          const idSuffixKey = TRUE_FALSE_STATEMENT_KEYS.find(
            (k) => normalizedId === k || normalizedId.endsWith(`_${k}`)
          );
          const stmtKey: TrueFalseStatementKey | undefined = TRUE_FALSE_STATEMENT_KEYS.includes(
            normalizedLbl
          )
            ? normalizedLbl
            : idSuffixKey || TRUE_FALSE_STATEMENT_KEYS[idx];
          let isCorrect = opt.isCorrect;
          if (
            qType === 'true_false' &&
            entry.statementAnswers &&
            stmtKey &&
            typeof entry.statementAnswers[stmtKey] === 'boolean'
          ) {
            isCorrect = entry.statementAnswers[stmtKey];
          } else if (entry.optionCorrectMap) {
            if (opt.id && typeof entry.optionCorrectMap[opt.id] === 'boolean') {
              isCorrect = entry.optionCorrectMap[opt.id];
            } else if (lbl && typeof entry.optionCorrectMap[`label_${lbl}`] === 'boolean') {
              isCorrect = entry.optionCorrectMap[`label_${lbl}`];
            }
          }
          const txt = getOptionText(opt);
          return {
            ...opt,
            id: opt.id || lbl,
            label: lbl,
            text: txt,
            content: txt,
            isCorrect: Boolean(isCorrect),
          };
        })
      : q.options;

    return {
      ...q,
      options: mergedOptions,
      correctAnswer: entry.correctAnswer !== undefined ? entry.correctAnswer : q.correctAnswer,
      acceptedAnswers: entry.acceptedAnswers !== undefined ? entry.acceptedAnswers : q.acceptedAnswers,
      statementAnswers: entry.statementAnswers !== undefined ? entry.statementAnswers : q.statementAnswers,
      explanation: entry.explanation !== undefined ? entry.explanation : q.explanation,
    };
  });

  return {
    ...exam,
    questions: mergedQuestions,
  };
}

export interface AuthoritativeExamGradingOutput {
  totalScore: number;
  maxScore: number;
  percentage: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  mcqCorrectCount: number;
  trueFalseCorrectStatementsCount: number;
  shortAnswerCorrectCount: number;
  sectionScores: ExamSectionScoreBreakdown[];
  gradingResults: Record<string, QuestionGradingResult>;
  gradingPending: boolean;
}

/**
 * Normalizes a standard single-choice MCQ answer value:
 * - Single string -> trimmed string
 * - Legacy 1-element array -> trimmed single string
 * - Multi-element array -> null (explicitly invalid for single-choice; never awarded credit)
 */
export function normalizeSingleChoiceAnswer(raw: unknown): string | null {
  if (raw === undefined || raw === null) return '';
  if (Array.isArray(raw)) {
    if (raw.length === 0) return '';
    if (raw.length === 1) return String(raw[0] ?? '').trim();
    return null;
  }
  return String(raw).trim();
}

/**
 * Pure single-choice selection transition: selecting nextOptionId always replaces any prior selection
 * with a single canonical string option ID (never an array or multiple selections).
 */
export function selectSingleChoiceOption(
  currentAnswer: unknown,
  nextOptionId: string,
  allowDeselect: boolean = false
): string {
  const normalizedNext = String(nextOptionId || '').trim();
  if (!normalizedNext) return '';
  const normalizedCurrent = normalizeSingleChoiceAnswer(currentAnswer);
  if (allowDeselect && normalizedCurrent && normalizedCurrent === normalizedNext) {
    return '';
  }
  return normalizedNext;
}

export function hasAuthoritativeAnswerKeys(exam: Partial<Examination> | null | undefined): boolean {
  const questions = Array.isArray(exam?.questions) ? exam!.questions : [];
  const objectiveQuestions = questions.filter((q) => {
    const t = getQuestionType(q);
    return t !== 'essay';
  });
  if (objectiveQuestions.length === 0) return true;

  return objectiveQuestions.every((q) => {
    const t = getQuestionType(q);
    if (t === 'multiple_choice' || t === 'single_choice') {
      const hasCorrectOpt = Array.isArray(q.options) && q.options.some((o) => o.isCorrect === true);
      const hasCorrectAns = Array.isArray(q.correctAnswer)
        ? q.correctAnswer.some((v) => String(v || '').trim().length > 0)
        : typeof q.correctAnswer === 'string' && q.correctAnswer.trim().length > 0;
      return hasCorrectOpt || hasCorrectAns;
    }
    if (t === 'true_false') {
      const stmtMap = extractStatementAnswersMap(q);
      if (TRUE_FALSE_STATEMENT_KEYS.some((k) => typeof stmtMap[k] === 'boolean')) return true;
      const hasCorrectOpt = Array.isArray(q.options) && q.options.some((o) => typeof o.isCorrect === 'boolean');
      const hasCorrectAns =
        typeof q.correctAnswer === 'boolean' ||
        (typeof q.correctAnswer === 'string' && q.correctAnswer.trim().length > 0);
      return hasCorrectOpt || hasCorrectAns;
    }
    // short_answer / numeric / fill_in_the_blank
    const ruleAccepted =
      q.gradingRule && typeof q.gradingRule === 'object' && Array.isArray(q.gradingRule.acceptedAnswers)
        ? q.gradingRule.acceptedAnswers
        : [];
    const hasPrimaryAns = Array.isArray(q.correctAnswer)
      ? q.correctAnswer.some((v) => String(v ?? '').trim().length > 0)
      : typeof q.correctAnswer === 'number'
      ? Number.isFinite(q.correctAnswer)
      : typeof q.correctAnswer === 'string' && q.correctAnswer.trim().length > 0;
    const hasAccepted =
      (Array.isArray(q.acceptedAnswers) && q.acceptedAnswers.some((a) => String(a ?? '').trim().length > 0)) ||
      ruleAccepted.some((a) => String(a ?? '').trim().length > 0) ||
      hasPrimaryAns;
    return hasAccepted;
  });
}

export function gradeExaminationSubmission(
  examWithKeys: Examination,
  studentAnswers: Record<string, any>,
  options?: { revealCorrectAnswers?: boolean }
): AuthoritativeExamGradingOutput {
  const revealCorrectAnswers = options?.revealCorrectAnswers ?? true;
  const isStandard10Pt =
    (examWithKeys.examTemplateType || examWithKeys.templateType) === 'standard_10pt';
  const questions = Array.isArray(examWithKeys.questions) ? examWithKeys.questions : [];

  let totalScore = 0;
  let maxScore = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let mcqCorrectCount = 0;
  let trueFalseCorrectStatementsCount = 0;
  let shortAnswerCorrectCount = 0;
  let gradingPending = false;

  const sectionTrackers: Record<StandardExamSectionId, ExamSectionScoreBreakdown> = {
    part_1_mcq: {
      sectionId: 'part_1_mcq',
      title: 'Phần I — Trắc nghiệm nhiều phương án lựa chọn',
      questionType: 'single_choice',
      score: 0,
      maxScore: 0,
      correctCount: 0,
      questionCount: 0,
      totalCount: 0,
    },
    part_2_tf: {
      sectionId: 'part_2_tf',
      title: 'Phần II — Trắc nghiệm Đúng / Sai',
      questionType: 'true_false',
      score: 0,
      maxScore: 0,
      correctCount: 0,
      questionCount: 0,
      totalCount: 0,
      correctStatementsCount: 0,
      totalStatementsCount: 0,
    },
    part_3_short: {
      sectionId: 'part_3_short',
      title: 'Phần III — Trắc nghiệm trả lời ngắn',
      questionType: 'short_answer',
      score: 0,
      maxScore: 0,
      correctCount: 0,
      questionCount: 0,
      totalCount: 0,
    },
  };

  const gradingResults: Record<string, QuestionGradingResult> = {};

  for (const q of questions) {
    const qId = q.id;
    const altId = q.questionId;
    const secId = inferStandardSectionId(q);
    const qType = getQuestionType(q);
    const qMaxPoints = isStandard10Pt
      ? secId === 'part_1_mcq'
        ? 0.25
        : secId === 'part_2_tf'
        ? 1.0
        : 0.25
      : Number(q.points || 1);

    maxScore += qMaxPoints;
    sectionTrackers[secId].maxScore = Math.round((sectionTrackers[secId].maxScore + qMaxPoints) * 10000) / 10000;
    sectionTrackers[secId].totalCount = (sectionTrackers[secId].totalCount || 0) + 1;
    sectionTrackers[secId].questionCount = sectionTrackers[secId].totalCount;

    const rawEntry =
      studentAnswers?.[qId] !== undefined
        ? studentAnswers[qId]
        : altId && studentAnswers?.[altId] !== undefined
        ? studentAnswers[altId]
        : undefined;

    const rawAns =
      rawEntry && typeof rawEntry === 'object' && 'answer' in rawEntry
        ? rawEntry.answer
        : rawEntry;

    if (qType === 'multiple_choice' || qType === 'single_choice') {
      const optionsList = Array.isArray(q.options) ? q.options : [];
      const findOptionByToken = (token: string) => {
        const low = token.trim().toLowerCase();
        if (!low) return undefined;
        // Strict priority order: exact id -> exact label -> exact option text
        // Prevents an option whose text happens to be "C" from hijacking label "C"
        const byId = optionsList.find(
          (o) => String(o.id || '').trim().toLowerCase() === low
        );
        if (byId) return byId;
        const byLabel = optionsList.find(
          (o, idx) => getOptionLabel(o, idx, false).trim().toLowerCase() === low
        );
        if (byLabel) return byLabel;
        return optionsList.find((o) => getOptionText(o).trim().toLowerCase() === low);
      };

      const correctOptions = optionsList.filter((o) => o.isCorrect);
      const isMultiAnswer =
        correctOptions.length > 1 ||
        (Array.isArray(q.correctAnswer) && q.correctAnswer.length > 1);

      if (isMultiAnswer) {
        const canonicalKeyForOption = (opt: QuestionOption, idx: number): string => {
          const oid = String(opt.id || '').trim().toLowerCase();
          const olbl = getOptionLabel(opt, idx, false).trim().toLowerCase();
          return `opt_${idx}_${oid || olbl}`;
        };
        const expectedKeys = new Set<string>(
          correctOptions.length > 0
            ? correctOptions.map((o) => canonicalKeyForOption(o, optionsList.indexOf(o)))
            : (Array.isArray(q.correctAnswer) ? q.correctAnswer : []).map((a) => {
                const rawTok = String(a).trim();
                const matched = findOptionByToken(rawTok);
                return matched
                  ? canonicalKeyForOption(matched, optionsList.indexOf(matched))
                  : `tok_${rawTok.toLowerCase()}`;
              })
        );
        const rawList: string[] = Array.isArray(rawAns)
          ? rawAns.map((v) => String(v).trim()).filter(Boolean)
          : typeof rawAns === 'string' && rawAns.trim()
          ? rawAns
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean)
          : [];
        const uniqueSelectedKeys = Array.from(
          new Set(
            rawList.map((v) => {
              const matched = findOptionByToken(v);
              return matched
                ? canonicalKeyForOption(matched, optionsList.indexOf(matched))
                : `tok_${v.toLowerCase()}`;
            })
          )
        );
        const isUnanswered = uniqueSelectedKeys.length === 0;

        let correctSelected = 0;
        let incorrectSelected = 0;
        for (const selKey of uniqueSelectedKeys) {
          if (expectedKeys.has(selKey)) {
            correctSelected += 1;
          } else {
            incorrectSelected += 1;
          }
        }

        const totalExpected = Math.max(1, expectedKeys.size);
        const isFullyCorrect =
          !isUnanswered && incorrectSelected === 0 && correctSelected === totalExpected;
        const allowPartial = Boolean(
          typeof q.gradingRule === 'object' && q.gradingRule !== null && q.gradingRule.allowPartialCredit
        );
        const isPartial =
          !isFullyCorrect &&
          allowPartial &&
          incorrectSelected === 0 &&
          correctSelected > 0;

        const earned = isFullyCorrect
          ? qMaxPoints
          : isPartial
          ? Math.round((correctSelected / totalExpected) * qMaxPoints * 100) / 100
          : 0;

        totalScore += earned;
        sectionTrackers[secId].score =
          Math.round((sectionTrackers[secId].score + earned) * 10000) / 10000;

        if (isUnanswered) {
          unansweredCount += 1;
        } else if (isFullyCorrect) {
          correctCount += 1;
          mcqCorrectCount += 1;
          sectionTrackers[secId].correctCount += 1;
        } else {
          wrongCount += 1;
        }

        const displayCorrect =
          correctOptions.length > 0
            ? correctOptions
                .map((o) => {
                  const oIdx = optionsList.indexOf(o);
                  const lbl = getOptionLabel(o, oIdx >= 0 ? oIdx : undefined, false);
                  return `${lbl ? `${lbl}. ` : ''}${getOptionText(o)}`;
                })
                .join(' | ')
            : (Array.isArray(q.correctAnswer) ? q.correctAnswer : []).join(', ');

        gradingResults[qId] = {
          questionId: qId,
          questionType: qType,
          sectionId: secId,
          isCorrect: isFullyCorrect,
          isPartial,
          score: earned,
          maxScore: qMaxPoints,
          gradingStatus: isUnanswered
            ? 'unanswered'
            : isFullyCorrect
            ? 'correct'
            : isPartial
            ? 'partial'
            : 'incorrect',
          studentAnswer: rawList,
          correctAnswer: revealCorrectAnswers ? displayCorrect : undefined,
          feedback: isUnanswered
            ? 'Chưa trả lời (0 điểm).'
            : isFullyCorrect
            ? `Chính xác hoàn toàn (+${earned} điểm).`
            : isPartial
            ? `Đúng một phần (${correctSelected}/${totalExpected} đáp án đúng, +${earned} điểm).`
            : incorrectSelected > 0
            ? 'Có lựa chọn không chính xác (0 điểm).'
            : 'Chưa chọn đủ các đáp án đúng (0 điểm).',
          explanation: revealCorrectAnswers ? q.explanation || '' : '',
        };
      } else {
        // Normalize equivalent single-choice answer formats: "D", ["D"], option ID ("opt_3"), or option text
        const normalizedRawSingle = Array.isArray(rawAns)
          ? rawAns.length === 1
            ? rawAns[0]
            : rawAns.length === 0
            ? ''
            : null // Multiple selections on a single-choice question are never equivalent to a single answer
          : rawAns;
        const isInvalidMultiOnSingle = normalizedRawSingle === null;
        const isUnanswered =
          !isInvalidMultiOnSingle &&
          (normalizedRawSingle === undefined ||
            normalizedRawSingle === null ||
            String(normalizedRawSingle).trim() === '');

        const fallbackCorrect =
          Array.isArray(q.correctAnswer) && q.correctAnswer.length === 1
            ? String(q.correctAnswer[0] ?? '').trim()
            : typeof q.correctAnswer === 'string'
            ? q.correctAnswer.trim()
            : '';

        const correctOption =
          correctOptions[0] || (fallbackCorrect ? findOptionByToken(fallbackCorrect) : undefined);
        const correctOptionIndex = correctOption ? optionsList.indexOf(correctOption) : -1;
        const expectedId = correctOption?.id ? String(correctOption.id).trim() : undefined;
        const expectedLabel = correctOption
          ? getOptionLabel(correctOption, correctOptionIndex >= 0 ? correctOptionIndex : undefined, false)
          : undefined;
        const expectedContent = correctOption ? getOptionText(correctOption) : undefined;

        let isCorrect = false;
        if (!isUnanswered && !isInvalidMultiOnSingle) {
          const studentStr = String(normalizedRawSingle).trim();
          const selectedOption = findOptionByToken(studentStr);
          const selectedIdx = selectedOption ? optionsList.indexOf(selectedOption) : -1;
          const selectedId = selectedOption?.id ? String(selectedOption.id).trim() : undefined;
          const selectedLabel = selectedOption
            ? getOptionLabel(selectedOption, selectedIdx >= 0 ? selectedIdx : undefined, false)
            : undefined;

          if (selectedOption && correctOption) {
            isCorrect = selectedOption === correctOption;
          } else {
            isCorrect = Boolean(
              (expectedId && studentStr.toLowerCase() === expectedId.toLowerCase()) ||
                (expectedId && selectedId && selectedId.toLowerCase() === expectedId.toLowerCase()) ||
                (expectedLabel && studentStr.toLowerCase() === expectedLabel.toLowerCase()) ||
                (expectedLabel && selectedLabel && selectedLabel.toLowerCase() === expectedLabel.toLowerCase()) ||
                (expectedContent && studentStr.trim() === expectedContent.trim()) ||
                (fallbackCorrect && studentStr.toLowerCase() === fallbackCorrect.toLowerCase()) ||
                (fallbackCorrect && selectedLabel && selectedLabel.toLowerCase() === fallbackCorrect.toLowerCase())
            );
          }
        }

        const earned = isCorrect ? qMaxPoints : 0;
        totalScore += earned;
        sectionTrackers[secId].score = Math.round((sectionTrackers[secId].score + earned) * 10000) / 10000;

        if (isUnanswered) {
          unansweredCount += 1;
        } else if (isCorrect) {
          correctCount += 1;
          mcqCorrectCount += 1;
          sectionTrackers[secId].correctCount += 1;
        } else {
          wrongCount += 1;
        }

        const displayCorrect = correctOption
          ? `${expectedLabel ? `${expectedLabel}. ` : ''}${expectedContent || ''}`
          : fallbackCorrect;

        gradingResults[qId] = {
          questionId: qId,
          questionType: qType,
          sectionId: secId,
          isCorrect,
          score: earned,
          maxScore: qMaxPoints,
          gradingStatus: isUnanswered ? 'unanswered' : isCorrect ? 'correct' : 'incorrect',
          studentAnswer: rawAns,
          correctAnswer: revealCorrectAnswers ? displayCorrect : undefined,
          feedback: isUnanswered
            ? 'Chưa trả lời (0 điểm).'
            : isCorrect
            ? `Chính xác (+${earned} điểm).`
            : 'Không chính xác (0 điểm).',
          explanation: revealCorrectAnswers ? q.explanation || '' : '',
        };
      }
    } else if (qType === 'true_false') {
      const stmtMap = extractStatementAnswersMap(q);
      const hasFourStatements =
        (Array.isArray(q.options) && q.options.length === 4) ||
        TRUE_FALSE_STATEMENT_KEYS.every((k) => typeof stmtMap[k] === 'boolean');

      if (hasFourStatements) {
        sectionTrackers[secId].totalStatementsCount =
          (sectionTrackers[secId].totalStatementsCount || 0) + 4;

        let studentObj: Record<string, any> = {};
        if (rawAns && typeof rawAns === 'object' && !Array.isArray(rawAns)) {
          studentObj = rawAns;
        } else if (typeof rawAns === 'string' && rawAns.trim().startsWith('{')) {
          try {
            studentObj = JSON.parse(rawAns);
          } catch {
            studentObj = {};
          }
        }

        let answeredStatements = 0;
        let correctStatements = 0;

        const breakdown: NonNullable<QuestionGradingResult['statementBreakdown']> = [];
        const resolvedExpectedByKey: Record<TrueFalseStatementKey, boolean> = {
          a: false,
          b: false,
          c: false,
          d: false,
        };

        TRUE_FALSE_STATEMENT_KEYS.forEach((key, idx) => {
          const opt =
            (q.options || []).find((o) => {
              const oLabel = o.label?.trim().toLowerCase();
              const oId = o.id?.trim().toLowerCase();
              return oLabel === key || oId === key || Boolean(oId && oId.endsWith(`_${key}`));
            }) || (q.options || [])[idx];
          const expectedBool =
            typeof stmtMap[key] === 'boolean' ? stmtMap[key]! : Boolean(opt?.isCorrect);
          resolvedExpectedByKey[key] = expectedBool;

          let rawStmtVal = studentObj[key];
          if (rawStmtVal === undefined && studentObj[key.toUpperCase()] !== undefined) {
            rawStmtVal = studentObj[key.toUpperCase()];
          }
          if (rawStmtVal === undefined && opt?.id && studentObj[opt.id] !== undefined) {
            rawStmtVal = studentObj[opt.id];
          }

          let studentBool: boolean | undefined = undefined;
          if (typeof rawStmtVal === 'boolean') {
            studentBool = rawStmtVal;
          } else if (typeof rawStmtVal === 'string') {
            const norm = rawStmtVal.trim().toLowerCase();
            if (norm === 'true' || norm === 'đúng' || norm === 'dung') studentBool = true;
            else if (norm === 'false' || norm === 'sai') studentBool = false;
          }

          const isStmtAnswered = studentBool !== undefined;
          if (isStmtAnswered) answeredStatements += 1;

          const isStmtCorrect = isStmtAnswered && studentBool === expectedBool;
          if (isStmtCorrect) {
            correctStatements += 1;
            trueFalseCorrectStatementsCount += 1;
          }

          const optTxt = opt ? getOptionText(opt) : '';
          breakdown.push({
            id: key,
            key,
            label: `${key}) ${optTxt}`.trim(),
            studentChoice: studentBool,
            correctChoice: revealCorrectAnswers ? expectedBool : undefined,
            isCorrect: isStmtCorrect,
          });
        });

        const earned = calculateTrueFalse4StatementScore(correctStatements, qMaxPoints);
        totalScore += earned;
        sectionTrackers[secId].score = Math.round((sectionTrackers[secId].score + earned) * 10000) / 10000;
        sectionTrackers[secId].correctStatementsCount =
          (sectionTrackers[secId].correctStatementsCount || 0) + correctStatements;

        const isFullyCorrect = correctStatements === 4;
        const isUnanswered = answeredStatements === 0;

        if (isUnanswered) {
          unansweredCount += 1;
        } else if (isFullyCorrect) {
          correctCount += 1;
          sectionTrackers[secId].correctCount += 1;
        } else {
          wrongCount += 1;
        }

        const formattedCorrectSummary = TRUE_FALSE_STATEMENT_KEYS.map((k) => {
          const val = resolvedExpectedByKey[k];
          return `${k}) ${val ? 'Đúng' : 'Sai'}`;
        }).join(' | ');

        gradingResults[qId] = {
          questionId: qId,
          questionType: qType,
          sectionId: secId,
          isCorrect: isFullyCorrect,
           isPartial: earned > 0 && !isFullyCorrect,
          score: earned,
          maxScore: qMaxPoints,
          correctStatementsCount: correctStatements,
          totalStatementsCount: 4,
          statementBreakdown: breakdown,
          gradingStatus: isUnanswered
            ? 'unanswered'
            : isFullyCorrect
            ? 'correct'
            : earned > 0
            ? 'partial'
            : 'incorrect',
          studentAnswer: studentObj,
          correctAnswer: revealCorrectAnswers ? formattedCorrectSummary : undefined,
          feedback: isUnanswered
            ? 'Chưa trả lời mệnh đề nào (0 điểm).'
            : `Đúng ${correctStatements}/4 mệnh đề (+${earned} / ${qMaxPoints} điểm).`,
          explanation: revealCorrectAnswers ? q.explanation || '' : '',
        };
      } else {
        const isUnanswered = rawAns === undefined || rawAns === null || String(rawAns).trim() === '';
        const normStudent = String(rawAns ?? '').trim().toLowerCase();
        const normExpected = String(q.correctAnswer ?? '').trim().toLowerCase();
        const isCorrect = !isUnanswered && normStudent === normExpected;
        const earned = isCorrect ? qMaxPoints : 0;
        totalScore += earned;
        sectionTrackers[secId].score = Math.round((sectionTrackers[secId].score + earned) * 10000) / 10000;

        if (isUnanswered) unansweredCount += 1;
        else if (isCorrect) {
          correctCount += 1;
          sectionTrackers[secId].correctCount += 1;
        } else wrongCount += 1;

        gradingResults[qId] = {
          questionId: qId,
          questionType: qType,
          sectionId: secId,
          isCorrect,
          score: earned,
          maxScore: qMaxPoints,
          gradingStatus: isUnanswered ? 'unanswered' : isCorrect ? 'correct' : 'incorrect',
          studentAnswer: rawAns,
          correctAnswer: revealCorrectAnswers ? q.correctAnswer : undefined,
          feedback: isCorrect ? `Chính xác (+${earned} điểm).` : 'Không chính xác (0 điểm).',
          explanation: revealCorrectAnswers ? q.explanation || '' : '',
        };
      }
    } else if (qType === 'short_answer' || qType === 'fill_in_the_blank' || qType === 'numeric') {
      const primaryAnswers = Array.isArray(q.correctAnswer)
        ? q.correctAnswer
        : q.correctAnswer !== undefined && q.correctAnswer !== null
        ? [String(q.correctAnswer)]
        : [];
      const ruleAccepted =
        q.gradingRule && typeof q.gradingRule === 'object' && Array.isArray(q.gradingRule.acceptedAnswers)
          ? q.gradingRule.acceptedAnswers
          : [];
      const allAcceptedRaw = [
        ...primaryAnswers,
        ...(Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers : []),
        ...ruleAccepted,
      ]
        .map((a) => String(a).trim())
        .filter(Boolean);
      const normalizedAccepted = allAcceptedRaw.map((a) => normalizeShortAnswer(a));

      const rawText = rawAns === undefined || rawAns === null ? '' : String(rawAns).trim();
      const isEmpty = rawText.length === 0;
      const gradingRuleObj =
        typeof q.gradingRule === 'object' && q.gradingRule !== null ? q.gradingRule : undefined;
      const numericTol =
        typeof gradingRuleObj?.numericTolerance === 'number' && gradingRuleObj.numericTolerance >= 0
          ? gradingRuleObj.numericTolerance
          : undefined;
      const useNumericToleranceMode =
        !isStandard10Pt && (qType === 'numeric' || numericTol !== undefined);

      let isCorrect = false;
      let isInvalidFormat = false;
      let feedbackMsg = '';

      if (isEmpty) {
        unansweredCount += 1;
        feedbackMsg = 'Chưa trả lời (0 điểm).';
      } else if (useNumericToleranceMode) {
        // Strict numeric parser supporting Unicode minus, comma/dot decimals, and optional unit suffix
        const cleaned = rawText
          .replace(/\s+/g, ' ')
          .replace(/[\u2212\u2013\u2014]/g, '-')
          .replace(',', '.');
        const numMatch = cleaned.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(?:\s*([a-zA-Z°Ωµμ/%²³·^-]+))?$/);
        const parsedStudent = numMatch ? Number(numMatch[1]) : NaN;
        if (!numMatch || !Number.isFinite(parsedStudent)) {
          isInvalidFormat = true;
          wrongCount += 1;
          feedbackMsg = 'Giá trị nhập không phải định dạng số hợp lệ (0 điểm).';
        } else {
          const studentUnit = (numMatch[2] || '').trim().toLowerCase();
          const tol = numericTol ?? 1e-6;
          isCorrect = allAcceptedRaw.some((acc) => {
            const accCleaned = acc
              .replace(/\s+/g, ' ')
              .replace(/[\u2212\u2013\u2014]/g, '-')
              .replace(',', '.');
            const accMatch = accCleaned.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(?:\s*([a-zA-Z°Ωµμ/%²³·^-]+))?$/);
            if (!accMatch) return false;
            const parsedExpected = Number(accMatch[1]);
            const expectedUnit = (accMatch[2] || '').trim().toLowerCase();
            if (studentUnit && expectedUnit && studentUnit !== expectedUnit) {
              return false;
            }
            return Number.isFinite(parsedExpected) && Math.abs(parsedStudent - parsedExpected) <= tol;
          });
          if (isCorrect) {
            correctCount += 1;
            shortAnswerCorrectCount += 1;
            sectionTrackers[secId].correctCount += 1;
            feedbackMsg = `Chính xác (+${qMaxPoints} điểm).`;
          } else {
            wrongCount += 1;
            feedbackMsg = 'Không chính xác (0 điểm).';
          }
        }
      } else {
        const valRes = validateShortAnswerInput(rawAns, false);
        if (!valRes.valid) {
          isInvalidFormat = true;
          wrongCount += 1;
          feedbackMsg = valRes.error || 'Đáp án vượt quá 4 ký tự cho phép (0 điểm).';
        } else {
          isCorrect = normalizedAccepted.includes(valRes.normalized);
          if (isCorrect) {
            correctCount += 1;
            shortAnswerCorrectCount += 1;
            sectionTrackers[secId].correctCount += 1;
            feedbackMsg = `Chính xác (+${qMaxPoints} điểm).`;
          } else {
            wrongCount += 1;
            feedbackMsg = 'Không chính xác (0 điểm).';
          }
        }
      }

      const earned = isCorrect ? qMaxPoints : 0;
      totalScore += earned;
      sectionTrackers[secId].score = Math.round((sectionTrackers[secId].score + earned) * 10000) / 10000;

      gradingResults[qId] = {
        questionId: qId,
        questionType: qType,
        sectionId: secId,
        isCorrect,
        score: earned,
        maxScore: qMaxPoints,
        gradingStatus: isEmpty ? 'unanswered' : isInvalidFormat ? 'invalid_length' : isCorrect ? 'correct' : 'incorrect',
        studentAnswer: rawText,
        correctAnswer: revealCorrectAnswers ? allAcceptedRaw.join(' hoặc ') : undefined,
        feedback: feedbackMsg,
        explanation: revealCorrectAnswers ? q.explanation || '' : '',
      };
    } else {
      const isUnanswered = rawAns === undefined || rawAns === null || String(rawAns).trim() === '';
      if (isUnanswered) {
        unansweredCount += 1;
      } else {
        gradingPending = true;
      }
      gradingResults[qId] = {
        questionId: qId,
        questionType: qType,
        sectionId: secId,
        isCorrect: false,
        score: 0,
        maxScore: qMaxPoints,
        gradingStatus: isUnanswered ? 'unanswered' : 'pending_review',
        studentAnswer: rawAns,
        correctAnswer: revealCorrectAnswers ? q.correctAnswer : undefined,
        feedback: isUnanswered
          ? 'Chưa trả lời (0 điểm).'
          : 'Câu hỏi tự luận sẽ được chấm bổ sung.',
        explanation: revealCorrectAnswers ? q.explanation || '' : '',
      };
    }
  }

  const roundedTotalScore = Math.round(totalScore * 100) / 100;
  const roundedMaxScore = isStandard10Pt ? 10 : Math.round(maxScore * 100) / 100;
  const percentage =
    roundedMaxScore > 0 ? Math.round((roundedTotalScore / roundedMaxScore) * 10000) / 100 : 0;

  const sectionScores = (['part_1_mcq', 'part_2_tf', 'part_3_short'] as StandardExamSectionId[]).filter(
    (secId) => isStandard10Pt || (sectionTrackers[secId].totalCount || 0) > 0
  ).map((secId) => sectionTrackers[secId]);

  return {
    totalScore: roundedTotalScore,
    maxScore: roundedMaxScore,
    percentage,
    correctCount,
    wrongCount,
    unansweredCount,
    mcqCorrectCount,
    trueFalseCorrectStatementsCount,
    shortAnswerCorrectCount,
    sectionScores,
    gradingResults,
    gradingPending,
  };
}

/**
 * Policy: After completing an exam, students see their score/results and which questions
 * were answered right or wrong, while correct answers and detailed solutions stay hidden.
 */
export function shouldRevealAnswersToStudent(_exam?: Partial<Examination>): boolean {
  return false;
}

/**
 * Strips any answer-key fields (`correctAnswer`, `explanation`, and per-statement T/F keys)
 * from a QuestionGradingResult before exposing it to a student client.
 * Preserves question-level right/partial/wrong status, earned points, and the student's own answer.
 */
export function sanitizeGradingResultForStudent<T extends Partial<QuestionGradingResult>>(
  result: T
): T {
  if (!result || typeof result !== 'object') return result;
  const sanitized: Record<string, any> = { ...result };
  delete sanitized.correctAnswer;
  delete sanitized.explanation;

  if (Array.isArray(sanitized.statementBreakdown)) {
    sanitized.statementBreakdown = sanitized.statementBreakdown.map((stmt: any) => {
      if (!stmt || typeof stmt !== 'object') return stmt;
      const cleanStmt: Record<string, any> = { ...stmt };
      delete cleanStmt.correctChoice;
      // Do not expose individual binary True/False statement correctness because
      // knowing a binary choice is wrong directly reveals the opposite correct answer.
      delete cleanStmt.isCorrect;
      return cleanStmt;
    });
  }

  return sanitized as T;
}

/**
 * Strips all answer-key / solution fields from an ExamAttempt object before returning it
 * to a student client (defense-in-depth across newly finalized and historical attempts).
 */
export function sanitizeAttemptForStudentView<T extends Record<string, any>>(attempt: T): T {
  if (!attempt || typeof attempt !== 'object') return attempt;
  const sanitized: Record<string, any> = { ...attempt };

  if (sanitized.gradingResults && typeof sanitized.gradingResults === 'object' && !Array.isArray(sanitized.gradingResults)) {
    const cleanMap: Record<string, any> = {};
    for (const [qId, gr] of Object.entries(sanitized.gradingResults)) {
      cleanMap[qId] = sanitizeGradingResultForStudent(gr as any);
    }
    sanitized.gradingResults = cleanMap;
  }

  if (Array.isArray(sanitized.questionGradingResults)) {
    sanitized.questionGradingResults = sanitized.questionGradingResults.map((gr: any) =>
      sanitizeGradingResultForStudent(gr)
    );
  }

  return sanitized as T;
}

export function createBlankStandard10PtQuestions(
  subjectId: string = '',
  subjectName: string = 'Toán học',
  grade: string = '12'
): ExamQuestion[] {
  const questions: ExamQuestion[] = [];
  let order = 1;
  const now = new Date().toISOString();

  // Part I: 18 Multiple Choice questions (0.25 pts each)
  for (let i = 1; i <= 18; i++) {
    questions.push({
      id: `std_p1_q${i}`,
      questionId: `std_p1_q${i}`,
      order: order++,
      sectionId: 'part_1_mcq',
      questionType: 'single_choice',
      type: 'multiple_choice',
      questionText: '',
      content: '',
      points: 0.25,
      difficulty: i <= 10 ? 'easy' : i <= 15 ? 'medium' : 'hard',
      subjectId,
      subjectName,
      grade,
      topic: 'Phần I - Trắc nghiệm',
      options: [
        { id: 'A', label: 'A', text: '', content: '', isCorrect: true },
        { id: 'B', label: 'B', text: '', content: '', isCorrect: false },
        { id: 'C', label: 'C', text: '', content: '', isCorrect: false },
        { id: 'D', label: 'D', text: '', content: '', isCorrect: false },
      ],
      correctAnswer: 'A',
      createdAt: now,
      updatedAt: now,
    });
  }

  // Part II: 4 True/False 4-statement questions (1.0 pt each)
  for (let i = 1; i <= 4; i++) {
    questions.push({
      id: `std_p2_q${i}`,
      questionId: `std_p2_q${i}`,
      order: order++,
      sectionId: 'part_2_tf',
      questionType: 'true_false',
      type: 'true_false',
      questionText: '',
      content: '',
      points: 1.0,
      difficulty: i <= 2 ? 'medium' : 'hard',
      subjectId,
      subjectName,
      grade,
      topic: 'Phần II - Đúng / Sai',
      options: [
        { id: 'a', label: 'a', text: '', content: '', isCorrect: true },
        { id: 'b', label: 'b', text: '', content: '', isCorrect: false },
        { id: 'c', label: 'c', text: '', content: '', isCorrect: true },
        { id: 'd', label: 'd', text: '', content: '', isCorrect: false },
      ],
      statementAnswers: { a: true, b: false, c: true, d: false },
      correctAnswer: 'a: Đúng, b: Sai, c: Đúng, d: Sai',
      createdAt: now,
      updatedAt: now,
    });
  }

  // Part III: 6 Short Answer questions (0.25 pts each)
  for (let i = 1; i <= 6; i++) {
    questions.push({
      id: `std_p3_q${i}`,
      questionId: `std_p3_q${i}`,
      order: order++,
      sectionId: 'part_3_short',
      questionType: 'short_answer',
      type: 'short_answer',
      questionText: '',
      content: '',
      points: 0.25,
      difficulty: i <= 3 ? 'medium' : 'hard',
      subjectId,
      subjectName,
      grade,
      topic: 'Phần III - Trả lời ngắn',
      options: [],
      correctAnswer: '',
      acceptedAnswers: [],
      maxLength: 4,
      createdAt: now,
      updatedAt: now,
    });
  }

  return questions;
}
