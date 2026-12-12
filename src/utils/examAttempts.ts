import type {
  ExamAttempt,
  ExamAttemptScoringPolicy,
  Examination,
  Student,
} from '../types/index.js';
import {
  isExamHardClosedByDeadline,
} from './examDeadline.js';

export type AttemptBlockedReasonCode =
  | 'MAX_ATTEMPTS_REACHED'
  | 'DEADLINE_PASSED'
  | 'NOT_YET_AVAILABLE'
  | 'EXAM_CLOSED'
  | 'INVALID_EXAM';

export interface NormalizedMaxAttempts {
  /** Stored config value: 0 = unlimited, >=1 = finite cap */
  maxAttempts: number;
  isUnlimited: boolean;
  /** Numeric cap for comparisons (Infinity when unlimited) */
  limitNumber: number;
}

export interface AttemptStartEligibility {
  allowed: boolean;
  action: 'resume' | 'create_new' | 'blocked';
  reasonCode?: AttemptBlockedReasonCode;
  reasonMessage?: string;
  activeInProgressAttempt?: ExamAttempt;
  completedCount: number;
  nextAttemptNumber: number;
  maxAttempts: number;
  isUnlimited: boolean;
  /** Remaining attempts AFTER current completed attempts (null when unlimited) */
  remainingAttempts: number | null;
}

export interface StudentExamAttemptSummary {
  examId: string;
  scoringPolicy: ExamAttemptScoringPolicy;
  attempts: ExamAttempt[];
  attemptsNewestFirst: ExamAttempt[];
  completedAttempts: ExamAttempt[];
  inProgressAttempt: ExamAttempt | null;
  latestAttempt: ExamAttempt | null;
  highestAttempt: ExamAttempt | null;
  officialAttempt: ExamAttempt | null;
  officialAttemptId: string | null;
  officialScore: number | null;
  latestScore: number | null;
  highestScore: number | null;
  averageScore: number | null;
  completedCount: number;
  totalAttemptsCount: number;
  maxAttempts: number;
  isUnlimited: boolean;
  remainingAttempts: number | null;
  canResume: boolean;
  canStartFirst: boolean;
  canRetake: boolean;
  canStartOrRetake: boolean;
  blockedReasonCode?: AttemptBlockedReasonCode;
  blockedReasonMessage?: string;
}

export interface TeacherStudentExamRollup {
  canonicalStudentId: string;
  studentId: string;
  studentUid?: string;
  studentName: string;
  totalAttemptsCount: number;
  completedAttemptsCount: number;
  inProgressAttempt: ExamAttempt | null;
  attempts: ExamAttempt[];
  attemptsNewestFirst: ExamAttempt[];
  latestAttempt: ExamAttempt | null;
  highestAttempt: ExamAttempt | null;
  officialAttempt: ExamAttempt | null;
  latestScore: number | null;
  highestScore: number | null;
  officialScore: number | null;
  latestSubmittedAt: string | null;
  maxFocusLossCount: number;
}

export interface ClassExamStatisticsSummary {
  examId: string;
  scoringPolicy: ExamAttemptScoringPolicy;
  uniqueStudentsAttemptedCount: number;
  uniqueSubmittedStudentsCount: number;
  uniqueInProgressStudentsCount: number;
  uniqueFlaggedStudentsCount: number;
  totalAttemptsCount: number;
  totalCompletedAttemptsCount: number;
  classAverageOfficialScore: number | null;
  passCount: number;
  passRate: number | null;
  studentRows: TeacherStudentExamRollup[];
}

export function isCompletedAttemptStatus(status?: string | null): boolean {
  return status === 'submitted' || status === 'graded' || status === 'timeout';
}

export function normalizeMaxAttempts(
  exam?: Partial<Examination> | null
): NormalizedMaxAttempts {
  if (!exam || exam.maxAttempts === undefined || exam.maxAttempts === null) {
    return { maxAttempts: 1, isUnlimited: false, limitNumber: 1 };
  }
  const parsed = Number(exam.maxAttempts);
  if (!Number.isFinite(parsed)) {
    return { maxAttempts: 1, isUnlimited: false, limitNumber: 1 };
  }
  if (parsed === 0) {
    return { maxAttempts: 0, isUnlimited: true, limitNumber: Infinity };
  }
  const capped = Math.max(1, Math.floor(parsed));
  return { maxAttempts: capped, isUnlimited: false, limitNumber: capped };
}

