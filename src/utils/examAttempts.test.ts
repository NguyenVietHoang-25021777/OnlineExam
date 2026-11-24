import assert from 'node:assert/strict';
import {
  evaluateAttemptStartEligibility,
  generateUniqueAttemptId,
  normalizeAttemptsOrder,
  normalizeMaxAttempts,
  selectOfficialAttempt,
  summarizeClassExamStatistics,
  summarizeStudentExamAttempts,
} from './examAttempts';
import { computeExamLeaderboard } from './leaderboardUtils';
import {
  computeStudentDashboardMetrics,
  computeTeacherDashboardMetrics,
} from './dashboardMetrics';
import type { ClassRoom, ExamAttempt, Examination, Student } from '../types';

function makeExam(overrides: Partial<Examination> = {}): Examination {
  return {
    id: 'exam_phys_01',
    teacherId: 'teacher_1',
    title: 'Kiểm tra Vật lý 12',
    subjectId: 'sub_phys',
    subjectName: 'Vật lý',
    classIds: ['cls_12a1'],
    classNames: ['12A1'],
    durationMinutes: 45,
    totalQuestions: 10,
    totalPoints: 10,
    status: 'active',
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions: [],
    createdAt: '2026-01-01T08:00:00.000Z',
    updatedAt: '2026-01-01T08:00:00.000Z',
    ...overrides,
  };
}

function makeAttempt(overrides: Partial<ExamAttempt> = {}): ExamAttempt {
  return {
    id: 'att_1',
    examId: 'exam_phys_01',
    studentId: 'stu_1',
    studentUid: 'stu_1',
    studentName: 'Nguyễn Văn A',
    teacherId: 'teacher_1',
    attemptNumber: 1,
    startTime: '2026-01-10T08:00:00.000Z',
    submitTime: '2026-01-10T08:20:00.000Z',
    submittedAt: '2026-01-10T08:20:00.000Z',
    deadline: '2026-01-10T08:45:00.000Z',
    completionTimeSeconds: 1200,
    status: 'graded',
    answers: { q1: 'A' },
    randomizedQuestionIds: ['q1'],
    score: 7.0,
    totalScore: 7.0,
    maxScore: 10,
    percentage: 70,
    passed: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:20:00.000Z',
    ...overrides,
  };
}

let passedTests = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passedTests += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

console.log('Running SmartExam Retake / Multiple Attempts Regression Suite (18 scenarios)...');

// 1. Default single-attempt behavior
test('Scenario 1: Default maxAttempts (undefined / 1) blocks retake after first completion', () => {
  const exam = makeExam({ maxAttempts: undefined });
  assert.deepEqual(normalizeMaxAttempts(exam), { maxAttempts: 1, isUnlimited: false, limitNumber: 1 });

  const firstCheck = evaluateAttemptStartEligibility(exam, []);
  assert.equal(firstCheck.allowed, true);
  assert.equal(firstCheck.action, 'create_new');
  assert.equal(firstCheck.nextAttemptNumber, 1);

  const afterOne = evaluateAttemptStartEligibility(exam, [makeAttempt({ id: 'att_a1', attemptNumber: 1 })]);
  assert.equal(afterOne.allowed, false);
  assert.equal(afterOne.reasonCode, 'MAX_ATTEMPTS_REACHED');
  assert.equal(afterOne.remainingAttempts, 0);
});

// 2. Unique Firestore-safe attempt ID generation
test('Scenario 2: Unique attempt IDs satisfy Firestore ID rules and never collide across retakes', () => {
  const ids = new Set<string>();
  for (let n = 1; n <= 20; n++) {
    const id = generateUniqueAttemptId('exam/weird:id#1', 'stu@email.com', n);
    assert.match(id, /^[a-zA-Z0-9_-]+$/);
    assert.ok(id.length <= 128);
    assert.ok(!ids.has(id), `Duplicate ID detected: ${id}`);
    ids.add(id);
  }
});

