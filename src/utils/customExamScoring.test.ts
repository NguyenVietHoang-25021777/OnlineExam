import assert from 'node:assert/strict';
import {
  balanceCustomExamQuestionPoints,
  calculateCustomExamPointDistribution,
  calculateTrueFalse4StatementScore,
  CUSTOM_EXAM_DEFAULT_MAX_POINTS,
  gradeExaminationSubmission,
  isCustomExamPointsAutoBalanced,
} from './examStandard';
import type { Examination, ExamQuestion } from '../types';

function makeMcq(id: string, order: number): ExamQuestion {
  return {
    id,
    questionId: id,
    order,
    sectionId: 'part_1_mcq',
    questionType: 'single_choice',
    type: 'single_choice',
    questionText: `MCQ ${order}`,
    points: 0.25,
    difficulty: 'medium',
    subjectId: 'phys',
    options: [
      { id: 'A', label: 'A', text: 'Opt A', isCorrect: true },
      { id: 'B', label: 'B', text: 'Opt B', isCorrect: false },
      { id: 'C', label: 'C', text: 'Opt C', isCorrect: false },
      { id: 'D', label: 'D', text: 'Opt D', isCorrect: false },
    ],
    correctAnswer: 'A',
    createdAt: '2026-12-01T00:00:00.000Z',
  };
}

function makeTf(id: string, order: number): ExamQuestion {
  return {
    id,
    questionId: id,
    order,
    sectionId: 'part_2_tf',
    questionType: 'true_false',
    type: 'true_false',
    questionText: `TF ${order}`,
    points: 1.0,
    difficulty: 'medium',
    subjectId: 'phys',
    options: [
      { id: 'a', label: 'a', text: 'Stmt a', isCorrect: true },
      { id: 'b', label: 'b', text: 'Stmt b', isCorrect: false },
      { id: 'c', label: 'c', text: 'Stmt c', isCorrect: true },
      { id: 'd', label: 'd', text: 'Stmt d', isCorrect: false },
    ],
    statementAnswers: { a: true, b: false, c: true, d: false },
    createdAt: '2026-12-01T00:00:00.000Z',
  };
}

function makeShort(id: string, order: number): ExamQuestion {
  return {
    id,
    questionId: id,
    order,
    sectionId: 'part_3_short',
    questionType: 'short_answer',
    type: 'short_answer',
    questionText: `Short ${order}`,
    points: 0.25,
    difficulty: 'medium',
    subjectId: 'phys',
    options: [],
    correctAnswer: '42',
    acceptedAnswers: ['42'],
    createdAt: '2026-12-01T00:00:00.000Z',
  };
}