export function getAttemptScoringPolicy(
  exam?: Partial<Examination> | null
): ExamAttemptScoringPolicy {
  return exam?.attemptScoringPolicy === 'latest' ? 'latest' : 'highest';
}

export function getAttemptNumericScore(attempt?: Partial<ExamAttempt> | null): number | null {
  if (!attempt) return null;
  if (typeof attempt.score === 'number' && Number.isFinite(attempt.score)) {
    return Number(attempt.score.toFixed(2));
  }
  if (typeof attempt.totalScore === 'number' && Number.isFinite(attempt.totalScore)) {
    return Number(attempt.totalScore.toFixed(2));
  }
  return null;
}

function getAttemptCreatedMs(attempt: Partial<ExamAttempt>): number {
  const raw = attempt.createdAt || attempt.startTime || attempt.updatedAt;
  const ms = raw ? new Date(raw).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
}

function getAttemptSubmittedMs(attempt: Partial<ExamAttempt>): number {
  const raw =
    attempt.submitTime || attempt.submittedAt || attempt.updatedAt || attempt.createdAt;
  const ms = raw ? new Date(raw).getTime() : 0;
  return Number.isFinite(ms) ? ms : 0;
}

function getAttemptFreshnessMs(attempt: Partial<ExamAttempt>): number {
  const candidates = [
    attempt.gradedAt,
    attempt.updatedAt,
    attempt.submitTime,
    attempt.submittedAt,
    attempt.createdAt,
  ];
  let best = 0;
  for (const raw of candidates) {
    if (!raw) continue;
    const ms = new Date(raw).getTime();
    if (Number.isFinite(ms) && ms > best) {
      best = ms;
    }
  }
  return best;
}

/**
 * Returns attempts sorted chronologically (oldest -> newest) with guaranteed sequential attemptNumber
 * for legacy records that did not persist attemptNumber.
 */
export function normalizeAttemptsOrder(attempts: ExamAttempt[]): ExamAttempt[] {
  if (!Array.isArray(attempts) || attempts.length === 0) return [];

  // Deduplicate by attempt ID (keep the more complete/newer/authoritative record if duplicate IDs exist)
  const byId = new Map<string, ExamAttempt>();
  for (const att of attempts) {
    if (!att || !att.id) continue;
    const prev = byId.get(att.id);
    if (!prev) {
      byId.set(att.id, att);
    } else {
      const prevCompleted = isCompletedAttemptStatus(prev.status);
      const currCompleted = isCompletedAttemptStatus(att.status);
      if (currCompleted && !prevCompleted) {
        byId.set(att.id, att);
      } else if (currCompleted === prevCompleted) {
        const prevFresh = getAttemptFreshnessMs(prev);
        const currFresh = getAttemptFreshnessMs(att);
        if (
          currFresh > prevFresh ||
          (currFresh === prevFresh &&
            (att.serverPersisted === true || prev.serverPersisted !== true))
        ) {
          byId.set(att.id, att);
        }
      }
    }
  }

  const sorted = Array.from(byId.values()).sort((a, b) => {
    const numA =
      typeof a.attemptNumber === 'number' && a.attemptNumber > 0 ? a.attemptNumber : null;
    const numB =
      typeof b.attemptNumber === 'number' && b.attemptNumber > 0 ? b.attemptNumber : null;
    if (numA !== null && numB !== null && numA !== numB) {
      return numA - numB;
    }
    const timeDiff = getAttemptCreatedMs(a) - getAttemptCreatedMs(b);
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });

  let maxAssigned = 0;
  return sorted.map((att, idx) => {
    const existingNum =
      typeof att.attemptNumber === 'number' && Number.isFinite(att.attemptNumber) && att.attemptNumber > 0
        ? Math.floor(att.attemptNumber)
        : 0;
    const resolvedNum = existingNum > maxAssigned ? existingNum : Math.max(maxAssigned + 1, idx + 1);
    maxAssigned = resolvedNum;
    if (att.attemptNumber === resolvedNum) return att;
    return {
      ...att,
      attemptNumber: resolvedNum,
    };
  });
}

/**
 * Generates a unique Firestore-safe attempt ID (`^[a-zA-Z0-9_-]+$`, <= 100 chars).
 * Guaranteed distinct across retakes, milliseconds, and concurrent students.
 */