// 3. Genuine retake creates Attempt #2 with distinct ID
test('Scenario 3: Retake when maxAttempts=3 allows Attempt #2 with sequential attemptNumber', () => {
  const exam = makeExam({ maxAttempts: 3 });
  const att1 = makeAttempt({ id: 'att_exam_stu_a1_t1', attemptNumber: 1, score: 5.5 });
  const check2 = evaluateAttemptStartEligibility(exam, [att1], { mode: 'retake' });

  assert.equal(check2.allowed, true);
  assert.equal(check2.action, 'create_new');
  assert.equal(check2.nextAttemptNumber, 2);
  assert.equal(check2.completedCount, 1);
  assert.equal(check2.remainingAttempts, 2);

  const id2 = generateUniqueAttemptId(exam.id, att1.studentId, check2.nextAttemptNumber);
  assert.notEqual(id2, att1.id);
});

// 4. Sequential attempts up to cap, then block #4
test('Scenario 4: Multiple attempts 1..3 succeed and Attempt #4 is blocked at limit', () => {
  const exam = makeExam({ maxAttempts: 3 });
  const a1 = makeAttempt({ id: 'a1', attemptNumber: 1, score: 5.0 });
  const a2 = makeAttempt({ id: 'a2', attemptNumber: 2, score: 7.5 });
  const a3 = makeAttempt({ id: 'a3', attemptNumber: 3, score: 8.5 });

  assert.equal(evaluateAttemptStartEligibility(exam, [a1, a2]).nextAttemptNumber, 3);
  assert.equal(evaluateAttemptStartEligibility(exam, [a1, a2]).remainingAttempts, 1);

  const check4 = evaluateAttemptStartEligibility(exam, [a1, a2, a3], { mode: 'retake' });
  assert.equal(check4.allowed, false);
  assert.equal(check4.reasonCode, 'MAX_ATTEMPTS_REACHED');
  assert.equal(check4.remainingAttempts, 0);
});

// 5. Unlimited attempts (maxAttempts = 0)
test('Scenario 5: Unlimited attempts (maxAttempts=0) permits unlimited retakes cleanly', () => {
  const exam = makeExam({ maxAttempts: 0 });
  const prior = Array.from({ length: 5 }, (_, i) =>
    makeAttempt({ id: `u_${i + 1}`, attemptNumber: i + 1, score: 6 + i * 0.5 })
  );
  const summary = summarizeStudentExamAttempts(exam, prior);
  assert.equal(summary.isUnlimited, true);
  assert.equal(summary.remainingAttempts, null);
  assert.equal(summary.canRetake, true);

  const check = evaluateAttemptStartEligibility(exam, prior, { mode: 'retake' });
  assert.equal(check.allowed, true);
  assert.equal(check.nextAttemptNumber, 6);
});

// 6. Historical attempt preservation
test('Scenario 6: Prior submitted attempts remain intact and independently retrievable', () => {
  const exam = makeExam({ maxAttempts: 3 });
  const a1 = makeAttempt({ id: 'hist_1', attemptNumber: 1, answers: { q1: 'A' }, score: 4.0 });
  const a2 = makeAttempt({ id: 'hist_2', attemptNumber: 2, answers: { q1: 'B' }, score: 9.0 });
  const summary = summarizeStudentExamAttempts(exam, [a1, a2]);

  assert.equal(summary.attempts.length, 2);
  assert.equal(summary.attempts[0].id, 'hist_1');
  assert.deepEqual(summary.attempts[0].answers, { q1: 'A' });
  assert.equal(summary.attempts[0].score, 4.0);
  assert.equal(summary.attempts[1].id, 'hist_2');
  assert.deepEqual(summary.attempts[1].answers, { q1: 'B' });
  assert.equal(summary.attempts[1].score, 9.0);
});

