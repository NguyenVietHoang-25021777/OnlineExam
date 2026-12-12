import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { ExamAttempt, Examination } from '../types';
import {
  computeEffectiveAttemptDeadlineIso,
  getEffectiveExamDisplayStatus,
  isExamDeadlinePassed,
  isExamHardClosedByDeadline,
  isExamLiveForMonitoring,
  isExamMonitoringClosed,
  normalizeDatetimeLocalToIso,
} from './examDeadline';
import {
  evaluateAttemptStartEligibility,
  summarizeStudentExamAttempts,
} from './examAttempts';

function makeExam(overrides: Partial<Examination> = {}): Examination {
  return {
    id: 'exam-1',
    teacherId: 'teacher-1',
    title: 'Đề kiểm tra Vật lí 12',
    subjectId: 'phys',
    subjectName: 'Vật lí',
    classIds: ['class-1'],
    classNames: ['12A1'],
    durationMinutes: 45,
    totalPoints: 10,
    totalQuestions: 2,
    questions: [],
    status: 'active',
    allowLateSubmission: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  } as Examination;
}

function makeAttempt(overrides: Partial<ExamAttempt> = {}): ExamAttempt {
  return {
    id: 'att-1',
    examId: 'exam-1',
    studentId: 'stu-1',
    studentUid: 'stu-1',
    studentName: 'Nguyễn Văn A',
    teacherId: 'teacher-1',
    attemptNumber: 1,
    status: 'in_progress',
    startTime: '2026-12-10T08:00:00.000Z',
    deadline: '2026-12-10T08:45:00.000Z',
    answers: {},
    focusLossCount: 0,
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-10T08:00:00.000Z',
    ...overrides,
  } as ExamAttempt;
}

test('normalizeDatetimeLocalToIso converts local datetime strings into valid ISO UTC timestamps', () => {
  const iso = normalizeDatetimeLocalToIso('2026-12-15T14:30');
  assert.ok(iso, 'Expected non-empty ISO string');
  assert.match(iso!, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(normalizeDatetimeLocalToIso(''), undefined);
  assert.equal(normalizeDatetimeLocalToIso('   '), undefined);
});

test('deadline helpers accurately flip status and close monitoring once deadline passes', () => {
  const deadlineIso = '2026-12-10T09:00:00.000Z';
  const beforeMs = new Date('2026-12-10T08:30:00.000Z').getTime();
  const afterMs = new Date('2026-12-10T09:00:01.000Z').getTime();
  const exam = makeExam({ deadline: deadlineIso, status: 'active', allowLateSubmission: false });

  assert.equal(isExamDeadlinePassed(exam, beforeMs), false);
  assert.equal(isExamHardClosedByDeadline(exam, beforeMs), false);
  assert.equal(isExamMonitoringClosed(exam, beforeMs), false);
  assert.equal(isExamLiveForMonitoring(exam, beforeMs), true);
  assert.equal(getEffectiveExamDisplayStatus(exam, beforeMs).status, 'active');

  assert.equal(isExamDeadlinePassed(exam, afterMs), true);
  assert.equal(isExamHardClosedByDeadline(exam, afterMs), true);
  assert.equal(isExamMonitoringClosed(exam, afterMs), true);
  assert.equal(isExamLiveForMonitoring(exam, afterMs), false);
  assert.equal(getEffectiveExamDisplayStatus(exam, afterMs).status, 'expired');
  assert.equal(getEffectiveExamDisplayStatus(exam, afterMs).isMonitoringClosed, true);
});

test('computeEffectiveAttemptDeadlineIso caps attempt deadline to exam deadline unless late submission is allowed', () => {
  const startMs = new Date('2026-12-10T08:40:00.000Z').getTime();
  const examDeadline = '2026-12-10T09:00:00.000Z';

  const strictExam = makeExam({ deadline: examDeadline, allowLateSubmission: false });
  assert.equal(
    computeEffectiveAttemptDeadlineIso(startMs, 45, strictExam),
    examDeadline,
    'Duration of 45m from 08:40 must be capped to 09:00 exam deadline'
  );

  const lateAllowedExam = makeExam({ deadline: examDeadline, allowLateSubmission: true });
  assert.equal(
    computeEffectiveAttemptDeadlineIso(startMs, 45, lateAllowedExam),
    '2026-12-10T09:25:00.000Z',
    'Late-submission exam keeps full duration window'
  );
});

test('expired exam strictly blocks both new attempts AND resuming an existing in_progress attempt', () => {
  const exam = makeExam({
    deadline: '2026-12-10T09:00:00.000Z',
    allowLateSubmission: false,
    maxAttempts: 2,
  });
  const inProgress = makeAttempt({ status: 'in_progress' });

  const beforeMs = new Date('2026-12-10T08:30:00.000Z').getTime();
  const afterMs = new Date('2026-12-10T09:05:00.000Z').getTime();

  const beforeEligibility = evaluateAttemptStartEligibility(exam, [inProgress], { nowMs: beforeMs });
  assert.equal(beforeEligibility.allowed, true);
  assert.equal(beforeEligibility.action, 'resume');

  const beforeSummary = summarizeStudentExamAttempts(exam, [inProgress], beforeMs);
  assert.equal(beforeSummary.canResume, true);

  const afterEligibility = evaluateAttemptStartEligibility(exam, [inProgress], { nowMs: afterMs });
  assert.equal(afterEligibility.allowed, false);
  assert.equal(afterEligibility.reasonCode, 'DEADLINE_PASSED');

  const afterSummary = summarizeStudentExamAttempts(exam, [inProgress], afterMs);
  assert.equal(afterSummary.canResume, false);
  assert.equal(afterSummary.canStartOrRetake, false);
  assert.equal(afterSummary.blockedReasonCode, 'DEADLINE_PASSED');
});

test('ExamManagement monitoring action opens explicit picker and never auto-jumps to the first exam', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/exams/ExamManagement.tsx'),
    'utf8'
  );
  assert.match(src, /setIsMonitoringPickerOpen\(true\)/);
  assert.doesNotMatch(src, /const liveExam = examinations\.find\(e => e\.status === 'active'/);
  assert.match(src, /isExamMonitoringClosed/);
});

test('ExamLeaderboardModal keeps focus-loss counts and answer inspection strictly gated to teachers/admins', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/exams/ExamLeaderboardModal.tsx'),
    'utf8'
  );
  assert.match(src, /isTeacherOrAdmin && classStats/);
  assert.match(src, /isTeacherOrAdmin && selectedInspectAttempt/);
  assert.match(src, /StudentAnswerDisplay/);
  assert.match(src, /focusLossCount/);
  assert.match(src, /fetchMonitoringLogs/);
});
