import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { ExamAttempt, Examination } from '../types/index.js';
import {
  evaluateStudentCorrectionAccess,
  getStudentCompletedExamIds,
  hasStudentCompletedExam,
  sortStudentExamsForCorrectionView,
  STUDENT_CORRECTION_LOCKED_MESSAGE,
} from './studentCorrectionEligibility.js';

function makeAttempt(overrides: Partial<ExamAttempt>): ExamAttempt {
  return {
    id: overrides.id || 'att_1',
    examId: overrides.examId || 'exam_1',
    studentId: overrides.studentId || 'stu_1',
    studentUid: overrides.studentUid,
    studentName: overrides.studentName || 'Nguyen Van A',
    answers: overrides.answers || {},
    randomizedQuestionIds: overrides.randomizedQuestionIds || [],
    score: overrides.score ?? 8,
    maxScore: overrides.maxScore ?? 10,
    startTime: overrides.startTime || '2026-12-01T08:00:00.000Z',
    deadline: overrides.deadline || '2026-12-01T08:45:00.000Z',
    submittedAt: overrides.submittedAt || '2026-12-01T08:30:00.000Z',
    status: overrides.status || 'submitted',
    teacherId: overrides.teacherId || 'teacher_1',
    createdAt: overrides.createdAt || '2026-12-01T08:00:00.000Z',
    updatedAt: overrides.updatedAt || '2026-12-01T08:30:00.000Z',
    ...overrides,
  };
}

function makeExam(id: string, title: string): Examination {
  return {
    id,
    title,
    subjectId: 'sub_1',
    subjectName: 'Vật lý',
    classId: 'cls_1',
    classIds: ['cls_1'],
    teacherId: 'teacher_1',
    durationMinutes: 45,
    totalPoints: 10,
    totalQuestions: 0,
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    status: 'published',
    questions: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

test('getStudentCompletedExamIds unlocks submitted, graded, and timeout attempts only', () => {
  const attempts: ExamAttempt[] = [
    makeAttempt({ id: 'a1', examId: 'exam_submitted', studentUid: 'uid_1', status: 'submitted' }),
    makeAttempt({ id: 'a2', examId: 'exam_graded', studentId: 'stu_1', status: 'graded' }),
    makeAttempt({ id: 'a3', examId: 'exam_timeout', studentUid: 'uid_1', status: 'timeout' }),
    makeAttempt({ id: 'a4', examId: 'exam_in_progress', studentUid: 'uid_1', status: 'in_progress' }),
    makeAttempt({ id: 'a5', examId: 'exam_abandoned', studentUid: 'uid_1', status: 'abandoned' }),
    makeAttempt({ id: 'a6', examId: 'exam_other_student', studentId: 'stu_other', studentUid: 'uid_other', status: 'graded' }),
  ];

  const completed = getStudentCompletedExamIds(attempts, {
    id: 'stu_1',
    userId: 'uid_1',
    uid: 'uid_1',
  });

  assert.equal(completed.has('exam_submitted'), true);
  assert.equal(completed.has('exam_graded'), true);
  assert.equal(completed.has('exam_timeout'), true);
  assert.equal(completed.has('exam_in_progress'), false);
  assert.equal(completed.has('exam_abandoned'), false);
  assert.equal(completed.has('exam_other_student'), false);
  assert.equal(completed.size, 3);
});

test('hasStudentCompletedExam returns false for in_progress attempt even if student started exam', () => {
  const attempts: ExamAttempt[] = [
    makeAttempt({ id: 'a1', examId: 'exam_mid', studentId: 'stu_1', studentUid: 'uid_1', status: 'in_progress' }),
  ];

  assert.equal(
    hasStudentCompletedExam('exam_mid', attempts, { id: 'stu_1', uid: 'uid_1' }),
    false
  );
  assert.equal(
    hasStudentCompletedExam('exam_never_started', attempts, { id: 'stu_1', uid: 'uid_1' }),
    false
  );
});

test('evaluateStudentCorrectionAccess enforces default-deny when exam is not completed', () => {
  const completed = new Set(['exam_done']);

  assert.deepEqual(evaluateStudentCorrectionAccess('exam_done', completed), {
    allowed: true,
  });

  const denied = evaluateStudentCorrectionAccess('exam_locked', completed);
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, STUDENT_CORRECTION_LOCKED_MESSAGE);

  const deniedMissingSet = evaluateStudentCorrectionAccess('exam_done', undefined);
  assert.equal(deniedMissingSet.allowed, false);
  assert.equal(deniedMissingSet.reason, STUDENT_CORRECTION_LOCKED_MESSAGE);
});

test('sortStudentExamsForCorrectionView places unlocked exams first while keeping relative order', () => {
  const exams = [
    makeExam('e1', 'Locked 1'),
    makeExam('e2', 'Done 1'),
    makeExam('e3', 'Locked 2'),
    makeExam('e4', 'Done 2'),
  ];
  const sorted = sortStudentExamsForCorrectionView(exams, new Set(['e2', 'e4']));
  assert.deepEqual(
    sorted.map((e) => e.id),
    ['e2', 'e4', 'e1', 'e3']
  );
});

test('Regression: StudentExamsView only exposes onOpenCorrection in completed branch', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/views/StudentExamsView.tsx'),
    'utf8'
  );
  const matches = src.match(/onOpenCorrection\(exam\)/g) || [];
  assert.equal(matches.length, 1, 'StudentExamsView must only call onOpenCorrection inside the completed exam branch');
});

test('Regression: ExamCorrectionWorkspaceView guards read-only loading before calling correctionService', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/correction/ExamCorrectionWorkspaceView.tsx'),
    'utf8'
  );
  const gateIdx = src.indexOf('evaluateStudentCorrectionAccess(exam.id, completedExamIdSet)');
  const loadIdx = src.indexOf('loadCorrectionWorkspaceReadOnlyForStudent(exam)');
  assert.ok(gateIdx > 0, 'ExamCorrectionWorkspaceView must evaluate student correction access');
  assert.ok(loadIdx > gateIdx, 'Access gate must execute before loadCorrectionWorkspaceReadOnlyForStudent');
});

test('Regression: correctionService.ts executable code remains isolated from exam_attempts', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/services/correctionService.ts'),
    'utf8'
  );
  const executableCode = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(executableCode.includes('exam_attempts'), false);
});