export function generateUniqueAttemptId(
  examId: string,
  studentId: string,
  attemptNumber: number
): string {
  const sanitize = (raw: string, maxLen: number) =>
    String(raw || 'x')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, maxLen);

  const safeExam = sanitize(examId, 28);
  const safeStudent = sanitize(studentId, 24);
  const safeNum = Math.max(1, Math.floor(Number(attemptNumber) || 1));
  const tsPart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 8);
  return `att_${safeExam}_${safeStudent}_a${safeNum}_${tsPart}_${randPart}`.slice(0, 120);
}

/**
 * Authoritatively evaluates whether a student may start a new attempt (or resume an in-progress one).
 * Used identically on backend (server.ts) and frontend UI to prevent policy drift.
 */
export function evaluateAttemptStartEligibility(
  exam: Partial<Examination> | null | undefined,
  studentAttempts: ExamAttempt[],
  options: { nowMs?: number; mode?: 'resume_or_start' | 'retake' } = {}
): AttemptStartEligibility {
  const nowMs = options.nowMs ?? Date.now();
  const normalizedLimit = normalizeMaxAttempts(exam);
  const scopedAttempts = (studentAttempts || []).filter(
    (a) => a && (!exam?.id || !a.examId || a.examId === exam.id)
  );
  const ordered = normalizeAttemptsOrder(scopedAttempts);

  const inProgressAttempts = ordered.filter(a => a.status === 'in_progress');
  const activeInProgressAttempt =
    inProgressAttempts.length > 0
      ? inProgressAttempts[inProgressAttempts.length - 1]
      : undefined;

  const completedAttempts = ordered.filter(a => isCompletedAttemptStatus(a.status));
  const completedCount = completedAttempts.length;
  const highestAttemptNum = ordered.reduce(
    (max, a) => Math.max(max, Number(a.attemptNumber) || 0),
    0
  );
  const nextAttemptNumber = Math.max(ordered.length, highestAttemptNum) + 1;
  const remainingAttempts = normalizedLimit.isUnlimited
    ? null
    : Math.max(0, normalizedLimit.maxAttempts - completedCount);

  if (!exam || !exam.id) {
    return {
      allowed: false,
      action: 'blocked',
      reasonCode: 'INVALID_EXAM',
      reasonMessage: 'Không tìm thấy thông tin kỳ thi hợp lệ.',
      completedCount,
      nextAttemptNumber,
      maxAttempts: normalizedLimit.maxAttempts,
      isUnlimited: normalizedLimit.isUnlimited,
      remainingAttempts,
    };
  }

  // Check exam status availability first (closed/archived/draft exams cannot be resumed or started)
  const blockedStatuses = new Set(['draft', 'closed', 'archived', 'completed']);
  if (exam.status && blockedStatuses.has(exam.status)) {
    return {
      allowed: false,
      action: 'blocked',
      reasonCode: 'EXAM_CLOSED',
      reasonMessage:
        exam.status === 'draft'
          ? 'Bài thi này đang ở trạng thái nháp và chưa được phát hành.'
          : 'Bài thi đã kết thúc hoặc đã bị đóng bởi giáo viên.',
      completedCount,
      nextAttemptNumber,
      maxAttempts: normalizedLimit.maxAttempts,
      isUnlimited: normalizedLimit.isUnlimited,
      remainingAttempts,
    };
  }

  // Check deadline & late submission policy BEFORE allowing resume or new attempts
  if (isExamHardClosedByDeadline(exam, nowMs)) {
    return {
      allowed: false,
      action: 'blocked',
      reasonCode: 'DEADLINE_PASSED',
      reasonMessage: 'Đã quá hạn làm bài và giáo viên không cho phép nộp muộn.',
      completedCount,
      nextAttemptNumber,
      maxAttempts: normalizedLimit.maxAttempts,
      isUnlimited: normalizedLimit.isUnlimited,
      remainingAttempts,
    };
  }

  // Resume an existing in-progress attempt when exam is still open (prevents duplicate attempts)
  if (activeInProgressAttempt) {
    return {
      allowed: true,
      action: 'resume',
      activeInProgressAttempt,
      completedCount,
      nextAttemptNumber: activeInProgressAttempt.attemptNumber || nextAttemptNumber,
      maxAttempts: normalizedLimit.maxAttempts,
      isUnlimited: normalizedLimit.isUnlimited,
      remainingAttempts,
    };
  }

  // Check startTime availability
  if (exam.startTime) {
    const startMs = new Date(exam.startTime).getTime();
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        allowed: false,
        action: 'blocked',
        reasonCode: 'NOT_YET_AVAILABLE',
        reasonMessage: `Bài thi chưa tới giờ mở đề (${new Date(exam.startTime).toLocaleString('vi-VN')}).`,
        completedCount,
        nextAttemptNumber,
        maxAttempts: normalizedLimit.maxAttempts,
        isUnlimited: normalizedLimit.isUnlimited,
        remainingAttempts,
      };
    }
  }

  // Check attempt limit
  if (!normalizedLimit.isUnlimited && completedCount >= normalizedLimit.limitNumber) {
    return {
      allowed: false,
      action: 'blocked',
      reasonCode: 'MAX_ATTEMPTS_REACHED',
      reasonMessage: `Bạn đã sử dụng hết số lượt làm bài cho phép (${completedCount}/${normalizedLimit.maxAttempts} lượt).`,
      completedCount,
      nextAttemptNumber,
      maxAttempts: normalizedLimit.maxAttempts,
      isUnlimited: normalizedLimit.isUnlimited,
      remainingAttempts: 0,
    };
  }

  return {
    allowed: true,
    action: 'create_new',
    completedCount,
    nextAttemptNumber,
    maxAttempts: normalizedLimit.maxAttempts,
    isUnlimited: normalizedLimit.isUnlimited,
    remainingAttempts,
  };
}

