import assert from 'node:assert/strict';
import {
  buildProtectedAnswerKeyDocument,
  gradeExaminationSubmission,
  hasAuthoritativeAnswerKeys,
  mergeAnswerKeysIntoExamination,
  stripAnswerKeysFromExamination,
} from './examStandard';
import { summarizeStudentExamAttempts } from './examAttempts';
import type { ExamAttempt, Examination, ExamQuestion } from '../types';

function makeProductionLikeExam(): Examination {
  const baseMeta = {
    subjectId: 'phys',
    difficulty: 'medium' as const,
    createdAt: '2026-11-24T00:00:00.000Z',
  };
  const questions: ExamQuestion[] = [
    {
      ...baseMeta,
      id: 'q1_mcq',
      questionId: 'q1_mcq',
      order: 1,
      sectionId: 'part_1_mcq',
      questionType: 'single_choice',
      type: 'single_choice',
      questionText: 'Câu 1: Đại lượng nào sau đây là đại lượng vectơ?',
      points: 0.25,
      options: [
        { id: 'opt_q1_0', label: 'A', text: 'Khối lượng', isCorrect: false },
        { id: 'opt_q1_1', label: 'B', text: 'Thời gian', isCorrect: false },
        { id: 'opt_q1_2', label: 'C', text: 'Nhiệt độ', isCorrect: false },
        { id: 'opt_q1_3', label: 'D', text: 'Vận tốc', isCorrect: true },
      ],
      correctAnswer: 'D',
    },
    {
      ...baseMeta,
      id: 'q2_mcq',
      questionId: 'q2_mcq',
      order: 2,
      sectionId: 'part_1_mcq',
      questionType: 'single_choice',
      type: 'single_choice',
      questionText: 'Câu 2: Đơn vị của lực trong hệ SI là gì?',
      points: 0.25,
      options: [
        { id: 'opt_q2_0', label: 'A', text: 'Joule', isCorrect: false },
        { id: 'opt_q2_1', label: 'B', text: 'Watt', isCorrect: false },
        { id: 'opt_q2_2', label: 'C', text: 'Pascal', isCorrect: false },
        { id: 'opt_q2_3', label: 'D', text: 'Newton', isCorrect: true },
      ],
      correctAnswer: 'D',
    },
    {
      ...baseMeta,
      id: 'q3_tf',
      questionId: 'q3_tf',
      order: 3,
      sectionId: 'part_2_tf',
      questionType: 'true_false',
      type: 'true_false',
      questionText: 'Câu 3: Xét chuyển động thẳng biến đổi đều:',
      points: 1.0,
      options: [
        { id: 'a', label: 'a', text: 'Gia tốc không đổi', isCorrect: true },
        { id: 'b', label: 'b', text: 'Vận tốc không đổi', isCorrect: false },
        { id: 'c', label: 'c', text: 'Quỹ đạo là đường thẳng', isCorrect: true },
        { id: 'd', label: 'd', text: 'Đồ thị v-t là đường cong', isCorrect: false },
      ],
      statementAnswers: { a: true, b: false, c: true, d: false },
    },
    {
      ...baseMeta,
      id: 'q4_short',
      questionId: 'q4_short',
      order: 4,
      sectionId: 'part_3_short',
      questionType: 'short_answer',
      type: 'short_answer',
      questionText: 'Câu 4: Tính quãng đường vật đi được trong 2s với v = 5 m/s.',
      points: 0.25,
      options: [],
      correctAnswer: '10',
      acceptedAnswers: ['10', '10,0', '10.0'],
    },
  ];

  return {
    id: 'exam_consistency_01',
    teacherId: 'teacher_1',
    title: 'Đề kiểm tra Vật lý 10 (1.75 điểm)',
    subjectId: 'phys',
    subjectName: 'Vật lý',
    examTemplateType: 'custom',
    resultReleaseMode: 'immediate_with_answers',
    classIds: ['cls_10a1'],
    classNames: ['10A1'],
    durationMinutes: 30,
    totalQuestions: questions.length,
    totalPoints: 1.75,
    maxAttempts: 5,
    attemptScoringPolicy: 'highest',
    status: 'active',
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions,
    createdAt: '2026-11-24T00:00:00.000Z',
    updatedAt: '2026-11-24T00:00:00.000Z',
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Running SmartExam Multi-Attempt Grading Consistency Regression Suite...');

// Reproduce exact production bug root cause: stripped student exam with missing answer key
test('Root-Cause Guard: Stripped student exam without merged answer keys is detected by hasAuthoritativeAnswerKeys() === false', () => {
  const fullExam = makeProductionLikeExam();
  const strippedForStudent = stripAnswerKeysFromExamination(fullExam);

  assert.equal(hasAuthoritativeAnswerKeys(fullExam), true);
  assert.equal(hasAuthoritativeAnswerKeys(strippedForStudent), false);

  // Once durable answer key is merged back, authoritative keys are restored identically
  const keyDoc = buildProtectedAnswerKeyDocument(fullExam);
  const restoredExam = mergeAnswerKeysIntoExamination(strippedForStudent, keyDoc);
  assert.equal(hasAuthoritativeAnswerKeys(restoredExam), true);
});

// Test A — Identical answers across multiple attempts receive identical per-question & total scores
test('Test A: Identical answers (D for Q1 & Q2) across Attempt #1, #2, #3 produce identical scores (0.25, 0.25, total 1.25/1.75)', () => {
  const fullExam = makeProductionLikeExam();
  const keyDoc = buildProtectedAnswerKeyDocument(fullExam);
  const stripped = stripAnswerKeysFromExamination(fullExam);
  const authoritative = mergeAnswerKeysIntoExamination(stripped, keyDoc);

  const answers = {
    q1_mcq: 'D',
    q2_mcq: 'D',
    q3_tf: { a: true, b: false, c: true, d: true }, // 3/4 correct -> 0.50 pts
    q4_short: '10', // 0.25 pts -> total = 0.25 + 0.25 + 0.50 + 0.25 = 1.25 / 1.75
  };

  const att1 = gradeExaminationSubmission(authoritative, answers, { revealCorrectAnswers: true });
  const att2 = gradeExaminationSubmission(authoritative, answers, { revealCorrectAnswers: true });
  const att3 = gradeExaminationSubmission(authoritative, answers, { revealCorrectAnswers: true });

  for (const res of [att1, att2, att3]) {
    assert.equal(res.gradingResults['q1_mcq'].score, 0.25);
    assert.equal(res.gradingResults['q2_mcq'].score, 0.25);
    assert.equal(res.gradingResults['q3_tf'].score, 0.5);
    assert.equal(res.gradingResults['q4_short'].score, 0.25);
    assert.equal(res.totalScore, 1.25);
    assert.equal(res.maxScore, 1.75);
  }
});

// Test B — Different answers across attempts retain independent scores
test('Test B: Attempt #1 with wrong answers (0/1.75) and Attempt #2 with correct answers (1.75/1.75) are graded independently', () => {
  const exam = makeProductionLikeExam();

  const wrongRes = gradeExaminationSubmission(exam, {
    q1_mcq: 'A',
    q2_mcq: 'B',
    q3_tf: { a: false, b: true, c: false, d: true },
    q4_short: '99',
  });
  const rightRes = gradeExaminationSubmission(exam, {
    q1_mcq: 'D',
    q2_mcq: 'D',
    q3_tf: { a: true, b: false, c: true, d: false },
    q4_short: '10',
  });

  assert.equal(wrongRes.totalScore, 0);
  assert.equal(rightRes.totalScore, 1.75);
  assert.equal(wrongRes.gradingResults['q1_mcq'].score, 0);
  assert.equal(rightRes.gradingResults['q1_mcq'].score, 0.25);
});

// Test C — Answer format normalization ("D", ["D"], option ID "opt_q1_3", option text "Vận tốc")
test('Test C: Equivalent answer formats ("D", ["D"], option ID, option text) grade identically; invalid/different answers fail', () => {
  const exam = makeProductionLikeExam();

  // Also test fallbackCorrect-only question (where option.isCorrect is false but correctAnswer === 'D')
  const examFallbackOnly: Examination = {
    ...exam,
    questions: exam.questions.map((q) =>
      q.id === 'q1_mcq'
        ? {
            ...q,
            options: (q.options || []).map((o) => ({ ...o, isCorrect: false })),
            correctAnswer: 'D',
          }
        : q
    ),
  };

  for (const variant of ['D', 'd', ['D'], 'opt_q1_3', ['opt_q1_3'], 'Vận tốc']) {
    const resNormal = gradeExaminationSubmission(exam, { q1_mcq: variant });
    assert.equal(resNormal.gradingResults['q1_mcq'].score, 0.25, `Normal exam failed for variant ${JSON.stringify(variant)}`);

    const resFallback = gradeExaminationSubmission(examFallbackOnly, { q1_mcq: variant });
    assert.equal(resFallback.gradingResults['q1_mcq'].score, 0.25, `Fallback exam failed for variant ${JSON.stringify(variant)}`);
  }

  // Genuinely different or multi-selection on single-choice must score 0
  for (const wrongVariant of ['A', 'opt_q1_0', ['A', 'D'], ['A'], '']) {
    const res = gradeExaminationSubmission(exam, { q1_mcq: wrongVariant });
    assert.equal(res.gradingResults['q1_mcq'].score, 0, `Wrong variant ${JSON.stringify(wrongVariant)} must score 0`);
  }
});

// Test D — Stable questionId matching regardless of randomized question order & { answer } wrapper format
test('Test D: Answers wrapped in StudentAnswerItem ({ answer, updatedAt }) match by stable questionId regardless of question order', () => {
  const exam = makeProductionLikeExam();
  const reorderedExam: Examination = {
    ...exam,
    questions: [...exam.questions].reverse(),
  };

  const wrappedAnswers = {
    q1_mcq: { questionId: 'q1_mcq', answer: 'opt_q1_3', updatedAt: '2026-11-24T10:00:01.000Z' },
    q2_mcq: { questionId: 'q2_mcq', answer: 'D', updatedAt: '2026-11-24T10:00:02.000Z' },
    q3_tf: { questionId: 'q3_tf', answer: { a: true, b: false, c: true, d: false }, updatedAt: '2026-11-24T10:00:03.000Z' },
    q4_short: { questionId: 'q4_short', answer: '10,0', updatedAt: '2026-11-24T10:00:04.000Z' },
  };

  const resOriginal = gradeExaminationSubmission(exam, wrappedAnswers);
  const resReordered = gradeExaminationSubmission(reorderedExam, wrappedAnswers);
  assert.equal(resOriginal.totalScore, 1.75);
  assert.equal(resReordered.totalScore, 1.75);
});

// Test E — Historical attempt integrity: each attempt preserves its own answers, per-question scores & total score
test('Test E: Multiple historical attempts preserve independent answers and scores; later attempts never mutate earlier ones', () => {
  const exam = makeProductionLikeExam();
  const g1 = gradeExaminationSubmission(exam, { q1_mcq: 'A', q2_mcq: 'A' });
  const g2 = gradeExaminationSubmission(exam, { q1_mcq: 'D', q2_mcq: 'D', q4_short: '10' });

  const att1: ExamAttempt = {
    id: 'att_hist_1',
    examId: exam.id,
    studentId: 'stu_1',
    studentUid: 'stu_1',
    studentName: 'Student 1',
    teacherId: exam.teacherId,
    attemptNumber: 1,
    startTime: '2026-11-24T08:00:00.000Z',
    submitTime: '2026-11-24T08:10:00.000Z',
    deadline: '2026-11-24T08:30:00.000Z',
    status: 'graded',
    answers: { q1_mcq: 'A', q2_mcq: 'A' },
    randomizedQuestionIds: exam.questions.map((q) => q.id),
    score: g1.totalScore,
    totalScore: g1.totalScore,
    maxScore: g1.maxScore,
    gradingResults: g1.gradingResults,
    createdAt: '2026-11-24T08:00:00.000Z',
    updatedAt: '2026-11-24T08:10:00.000Z',
  };

  const att2: ExamAttempt = {
    ...att1,
    id: 'att_hist_2',
    attemptNumber: 2,
    startTime: '2026-11-24T09:00:00.000Z',
    submitTime: '2026-11-24T09:10:00.000Z',
    answers: { q1_mcq: 'D', q2_mcq: 'D', q4_short: '10' },
    score: g2.totalScore,
    totalScore: g2.totalScore,
    gradingResults: g2.gradingResults,
    createdAt: '2026-11-24T09:00:00.000Z',
    updatedAt: '2026-11-24T09:10:00.000Z',
  };

  const summary = summarizeStudentExamAttempts(exam, [att1, att2]);
  assert.equal(summary.attempts.length, 2);
  assert.equal(summary.attempts[0].id, 'att_hist_1');
  assert.equal(summary.attempts[0].score, 0);
  assert.equal(summary.attempts[0].answers['q1_mcq'], 'A');
  assert.equal(summary.attempts[1].id, 'att_hist_2');
  assert.equal(summary.attempts[1].score, 0.75);
  assert.equal(summary.attempts[1].answers['q1_mcq'], 'D');
  assert.equal(summary.highestScore, 0.75);
  assert.equal(summary.latestScore, 0.75);
});

// Test F — True/False THPTQG 1/2/3/4 partial scoring ladder + Short Answer comma/dot normalization
test('Test F: True/False partial scoring ladder (0.1/0.25/0.5/1.0) and short-answer comma/dot normalization remain exact', () => {
  const exam = makeProductionLikeExam();
  assert.equal(gradeExaminationSubmission(exam, { q3_tf: { a: true, b: true, c: false, d: true } }).gradingResults['q3_tf'].score, 0.1);
  assert.equal(gradeExaminationSubmission(exam, { q3_tf: { a: true, b: false, c: false, d: true } }).gradingResults['q3_tf'].score, 0.25);
  assert.equal(gradeExaminationSubmission(exam, { q3_tf: { a: true, b: false, c: true, d: true } }).gradingResults['q3_tf'].score, 0.5);
  assert.equal(gradeExaminationSubmission(exam, { q3_tf: { a: true, b: false, c: true, d: false } }).gradingResults['q3_tf'].score, 1.0);
  assert.equal(gradeExaminationSubmission(exam, { q4_short: '10,0' }).gradingResults['q4_short'].score, 0.25);
  assert.equal(gradeExaminationSubmission(exam, { q4_short: '10.0' }).gradingResults['q4_short'].score, 0.25);
});

console.log(`\nALL ${passed}/${passed} GRADING CONSISTENCY REGRESSION TESTS PASSED!`);
