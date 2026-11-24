import assert from 'node:assert/strict';
import {
  gradeExaminationSubmission,
  normalizeSingleChoiceAnswer,
  selectSingleChoiceOption,
} from './examStandard';
import { summarizeStudentExamAttempts } from './examAttempts';
import type { ExamAttempt, Examination, ExamQuestion, StudentAnswerItem } from '../types';

function makeMixedExam(): Examination {
  const baseMeta = {
    subjectId: 'phys',
    difficulty: 'medium' as const,
    createdAt: '2026-11-24T00:00:00.000Z',
  };
  const questions: ExamQuestion[] = [
    {
      ...baseMeta,
      id: 'q1_std_mcq',
      questionId: 'q1_std_mcq',
      order: 1,
      sectionId: 'part_1_mcq',
      questionType: 'multiple_choice',
      type: 'multiple_choice',
      questionText: 'Câu 1: Standard MCQ stored with type="multiple_choice"',
      points: 0.25,
      options: [
        { id: 'opt_1_A', label: 'A', text: 'Option A', isCorrect: false },
        { id: 'opt_1_B', label: 'B', text: 'Option B', isCorrect: false },
        { id: 'opt_1_C', label: 'C', text: 'Option C', isCorrect: true },
        { id: 'opt_1_D', label: 'D', text: 'Option D', isCorrect: false },
      ],
      correctAnswer: 'C',
    },
    {
      ...baseMeta,
      id: 'q2_single',
      questionId: 'q2_single',
      order: 2,
      sectionId: 'part_1_mcq',
      questionType: 'single_choice',
      type: 'single_choice',
      questionText: 'Câu 2: Standard MCQ stored with type="single_choice"',
      points: 0.25,
      options: [
        { id: 'opt_2_A', label: 'A', text: 'Option A', isCorrect: false },
        { id: 'opt_2_B', label: 'B', text: 'Option B', isCorrect: true },
        { id: 'opt_2_C', label: 'C', text: 'Option C', isCorrect: false },
        { id: 'opt_2_D', label: 'D', text: 'Option D', isCorrect: false },
      ],
      correctAnswer: 'B',
    },
    {
      ...baseMeta,
      id: 'q3_tf',
      questionId: 'q3_tf',
      order: 3,
      sectionId: 'part_2_tf',
      questionType: 'true_false',
      type: 'true_false',
      questionText: 'Câu 3: True/False 4 independent sub-statements',
      points: 1.0,
      options: [
        { id: 'a', label: 'a', text: 'Mệnh đề a', isCorrect: true },
        { id: 'b', label: 'b', text: 'Mệnh đề b', isCorrect: false },
        { id: 'c', label: 'c', text: 'Mệnh đề c', isCorrect: true },
        { id: 'd', label: 'd', text: 'Mệnh đề d', isCorrect: false },
      ],
      statementAnswers: { a: true, b: false, c: true, d: false },
    },
  ];

  return {
    id: 'exam_single_choice_01',
    teacherId: 'teacher_1',
    title: 'Single-Choice MCQ Enforcement Test Exam',
    subjectId: 'phys',
    subjectName: 'Vật lý',
    examTemplateType: 'custom',
    resultReleaseMode: 'immediate_with_answers',
    classIds: ['cls_12a1'],
    classNames: ['12A1'],
    durationMinutes: 30,
    totalQuestions: questions.length,
    totalPoints: 1.5,
    maxAttempts: 3,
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

console.log('Running SmartExam Single-Choice MCQ Selection Regression Suite (9 scenarios)...');

// 1. Selecting A then B leaves only B selected
test('Test 1: Selecting A then B leaves only B selected (A automatically deselected)', () => {
  let selected: unknown = '';
  selected = selectSingleChoiceOption(selected, 'opt_1_A');
  assert.equal(selected, 'opt_1_A');
  selected = selectSingleChoiceOption(selected, 'opt_1_B');
  assert.equal(selected, 'opt_1_B');
  assert.equal(Array.isArray(selected), false);
});

// 2. Selecting B then C leaves only C selected
test('Test 2: Selecting B then C leaves only C selected (B automatically deselected)', () => {
  let selected: unknown = 'opt_1_B';
  selected = selectSingleChoiceOption(selected, 'opt_1_C');
  assert.equal(selected, 'opt_1_C');
  assert.equal(normalizeSingleChoiceAnswer(selected), 'opt_1_C');
});

// 3. Autosave stores only the final selected option
test('Test 3: Autosave payload stores strictly a single canonical option string per MCQ', () => {
  const state: Record<string, StudentAnswerItem> = {};
  const applySelection = (qId: string, optId: string) => {
    const nextVal = selectSingleChoiceOption(state[qId]?.answer, optId);
    state[qId] = {
      questionId: qId,
      answer: nextVal,
      markedForReview: false,
      updatedAt: new Date().toISOString(),
    };
  };

  applySelection('q1_std_mcq', 'opt_1_A');
  applySelection('q1_std_mcq', 'opt_1_B');
  applySelection('q1_std_mcq', 'opt_1_C');

  assert.equal(typeof state['q1_std_mcq'].answer, 'string');
  assert.equal(state['q1_std_mcq'].answer, 'opt_1_C');
});

// 4. Final submission stores only one answer per standard MCQ & grades accurately
test('Test 4: Final submission grades single selected answer for both multiple_choice and single_choice MCQs', () => {
  const exam = makeMixedExam();
  const submittedAnswers: Record<string, StudentAnswerItem> = {
    q1_std_mcq: { questionId: 'q1_std_mcq', answer: 'opt_1_C', markedForReview: false, updatedAt: '2026-11-24T10:00:00.000Z' },
    q2_single: { questionId: 'q2_single', answer: 'opt_2_B', markedForReview: false, updatedAt: '2026-11-24T10:00:05.000Z' },
  };
  assert.equal(typeof submittedAnswers.q1_std_mcq.answer, 'string');
  assert.equal(typeof submittedAnswers.q2_single.answer, 'string');

  const res = gradeExaminationSubmission(exam, submittedAnswers);
  assert.equal(res.gradingResults['q1_std_mcq'].score, 0.25);
  assert.equal(res.gradingResults['q2_single'].score, 0.25);
  assert.equal(res.totalScore, 0.5);
});

// 5. Historical attempts retain their original selected answers independently
test('Test 5: Historical attempts preserve each attempt’s own single-choice answer independently', () => {
  const exam = makeMixedExam();
  const att1: ExamAttempt = {
    id: 'att_sc_1',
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
    answers: { q1_std_mcq: 'opt_1_A', q2_single: 'opt_2_A' },
    randomizedQuestionIds: exam.questions.map((q) => q.id),
    score: 0,
    totalScore: 0,
    maxScore: 1.5,
    createdAt: '2026-11-24T08:00:00.000Z',
    updatedAt: '2026-11-24T08:10:00.000Z',
  };
  const att2: ExamAttempt = {
    ...att1,
    id: 'att_sc_2',
    attemptNumber: 2,
    startTime: '2026-11-24T09:00:00.000Z',
    submitTime: '2026-11-24T09:10:00.000Z',
    answers: { q1_std_mcq: 'opt_1_C', q2_single: 'opt_2_B' },
    score: 0.5,
    totalScore: 0.5,
    createdAt: '2026-11-24T09:00:00.000Z',
    updatedAt: '2026-11-24T09:10:00.000Z',
  };

  const summary = summarizeStudentExamAttempts(exam, [att1, att2]);
  assert.equal(summary.attempts[0].answers['q1_std_mcq'], 'opt_1_A');
  assert.equal(summary.attempts[1].answers['q1_std_mcq'], 'opt_1_C');
  assert.equal(summary.attempts[0].score, 0);
  assert.equal(summary.attempts[1].score, 0.5);
});

// 6. Legacy single-element array answers remain compatible
test('Test 6: Legacy single-element array answers (["C"], ["opt_1_C"]) remain compatible in UI normalization and grading', () => {
  const exam = makeMixedExam();
  assert.equal(normalizeSingleChoiceAnswer(['C']), 'C');
  assert.equal(normalizeSingleChoiceAnswer(['opt_1_C']), 'opt_1_C');

  const resLabel = gradeExaminationSubmission(exam, { q1_std_mcq: ['C'], q2_single: ['B'] });
  assert.equal(resLabel.gradingResults['q1_std_mcq'].score, 0.25);
  assert.equal(resLabel.gradingResults['q2_single'].score, 0.25);

  const resId = gradeExaminationSubmission(exam, { q1_std_mcq: ['opt_1_C'], q2_single: ['opt_2_B'] });
  assert.equal(resId.gradingResults['q1_std_mcq'].score, 0.25);
  assert.equal(resId.gradingResults['q2_single'].score, 0.25);
});

// 7. Legacy multi-element array answers do NOT receive accidental credit
test('Test 7: Legacy multi-element array answers (["A","C"], ["opt_1_A","opt_1_C"]) receive strictly 0 points', () => {
  const exam = makeMixedExam();
  assert.equal(normalizeSingleChoiceAnswer(['A', 'C']), null);

  const res1 = gradeExaminationSubmission(exam, { q1_std_mcq: ['A', 'C'], q2_single: ['B', 'D'] });
  assert.equal(res1.gradingResults['q1_std_mcq'].score, 0);
  assert.equal(res1.gradingResults['q2_single'].score, 0);

  const res2 = gradeExaminationSubmission(exam, { q1_std_mcq: ['opt_1_A', 'opt_1_C'] });
  assert.equal(res2.gradingResults['q1_std_mcq'].score, 0);
});

// 8. True/False 4-statement questions still support independent a/b/c/d selections
test('Test 8: True/False 4-statement sub-questions retain independent selections and partial scoring', () => {
  const exam = makeMixedExam();
  const res3of4 = gradeExaminationSubmission(exam, {
    q3_tf: { a: true, b: false, c: true, d: true },
  });
  assert.equal(res3of4.gradingResults['q3_tf'].score, 0.5);

  const res4of4 = gradeExaminationSubmission(exam, {
    q3_tf: { a: true, b: false, c: true, d: false },
  });
  assert.equal(res4of4.gradingResults['q3_tf'].score, 1.0);
});

// 9. Grading consistency & Retake compatibility across identical attempts
test('Test 9: Repeated attempts with identical single-choice selections produce identical scores', () => {
  const exam = makeMixedExam();
  const ans = { q1_std_mcq: 'opt_1_C', q2_single: 'opt_2_B', q3_tf: { a: true, b: false, c: true, d: false } };
  const r1 = gradeExaminationSubmission(exam, ans);
  const r2 = gradeExaminationSubmission(exam, ans);
  assert.equal(r1.totalScore, 1.5);
  assert.equal(r2.totalScore, 1.5);
  assert.equal(r1.gradingResults['q1_std_mcq'].score, r2.gradingResults['q1_std_mcq'].score);
});

console.log(`\nALL ${passed}/${passed} SINGLE-CHOICE MCQ SELECTION REGRESSION TESTS PASSED!`);