/**
 * Selects the official completed attempt according to exam.attemptScoringPolicy ('highest' | 'latest').
 */
export function selectOfficialAttempt(
  exam: Partial<Examination> | null | undefined,
  completedAttempts: ExamAttempt[]
): ExamAttempt | null {
  if (!Array.isArray(completedAttempts) || completedAttempts.length === 0) return null;
  const ordered = normalizeAttemptsOrder(completedAttempts).filter((a) =>
    isCompletedAttemptStatus(a.status)
  );
  if (ordered.length === 0) return null;
  const policy = getAttemptScoringPolicy(exam);

  if (policy === 'latest') {
    return ordered.reduce((latest, curr) => {
      const latestMs = getAttemptSubmittedMs(latest);
      const currMs = getAttemptSubmittedMs(curr);
      if (currMs > latestMs) return curr;
      if (currMs === latestMs && (curr.attemptNumber || 0) >= (latest.attemptNumber || 0)) {
        return curr;
      }
      return latest;
    });
  }

  // Default: 'highest'
  return ordered.reduce((best, curr) => {
    const bestScore = getAttemptNumericScore(best);
    const currScore = getAttemptNumericScore(curr);

    if (currScore !== null && bestScore === null) return curr;
    if (currScore === null && bestScore !== null) return best;
    if (currScore !== null && bestScore !== null) {
      if (currScore > bestScore + 1e-6) return curr;
      if (bestScore > currScore + 1e-6) return best;
      // Tie-breaker: shorter completion time, then earlier submission
      const bestDur =
        typeof best.completionTimeSeconds === 'number' && best.completionTimeSeconds > 0
          ? best.completionTimeSeconds
          : Number.MAX_SAFE_INTEGER;
      const currDur =
        typeof curr.completionTimeSeconds === 'number' && curr.completionTimeSeconds > 0
          ? curr.completionTimeSeconds
          : Number.MAX_SAFE_INTEGER;
      if (currDur < bestDur) return curr;
      if (currDur > bestDur) return best;
      return getAttemptSubmittedMs(curr) < getAttemptSubmittedMs(best) ? curr : best;
    }

    return getAttemptSubmittedMs(curr) >= getAttemptSubmittedMs(best) ? curr : best;
  });
}

/**
 * Builds the complete attempt history, summary stats, and retake eligibility for one student on one exam.
 */
