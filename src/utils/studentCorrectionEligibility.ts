import type { ExamAttempt, Examination } from '../types/index.js';
import { isCompletedAttemptStatus } from './examAttempts.js';

export const STUDENT_CORRECTION_LOCKED_MESSAGE =
  'Em cần hoàn thành và nộp bài thi này trước khi xem bài chữa.';

export interface StudentIdentityRefs {
  id?: string | null;
  userId?: string | null;
  uid?: string | null;
}

export interface StudentCorrectionAccessResult {
  allowed: boolean;
  reason?: string;
}

function normalizeId(value?: string | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

function buildStudentIdentitySet(refs: StudentIdentityRefs): Set<string> {
  const ids = new Set<string>();
  const candidates = [refs.id, refs.userId, refs.uid];
  for (const candidate of candidates) {
    const normalized = normalizeId(candidate);
    if (normalized) {
      ids.add(normalized);
    }
  }
  return ids;
}

function doesAttemptBelongToStudent(
  attempt: ExamAttempt,
  studentIdSet: ReadonlySet<string>
): boolean {
  if (studentIdSet.size === 0) return false;
  const attemptOwners = [
    normalizeId(attempt.studentUid),
    normalizeId(attempt.studentId),
    normalizeId((attempt as ExamAttempt & { userId?: string }).userId),
  ];
  return attemptOwners.some((ownerId) => ownerId !== '' && studentIdSet.has(ownerId));
}

/**
 * Returns the set of exam IDs that the given student has completed
 * (status is 'submitted', 'graded', or 'timeout').
 * Attempts that are still 'in_progress' or 'abandoned' do NOT unlock corrections.
 */
export function getStudentCompletedExamIds(
  attempts: readonly ExamAttempt[],
  studentRefs: StudentIdentityRefs
): Set<string> {
  const completedExamIds = new Set<string>();
  const studentIdSet = buildStudentIdentitySet(studentRefs);
  if (studentIdSet.size === 0 || !Array.isArray(attempts) || attempts.length === 0) {
    return completedExamIds;
  }

  for (const attempt of attempts) {
    if (!attempt || typeof attempt.examId !== 'string') continue;
    const examId = attempt.examId.trim();
    if (!examId) continue;
    if (!isCompletedAttemptStatus(attempt.status)) continue;
    if (!doesAttemptBelongToStudent(attempt, studentIdSet)) continue;
    completedExamIds.add(examId);
  }

  return completedExamIds;
}

/**
 * Checks whether the given student has at least one completed attempt for `examId`.
 */
export function hasStudentCompletedExam(
  examId: string,
  attempts: readonly ExamAttempt[],
  studentRefs: StudentIdentityRefs
): boolean {
  const normalizedExamId = normalizeId(examId);
  if (!normalizedExamId) return false;
  return getStudentCompletedExamIds(attempts, studentRefs).has(normalizedExamId);
}

/**
 * Programmatic access gate for student read-only Exam Correction viewing.
 * Default-deny: requires `examId` to be present in `completedExamIds`.
 */
export function evaluateStudentCorrectionAccess(
  examId: string | null | undefined,
  completedExamIds?: ReadonlySet<string> | readonly string[] | null
): StudentCorrectionAccessResult {
  const normalizedExamId = normalizeId(examId);
  if (!normalizedExamId) {
    return {
      allowed: false,
      reason: STUDENT_CORRECTION_LOCKED_MESSAGE,
    };
  }

  let isCompleted = false;
  if (completedExamIds instanceof Set) {
    isCompleted = completedExamIds.has(normalizedExamId);
  } else if (Array.isArray(completedExamIds)) {
    isCompleted = completedExamIds.includes(normalizedExamId);
  }

  if (!isCompleted) {
    return {
      allowed: false,
      reason: STUDENT_CORRECTION_LOCKED_MESSAGE,
    };
  }

  return { allowed: true };
}

/**
 * Places completed (unlocked) exams ahead of uncompleted (locked) exams
 * while preserving the relative order within each group.
 */
export function sortStudentExamsForCorrectionView(
  exams: readonly Examination[],
  completedExamIds: ReadonlySet<string>
): Examination[] {
  const unlocked: Examination[] = [];
  const locked: Examination[] = [];
  for (const exam of exams) {
    if (completedExamIds.has(exam.id)) {
      unlocked.push(exam);
    } else {
      locked.push(exam);
    }
  }
  return [...unlocked, ...locked];
}