// 7. Page refresh / resume active in_progress attempt without duplicate creation
test('Scenario 7: Refreshing during an active in_progress attempt resumes it instead of creating duplicate', () => {
  const exam = makeExam({ maxAttempts: 3 });
  const a1 = makeAttempt({ id: 'done_1', attemptNumber: 1, status: 'graded', score: 6.0 });
  const a2 = makeAttempt({
    id: 'active_2',
    attemptNumber: 2,
    status: 'in_progress',
    score: undefined,
    submitTime: undefined,
    answers: { q1: 'C' },
  });

  const check = evaluateAttemptStartEligibility(exam, [a1, a2], { mode: 'retake' });
  assert.equal(check.allowed, true);
  assert.equal(check.action, 'resume');
  assert.equal(check.activeInProgressAttempt?.id, 'active_2');

  const summary = summarizeStudentExamAttempts(exam, [a1, a2]);
  assert.equal(summary.canResume, true);
  assert.equal(summary.canRetake, false);
  assert.equal(summary.inProgressAttempt?.id, 'active_2');
});

// 8. Official score policy: highest (default)
test('Scenario 8: Official score policy "highest" selects highest score and computes stats accurately', () => {
  const exam = makeExam({ maxAttempts: 3, attemptScoringPolicy: 'highest' });
  const a1 = makeAttempt({ id: 's1', attemptNumber: 1, score: 6.0, submitTime: '2026-01-10T08:10:00.000Z' });
  const a2 = makeAttempt({ id: 's2', attemptNumber: 2, score: 9.5, submitTime: '2026-01-10T09:10:00.000Z' });
  const a3 = makeAttempt({ id: 's3', attemptNumber: 3, score: 7.5, submitTime: '2026-01-10T10:10:00.000Z' });

  const summary = summarizeStudentExamAttempts(exam, [a1, a2, a3]);
  assert.equal(summary.officialAttemptId, 's2');
  assert.equal(summary.officialScore, 9.5);
  assert.equal(summary.highestScore, 9.5);
  assert.equal(summary.latestScore, 7.5);
  assert.equal(summary.averageScore, 7.67);
});

// 9. Official score policy: latest
test('Scenario 9: Official score policy "latest" selects latest completed attempt as official', () => {
  const exam = makeExam({ maxAttempts: 3, attemptScoringPolicy: 'latest' });
  const a1 = makeAttempt({ id: 's1', attemptNumber: 1, score: 6.0, submitTime: '2026-01-10T08:10:00.000Z' });
  const a2 = makeAttempt({ id: 's2', attemptNumber: 2, score: 9.5, submitTime: '2026-01-10T09:10:00.000Z' });
  const a3 = makeAttempt({ id: 's3', attemptNumber: 3, score: 7.5, submitTime: '2026-01-10T10:10:00.000Z' });

  const summary = summarizeStudentExamAttempts(exam, [a1, a2, a3]);
  assert.equal(summary.officialAttemptId, 's3');
  assert.equal(summary.officialScore, 7.5);
  assert.equal(summary.highestScore, 9.5);
  assert.equal(summary.latestScore, 7.5);
});

// 10. Tie-breaking for highest score
test('Scenario 10: Highest score tie-breaker prefers shorter completion time', () => {
  const exam = makeExam({ maxAttempts: 3, attemptScoringPolicy: 'highest' });
  const slow = makeAttempt({ id: 'slow', attemptNumber: 1, score: 8.5, completionTimeSeconds: 1800 });
  const fast = makeAttempt({ id: 'fast', attemptNumber: 2, score: 8.5, completionTimeSeconds: 900 });
  const official = selectOfficialAttempt(exam, [slow, fast]);
  assert.equal(official?.id, 'fast');
});

// 11. Deadline passed without late submission
test('Scenario 11: Retake blocked with DEADLINE_PASSED when deadline expired and late submission disabled', () => {
  const exam = makeExam({
    maxAttempts: 3,
    deadline: '2026-01-10T09:00:00.000Z',
    allowLateSubmission: false,
  });
  const nowMs = new Date('2026-01-10T09:05:00.000Z').getTime();
  const check = evaluateAttemptStartEligibility(exam, [makeAttempt({ id: 'a1' })], { nowMs, mode: 'retake' });
  assert.equal(check.allowed, false);
  assert.equal(check.reasonCode, 'DEADLINE_PASSED');
});