export function summarizeStudentExamAttempts(
  exam: Examination,
  rawAttemptsForStudentAndExam: ExamAttempt[],
  nowMs: number = Date.now()
): StudentExamAttemptSummary {
  const attempts = normalizeAttemptsOrder(
    (rawAttemptsForStudentAndExam || []).filter(a => a && a.examId === exam.id)
  );
  const attemptsNewestFirst = [...attempts].reverse();
  const completedAttempts = attempts.filter(a => isCompletedAttemptStatus(a.status));
  const inProgressAttempt =
    [...attempts].reverse().find(a => a.status === 'in_progress') || null;

  const latestAttempt =
    completedAttempts.length > 0
      ? completedAttempts.reduce((latest, curr) => {
          const lMs = getAttemptSubmittedMs(latest);
          const cMs = getAttemptSubmittedMs(curr);
          if (cMs > lMs) return curr;
          if (cMs === lMs && (curr.attemptNumber || 0) >= (latest.attemptNumber || 0)) {
            return curr;
          }
          return latest;
        })
      : null;

  const highestAttempt =
    completedAttempts.length > 0
      ? selectOfficialAttempt({ ...exam, attemptScoringPolicy: 'highest' }, completedAttempts)
      : null;

  const officialAttempt = selectOfficialAttempt(exam, completedAttempts);
  const scoringPolicy = getAttemptScoringPolicy(exam);

  const numericScores = completedAttempts
    .map(a => getAttemptNumericScore(a))
    .filter((s): s is number => s !== null);

  const averageScore =
    numericScores.length > 0
      ? Number(
          (numericScores.reduce((sum, s) => sum + s, 0) / numericScores.length).toFixed(2)
        )
      : null;

  const eligibility = evaluateAttemptStartEligibility(exam, attempts, { nowMs });

  const canResume = Boolean(inProgressAttempt) && eligibility.allowed && eligibility.action === 'resume';
  const canStartFirst = !inProgressAttempt && completedAttempts.length === 0 && eligibility.allowed;
  const canRetake = !inProgressAttempt && completedAttempts.length > 0 && eligibility.allowed;

  return {
    examId: exam.id,
    scoringPolicy,
    attempts,
    attemptsNewestFirst,
    completedAttempts,
    inProgressAttempt,
    latestAttempt,
    highestAttempt,
    officialAttempt,
    officialAttemptId: officialAttempt?.id || null,
    officialScore: getAttemptNumericScore(officialAttempt),
    latestScore: getAttemptNumericScore(latestAttempt),
    highestScore: getAttemptNumericScore(highestAttempt),
    averageScore,
    completedCount: completedAttempts.length,
    totalAttemptsCount: attempts.length,
    maxAttempts: eligibility.maxAttempts,
    isUnlimited: eligibility.isUnlimited,
    remainingAttempts: eligibility.remainingAttempts,
    canResume,
    canStartFirst,
    canRetake,
    canStartOrRetake: canResume || canStartFirst || canRetake,
    blockedReasonCode: eligibility.reasonCode,
    blockedReasonMessage: eligibility.reasonMessage,
  };
}

/**
 * Aggregates exam attempts across a class strictly by UNIQUE student (never double-counting retakes as extra students).
 */