function wrapCustomExam(questions: ExamQuestion[], totalPoints: number = 10): Examination {
  return {
    id: 'exam_custom_balance_test',
    teacherId: 'teacher_1',
    title: 'Đề tùy chỉnh tự cân bằng',
    subjectId: 'phys',
    subjectName: 'Vật lý',
    examTemplateType: 'custom',
    templateType: 'custom',
    classIds: ['cls_12a1'],
    classNames: ['12A1'],
    durationMinutes: 30,
    totalQuestions: questions.length,
    totalPoints,
    status: 'active',
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Running Custom Exam Weighted 10-Point Auto-Balancing Test Suite...');

test('4 MCQ custom exam balances to 2.5 points each (total = 10)', () => {
  const qs = [makeMcq('q1', 1), makeMcq('q2', 2), makeMcq('q3', 3), makeMcq('q4', 4)];
  const balanced = balanceCustomExamQuestionPoints(qs, CUSTOM_EXAM_DEFAULT_MAX_POINTS);

  assert.deepEqual(
    balanced.map((q) => q.points),
    [2.5, 2.5, 2.5, 2.5]
  );
  assert.equal(isCustomExamPointsAutoBalanced(balanced, 10), true);

  const exam = wrapCustomExam(balanced, 10);
  const resHalf = gradeExaminationSubmission(exam, { q1: 'A', q2: 'A', q3: 'B', q4: 'C' });
  assert.equal(resHalf.totalScore, 5);
  assert.equal(resHalf.maxScore, 10);
  assert.equal(resHalf.percentage, 50);

  const resFull = gradeExaminationSubmission(exam, { q1: 'A', q2: 'A', q3: 'A', q4: 'A' });
  assert.equal(resFull.totalScore, 10);
  assert.equal(resFull.maxScore, 10);
  assert.equal(resFull.percentage, 100);
});

test('18 MCQ + 4 TF + 6 Short balances to exact THPTQG weights (0.25 / 1.0 / 0.25 = 10)', () => {
  const qs: ExamQuestion[] = [
    ...Array.from({ length: 18 }, (_, i) => makeMcq(`m${i + 1}`, i + 1)),
    ...Array.from({ length: 4 }, (_, i) => makeTf(`t${i + 1}`, 19 + i)),
    ...Array.from({ length: 6 }, (_, i) => makeShort(`s${i + 1}`, 23 + i)),
  ];
  const dist = calculateCustomExamPointDistribution(qs, 10);
  assert.equal(dist.totalWeight, 40);
  assert.equal(dist.unitPoint, 0.25);
  assert.equal(dist.pointsPerType.part_1_mcq, 0.25);
  assert.equal(dist.pointsPerType.part_2_tf, 1.0);
  assert.equal(dist.pointsPerType.part_3_short, 0.25);
  assert.equal(dist.actualTotalPoints, 10);
});

test('Mixed custom exam (4 MCQ + 1 TF + 2 Short -> total weight 10) gives 1.0 / 4.0 / 1.0 and preserves TF partial-credit rule', () => {
  const qs = [
    makeMcq('m1', 1),
    makeMcq('m2', 2),
    makeMcq('m3', 3),
    makeMcq('m4', 4),
    makeTf('t1', 5),
    makeShort('s1', 6),
    makeShort('s2', 7),
  ];
  const balanced = balanceCustomExamQuestionPoints(qs, 10);
  assert.deepEqual(
    balanced.map((q) => q.points),
    [1, 1, 1, 1, 4, 1, 1]
  );

  // Check True/False partial credit ladder scaled to 4.0 pts:
  // 1 correct -> 10% (0.4), 2 -> 25% (1.0), 3 -> 50% (2.0), 4 -> 100% (4.0)
  assert.equal(calculateTrueFalse4StatementScore(0, 4), 0);
  assert.equal(calculateTrueFalse4StatementScore(1, 4), 0.4);
  assert.equal(calculateTrueFalse4StatementScore(2, 4), 1.0);
  assert.equal(calculateTrueFalse4StatementScore(3, 4), 2.0);
  assert.equal(calculateTrueFalse4StatementScore(4, 4), 4.0);

  const exam = wrapCustomExam(balanced, 10);

  // Student gets 2 MCQ (+2), TF 2/4 statements (+1.0), 1 Short (+1) => 4.0 / 10
  const partialRes = gradeExaminationSubmission(exam, {
    m1: 'A',
    m2: 'A',
    m3: 'B',
    m4: 'B',
    t1: { a: true, b: false, c: false, d: true }, // 2/4 correct -> 25% of 4.0 = 1.0
    s1: '42',
    s2: '99',
  });
  assert.equal(partialRes.gradingResults['t1'].score, 1.0);
  assert.equal(partialRes.gradingResults['t1'].maxScore, 4.0);
  assert.equal(partialRes.totalScore, 4.0);
  assert.equal(partialRes.maxScore, 10);

  // Student gets TF 1/4 statements (+0.4) only
  const tf1Res = gradeExaminationSubmission(exam, {
    t1: { a: true, b: true, c: false, d: true }, // 1/4 correct -> 10% of 4.0 = 0.4
  });
  assert.equal(tf1Res.gradingResults['t1'].score, 0.4);
  assert.equal(tf1Res.totalScore, 0.4);

  // Student gets TF 3/4 statements (+2.0) only
  const tf3Res = gradeExaminationSubmission(exam, {
    t1: { a: true, b: false, c: true, d: true }, // 3/4 correct -> 50% of 4.0 = 2.0
  });
  assert.equal(tf3Res.gradingResults['t1'].score, 2.0);
  assert.equal(tf3Res.totalScore, 2.0);
});

test('1 True/False question only balances to 10.0 pts with 1.0 / 2.5 / 5.0 / 10.0 partial credit', () => {
  const balanced = balanceCustomExamQuestionPoints([makeTf('t1', 1)], 10);
  assert.equal(balanced[0].points, 10);

  const exam = wrapCustomExam(balanced, 10);
  assert.equal(
    gradeExaminationSubmission(exam, { t1: { a: true, b: true, c: false, d: true } }).totalScore,
    1.0
  );
  assert.equal(
    gradeExaminationSubmission(exam, { t1: { a: true, b: false, c: false, d: true } }).totalScore,
    2.5
  );
  assert.equal(
    gradeExaminationSubmission(exam, { t1: { a: true, b: false, c: true, d: true } }).totalScore,
    5.0
  );
  assert.equal(
    gradeExaminationSubmission(exam, { t1: { a: true, b: false, c: true, d: false } }).totalScore,
    10.0
  );
});

test('Non-terminating decimal split (3 MCQ -> 10/3) totals exactly 10.0 without rounding drift', () => {
  const qs = [makeMcq('q1', 1), makeMcq('q2', 2), makeMcq('q3', 3)];
  const balanced = balanceCustomExamQuestionPoints(qs, 10);
  const rawSum = balanced.reduce((s, q) => s + q.points, 0);
  assert.equal(Math.round(rawSum * 10000) / 10000, 10);

  const exam = wrapCustomExam(balanced, 10);
  // Any single correct question scores 3.33
  assert.equal(gradeExaminationSubmission(exam, { q1: 'A' }).totalScore, 3.33);
  assert.equal(gradeExaminationSubmission(exam, { q3: 'A' }).totalScore, 3.33);
  // All 3 correct scores exact 10 / 10 (100%)
  const full = gradeExaminationSubmission(exam, { q1: 'A', q2: 'A', q3: 'A' });
  assert.equal(full.totalScore, 10);
  assert.equal(full.maxScore, 10);
  assert.equal(full.percentage, 100);
});

test('Manual non-balanced custom exam is detected as not auto-balanced so legacy scores stay untouched', () => {
  const manualQs = [
    { ...makeMcq('q1', 1), points: 2 },
    { ...makeMcq('q2', 2), points: 3 },
  ];
  assert.equal(isCustomExamPointsAutoBalanced(manualQs, 10), false);
});

console.log(`\nALL ${passed}/${passed} CUSTOM EXAM SCORING TESTS PASSED!`);