// 12. Deadline passed WITH allowLateSubmission=true
test('Scenario 12: Retake allowed past deadline when allowLateSubmission=true and attempts remain', () => {
  const exam = makeExam({
    maxAttempts: 3,
    deadline: '2026-01-10T09:00:00.000Z',
    allowLateSubmission: true,
  });
  const nowMs = new Date('2026-01-10T09:05:00.000Z').getTime();
  const check = evaluateAttemptStartEligibility(exam, [makeAttempt({ id: 'a1' })], { nowMs, mode: 'retake' });
  assert.equal(check.allowed, true);
  assert.equal(check.action, 'create_new');
});

// 13. Exam not yet available (startTime in future)
test('Scenario 13: Start blocked with NOT_YET_AVAILABLE when exam startTime is in the future', () => {
  const exam = makeExam({ startTime: '2026-02-01T08:00:00.000Z' });
  const nowMs = new Date('2026-01-15T08:00:00.000Z').getTime();
  const check = evaluateAttemptStartEligibility(exam, [], { nowMs });
  assert.equal(check.allowed, false);
  assert.equal(check.reasonCode, 'NOT_YET_AVAILABLE');
});

// 14. Closed / completed / draft / archived exam
test('Scenario 14: Start/Retake blocked with EXAM_CLOSED when exam is closed, completed, draft, or archived', () => {
  for (const status of ['draft', 'closed', 'archived', 'completed'] as const) {
    const exam = makeExam({ maxAttempts: 5, status });
    const check = evaluateAttemptStartEligibility(exam, []);
    assert.equal(check.allowed, false, `Expected status=${status} to be blocked`);
    assert.equal(check.reasonCode, 'EXAM_CLOSED');
  }
});

// 15. Unique-student class statistics (30 students x 3 attempts = 30 students, NOT 90)
test('Scenario 15: Class statistics count 30 unique submitted students (not 90 raw attempts) for 30x3 attempts', () => {
  const exam = makeExam({ maxAttempts: 3, attemptScoringPolicy: 'highest' });
  const students: Student[] = [];
  const attempts: ExamAttempt[] = [];

  for (let i = 1; i <= 30; i++) {
    const sid = `stu_${i}`;
    students.push({
      id: sid,
      userId: sid,
      teacherId: 'teacher_1',
      fullName: `Học sinh ${i}`,
      studentCode: `HS${i}`,
      email: `hs${i}@school.vn`,
      phone: '',
      dateOfBirth: '2009-01-01',
      gender: 'other',
      classIds: ['cls_12a1'],
      status: 'active',
      notes: '',
      averageScore: 0,
      examHistory: [],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });

    // 3 attempts per student: scores 5.0, 8.0, 7.0 -> highest official = 8.0
    attempts.push(
      makeAttempt({ id: `${sid}_a1`, studentId: sid, studentUid: sid, studentName: `Học sinh ${i}`, attemptNumber: 1, score: 5.0, totalScore: 5.0 }),
      makeAttempt({ id: `${sid}_a2`, studentId: sid, studentUid: sid, studentName: `Học sinh ${i}`, attemptNumber: 2, score: 8.0, totalScore: 8.0 }),
      makeAttempt({ id: `${sid}_a3`, studentId: sid, studentUid: sid, studentName: `Học sinh ${i}`, attemptNumber: 3, score: 7.0, totalScore: 7.0 })
    );
  }

  const classStats = summarizeClassExamStatistics(exam, attempts, students);
  assert.equal(classStats.uniqueSubmittedStudentsCount, 30);
  assert.equal(classStats.totalCompletedAttemptsCount, 90);
  assert.equal(classStats.studentRows.length, 30);
  assert.equal(classStats.classAverageOfficialScore, 8.0);
  assert.equal(classStats.studentRows[0].attempts.length, 3);
  assert.equal(classStats.studentRows[0].highestScore, 8.0);
  assert.equal(classStats.studentRows[0].latestScore, 7.0);
  assert.equal(classStats.studentRows[0].officialScore, 8.0);
});