export function summarizeClassExamStatistics(
  exam: Examination,
  allAttempts: ExamAttempt[],
  enrolledStudents: Student[] = []
): ClassExamStatisticsSummary {
  const scoringPolicy = getAttemptScoringPolicy(exam);
  const examAttempts = (allAttempts || []).filter(a => a && a.examId === exam.id);

  const studentByKey = new Map<string, Student>();
  for (const s of enrolledStudents) {
    if (!s) continue;
    if (s.id) studentByKey.set(s.id, s);
    if (s.userId) studentByKey.set(s.userId, s);
    const cleanEmail = (s.email || '').trim().toLowerCase();
    if (cleanEmail) studentByKey.set(`email:${cleanEmail}`, s);
  }

  const grouped = new Map<string, { student?: Student; attempts: ExamAttempt[] }>();
  for (const att of examAttempts) {
    const uidKey = (att.studentUid || '').trim();
    const stuKey = (att.studentId || '').trim();
    const userKey = (att.userId || '').trim();
    const emailKey = (att.studentEmail || '').trim().toLowerCase();
    const rawKey = uidKey || stuKey || userKey;
    if (!rawKey) continue;
    const matchedStudent =
      (uidKey ? studentByKey.get(uidKey) : undefined) ||
      (stuKey ? studentByKey.get(stuKey) : undefined) ||
      (userKey ? studentByKey.get(userKey) : undefined) ||
      (emailKey ? studentByKey.get(`email:${emailKey}`) : undefined);
    const canonicalId = matchedStudent?.id || rawKey;

    const entry = grouped.get(canonicalId);
    if (!entry) {
      grouped.set(canonicalId, { student: matchedStudent, attempts: [att] });
    } else {
      if (!entry.student && matchedStudent) entry.student = matchedStudent;
      entry.attempts.push(att);
    }
  }

  const studentRows: TeacherStudentExamRollup[] = [];
  let uniqueSubmittedStudentsCount = 0;
  let uniqueInProgressStudentsCount = 0;
  let uniqueFlaggedStudentsCount = 0;
  let totalAttemptsCount = 0;
  let totalCompletedAttemptsCount = 0;
  const officialScores: number[] = [];
  let passCount = 0;

  for (const [canonicalStudentId, group] of grouped.entries()) {
    const summary = summarizeStudentExamAttempts(exam, group.attempts);
    totalAttemptsCount += summary.totalAttemptsCount;
    const anyAttempt = summary.attemptsNewestFirst[0];
    const resolvedName =
      group.student?.fullName && group.student.fullName !== 'Học sinh'
        ? group.student.fullName
        : anyAttempt?.studentName || 'Học sinh';

    if (summary.completedCount > 0) {
      uniqueSubmittedStudentsCount += 1;
      totalCompletedAttemptsCount += summary.completedCount;
      if (summary.officialScore !== null) {
        officialScores.push(summary.officialScore);
      }
      const officialAtt = summary.officialAttempt;
      if (officialAtt) {
        const isPassed =
          typeof officialAtt.passed === 'boolean'
            ? officialAtt.passed
            : (() => {
                if (summary.officialScore === null) return false;
                if (typeof exam.passingScore === 'number' && Number.isFinite(exam.passingScore)) {
                  return summary.officialScore >= exam.passingScore;
                }
                const maxPts =
                  officialAtt.maxScore && officialAtt.maxScore > 0
                    ? officialAtt.maxScore
                    : exam.totalPoints && exam.totalPoints > 0
                    ? exam.totalPoints
                    : 10;
                return (summary.officialScore / maxPts) * 100 >= 50;
              })();
        if (isPassed) {
          passCount += 1;
        }
      }
    }
    if (summary.inProgressAttempt) {
      uniqueInProgressStudentsCount += 1;
    }

    const maxFocusLossCount = summary.attempts.reduce(
      (max, a) => Math.max(max, a.focusLossCount || 0),
      0
    );
    if (maxFocusLossCount >= 3) {
      uniqueFlaggedStudentsCount += 1;
    }

    const latestSub = summary.latestAttempt;
    const latestSubmittedAt = latestSub
      ? latestSub.submitTime || latestSub.submittedAt || latestSub.updatedAt || null
      : null;

    studentRows.push({
      canonicalStudentId,
      studentId: group.student?.id || anyAttempt?.studentId || canonicalStudentId,
      studentUid: group.student?.userId || anyAttempt?.studentUid,
      studentName: resolvedName,
      totalAttemptsCount: summary.totalAttemptsCount,
      completedAttemptsCount: summary.completedCount,
      inProgressAttempt: summary.inProgressAttempt,
      attempts: summary.attempts,
      attemptsNewestFirst: summary.attemptsNewestFirst,
      latestAttempt: summary.latestAttempt,
      highestAttempt: summary.highestAttempt,
      officialAttempt: summary.officialAttempt,
      latestScore: summary.latestScore,
      highestScore: summary.highestScore,
      officialScore: summary.officialScore,
      latestSubmittedAt,
      maxFocusLossCount,
    });
  }

  // Sort teacher rows: in-progress first, then latest activity descending
  studentRows.sort((a, b) => {
    if (a.inProgressAttempt && !b.inProgressAttempt) return -1;
    if (!a.inProgressAttempt && b.inProgressAttempt) return 1;
    const aMs = a.latestSubmittedAt
      ? new Date(a.latestSubmittedAt).getTime()
      : getAttemptCreatedMs(a.attemptsNewestFirst[0] || {});
    const bMs = b.latestSubmittedAt
      ? new Date(b.latestSubmittedAt).getTime()
      : getAttemptCreatedMs(b.attemptsNewestFirst[0] || {});
    return bMs - aMs;
  });

  const classAverageOfficialScore =
    officialScores.length > 0
      ? Number(
          (officialScores.reduce((sum, v) => sum + v, 0) / officialScores.length).toFixed(2)
        )
      : null;

  const passRate =
    uniqueSubmittedStudentsCount > 0
      ? Number(((passCount / uniqueSubmittedStudentsCount) * 100).toFixed(1))
      : null;

  return {
    examId: exam.id,
    scoringPolicy,
    uniqueStudentsAttemptedCount: studentRows.length,
    uniqueSubmittedStudentsCount,
    uniqueInProgressStudentsCount,
    uniqueFlaggedStudentsCount,
    totalAttemptsCount,
    totalCompletedAttemptsCount,
    classAverageOfficialScore,
    passCount,
    passRate,
    studentRows,
  };
}

export function formatMaxAttemptsLabel(exam?: Partial<Examination> | null): string {
  const norm = normalizeMaxAttempts(exam);
  return norm.isUnlimited ? 'Không giới hạn' : `${norm.maxAttempts} lượt`;
}