// 16. Leaderboard deduplication & scoring policy respect
test('Scenario 16: Exam leaderboard shows 1 row per unique student and respects highest vs latest policy', () => {
  const attempts = [
    makeAttempt({ id: 'l1', studentId: 'stu_1', studentUid: 'stu_1', attemptNumber: 1, score: 9.0, submitTime: '2026-01-10T08:10:00.000Z' }),
    makeAttempt({ id: 'l2', studentId: 'stu_1', studentUid: 'stu_1', attemptNumber: 2, score: 6.5, submitTime: '2026-01-10T09:10:00.000Z' }),
  ];

  const highestBoard = computeExamLeaderboard(makeExam({ attemptScoringPolicy: 'highest' }), attempts);
  assert.equal(highestBoard.length, 1);
  assert.equal(highestBoard[0].score, 9.0);
  assert.equal(highestBoard[0].attemptCount, 2);

  const latestBoard = computeExamLeaderboard(makeExam({ attemptScoringPolicy: 'latest' }), attempts);
  assert.equal(latestBoard.length, 1);
  assert.equal(latestBoard[0].score, 6.5);
  assert.equal(latestBoard[0].attemptCount, 2);
});

// 17. Teacher & Student dashboard metrics deduplicate multi-attempts cleanly
test('Scenario 17: Teacher and student dashboard metrics deduplicate retakes and apply official score policy', () => {
  const exam = makeExam({ maxAttempts: 3, attemptScoringPolicy: 'highest' });
  const cls: ClassRoom = {
    id: 'cls_12a1',
    teacherId: 'teacher_1',
    name: '12A1',
    code: '12A1',
    grade: '12',
    academicYear: '2025-2026',
    subjectIds: ['sub_phys'],
    studentIds: ['stu_1'],
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const stu: Student = {
    id: 'stu_1',
    userId: 'stu_1',
    teacherId: 'teacher_1',
    fullName: 'Nguyễn Văn A',
    studentCode: 'HS01',
    email: 'a@school.vn',
    phone: '',
    dateOfBirth: '2009-01-01',
    gender: 'male',
    classIds: ['cls_12a1'],
    status: 'active',
    notes: '',
    averageScore: 0,
    examHistory: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const attempts = [
    makeAttempt({ id: 'd1', attemptNumber: 1, score: 9.0, submitTime: '2026-01-10T08:10:00.000Z' }),
    makeAttempt({ id: 'd2', attemptNumber: 2, score: 6.0, submitTime: '2026-01-10T09:10:00.000Z' }),
  ];

  const teacherMetrics = computeTeacherDashboardMetrics({
    classes: [cls],
    students: [stu],
    examinations: [exam],
    examAttempts: attempts,
    teacherId: 'teacher_1',
  });
  assert.equal(teacherMetrics.completedExamsCount, 1);
  assert.equal(teacherMetrics.averageScore, 9.0);

  const studentMetrics = computeStudentDashboardMetrics({
    currentStudent: stu,
    userUid: 'stu_1',
    classes: [cls],
    examinations: [exam],
    assignments: [],
    examAttempts: attempts,
    joinRequests: [],
  });
  assert.equal(studentMetrics.completedExamsCount, 1);
  assert.equal(studentMetrics.averageScore, 9.0);
});

// 18. Legacy attempts without attemptNumber & duplicate ID deduplication
test('Scenario 18: Legacy attempts without attemptNumber are numbered chronologically and deduplicated cleanly', () => {
  const legacy1 = makeAttempt({ id: 'leg_1', attemptNumber: undefined, createdAt: '2026-01-01T08:00:00.000Z', status: 'in_progress' });
  const legacy1Done = makeAttempt({ id: 'leg_1', attemptNumber: undefined, createdAt: '2026-01-01T08:00:00.000Z', status: 'graded', score: 7.5 });
  const legacy2 = makeAttempt({ id: 'leg_2', attemptNumber: undefined, createdAt: '2026-01-02T08:00:00.000Z', status: 'graded', score: 9.0 });

  const normalized = normalizeAttemptsOrder([legacy2, legacy1, legacy1Done]);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].id, 'leg_1');
  assert.equal(normalized[0].attemptNumber, 1);
  assert.equal(normalized[0].status, 'graded');
  assert.equal(normalized[1].id, 'leg_2');
  assert.equal(normalized[1].attemptNumber, 2);
});

console.log(`\nAll ${passedTests}/18 retake & multiple-attempt scenarios passed!`);
