import assert from 'node:assert/strict';
import type { ExamAttempt, Examination } from '../types';
import {
  buildExamPdfDocumentTitle,
  buildSanitizedExamPaperData,
  canStudentReviewOrExportExam,
  formatExamGradeLabel,
  stripAnswerKeysFromQuestionForStudent,
} from './examPaperExport';

const sampleExam: Examination = {
  id: 'exam_phy_12',
  teacherId: 'teacher_1',
  title: 'Đề kiểm tra Vật lý 12 — Chương 1: Vật lý nhiệt',
  subjectId: 'sub_phy',
  subjectName: 'Vật lý 12',
  gradeLevel: '12',
  classIds: ['cls_12a1'],
  durationMinutes: 45,
  totalQuestions: 4,
  totalPoints: 10,
  shuffleQuestions: false,
  shuffleOptions: false,
  allowNavigation: true,
  status: 'published',
  allowReviewAttempts: true,
  stimulusGroups: [
    {
      id: 'stim_1',
      title: 'Ngữ liệu thí nghiệm nhiệt dung riêng',
      content: 'Đun nóng $2\\text{ kg}$ nước từ $20^\\circ\\text{C}$ lên $100^\\circ\\text{C}$.',
      linkedQuestionIds: ['q1', 'q2'],
    },
  ],
  questions: [
    {
      id: 'q1',
      questionId: 'q1',
      order: 1,
      sectionId: 'part_1_mcq',
      questionType: 'single_choice',
      type: 'multiple_choice',
      questionText: 'Nhiệt lượng cần cung cấp là bao nhiêu?',
      content: 'Nhiệt lượng cần cung cấp là bao nhiêu?',
      subjectId: 'sub_phy',
      difficulty: 'medium',
      points: 2.5,
      stimulusGroupId: 'stim_1',
      options: [
        { id: 'A', label: 'A', text: '$672\\text{ kJ}$', content: '$672\\text{ kJ}$', isCorrect: true },
        { id: 'B', label: 'B', text: '$336\\text{ kJ}$', content: '$336\\text{ kJ}$', isCorrect: false },
        { id: 'C', label: 'C', text: '$168\\text{ kJ}$', content: '$168\\text{ kJ}$', isCorrect: false },
        { id: 'D', label: 'D', text: '$84\\text{ kJ}$', content: '$84\\text{ kJ}$', isCorrect: false },
      ],
      correctAnswer: 'A',
      explanation: 'Dùng công thức Q = mcΔt.',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'q2',
      questionId: 'q2',
      order: 2,
      sectionId: 'part_1_mcq',
      questionType: 'single_choice',
      type: 'multiple_choice',
      questionText: 'Đơn vị của nhiệt dung riêng trong hệ SI là gì?',
      content: 'Đơn vị của nhiệt dung riêng trong hệ SI là gì?',
      subjectId: 'sub_phy',
      difficulty: 'easy',
      points: 2.5,
      stimulusGroupId: 'stim_1',
      options: [
        { id: 'A', label: 'A', text: 'J/kg', content: 'J/kg', isCorrect: false },
        { id: 'B', label: 'B', text: 'J/(kg.K)', content: 'J/(kg.K)', isCorrect: true },
        { id: 'C', label: 'C', text: 'J/K', content: 'J/K', isCorrect: false },
        { id: 'D', label: 'D', text: 'W/K', content: 'W/K', isCorrect: false },
      ],
      correctAnswer: 'B',
      explanation: 'Theo định nghĩa c = Q / (mΔT).',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'q3',
      questionId: 'q3',
      order: 3,
      sectionId: 'part_2_tf',
      questionType: 'true_false',
      type: 'true_false',
      questionText: 'Xét các phát biểu về nội năng của vật:',
      content: 'Xét các phát biểu về nội năng của vật:',
      subjectId: 'sub_phy',
      difficulty: 'medium',
      points: 4.0,
      options: [
        { id: 'a', label: 'a', text: 'Nội năng phụ thuộc vào nhiệt độ và thể tích.', content: 'Nội năng phụ thuộc vào nhiệt độ và thể tích.', isCorrect: true },
        { id: 'b', label: 'b', text: 'Nội năng luôn bằng 0 ở 0°C.', content: 'Nội năng luôn bằng 0 ở 0°C.', isCorrect: false },
        { id: 'c', label: 'c', text: 'Có thể làm thay đổi nội năng bằng thực hiện công.', content: 'Có thể làm thay đổi nội năng bằng thực hiện công.', isCorrect: true },
        { id: 'd', label: 'd', text: 'Nhiệt lượng là một dạng năng lượng dự trữ trong vật.', content: 'Nhiệt lượng là một dạng năng lượng dự trữ trong vật.', isCorrect: false },
      ],
      statementAnswers: { a: true, b: false, c: true, d: false },
      correctAnswer: 'a: Đúng, b: Sai, c: Đúng, d: Sai',
      explanation: 'Giải thích nội năng.',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'q4',
      questionId: 'q4',
      order: 4,
      sectionId: 'part_3_short',
      questionType: 'short_answer',
      type: 'short_answer',
      questionText: 'Tính nhiệt độ theo thang Kelvin của $27^\\circ\\text{C}$.',
      content: 'Tính nhiệt độ theo thang Kelvin của $27^\\circ\\text{C}$.',
      subjectId: 'sub_phy',
      difficulty: 'easy',
      points: 1.0,
      options: [],
      correctAnswer: '300',
      acceptedAnswers: ['300', '300K'],
      explanation: 'T = 27 + 273 = 300 K.',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const sampleCompletedAttempt: ExamAttempt = {
  id: 'att_1',
  examId: 'exam_phy_12',
  teacherId: 'teacher_1',
  studentId: 'stu_1',
  studentName: 'Nguyễn Minh Anh',
  className: '12A1',
  attemptNumber: 1,
  status: 'graded',
  score: 6.5,
  maxScore: 10,
  startTime: '2026-01-01T08:00:00.000Z',
  submitTime: '2026-01-01T08:30:00.000Z',
  deadline: '2026-01-01T08:45:00.000Z',
  createdAt: '2026-01-01T08:00:00.000Z',
  updatedAt: '2026-01-01T08:30:00.000Z',
  randomizedQuestionIds: ['q2', 'q1', 'q3', 'q4'],
  answers: {
    q1: { questionId: 'q1', answer: 'B', updatedAt: '2026-01-01T08:10:00.000Z' },
    q2: { questionId: 'q2', answer: 'B', updatedAt: '2026-01-01T08:12:00.000Z' },
    q3: {
      questionId: 'q3',
      answer: { a: true, b: true, c: true, d: false },
      updatedAt: '2026-01-01T08:15:00.000Z',
    },
    q4: { questionId: 'q4', answer: '300', updatedAt: '2026-01-01T08:20:00.000Z' },
  },
  gradingResults: {
    q1: {
      questionId: 'q1',
      questionType: 'single_choice',
      isCorrect: false,
      score: 0,
      maxScore: 2.5,
      gradingStatus: 'incorrect',
      studentAnswer: 'B',
      correctAnswer: 'A. $672\\text{ kJ}$',
      explanation: 'LEAKED_EXPLANATION',
    },
    q2: {
      questionId: 'q2',
      questionType: 'single_choice',
      isCorrect: true,
      score: 2.5,
      maxScore: 2.5,
      gradingStatus: 'correct',
      studentAnswer: 'B',
      correctAnswer: 'B. J/(kg.K)',
    },
    q3: {
      questionId: 'q3',
      questionType: 'true_false',
      isCorrect: false,
      isPartial: true,
      score: 2.0,
      maxScore: 4.0,
      gradingStatus: 'partial',
      studentAnswer: { a: true, b: true, c: true, d: false },
      correctAnswer: 'a) Đúng | b) Sai | c) Đúng | d) Sai',
      statementBreakdown: [
        { id: 'a', key: 'a', label: 'a)', studentChoice: true, correctChoice: true, isCorrect: true },
        { id: 'b', key: 'b', label: 'b)', studentChoice: true, correctChoice: false, isCorrect: false },
      ],
    },
    q4: {
      questionId: 'q4',
      questionType: 'short_answer',
      isCorrect: true,
      score: 1.0,
      maxScore: 1.0,
      gradingStatus: 'correct',
      studentAnswer: '300',
      correctAnswer: '300',
    },
  },
};

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log('Running examPaperExport tests...');

test('blocks student review/export when no attempts exist', () => {
  const res = canStudentReviewOrExportExam(sampleExam, []);
  assert.equal(res.allowed, false);
  assert.equal(res.completedCount, 0);
});

test('blocks student review/export when attempt is still in_progress', () => {
  const inProgress: ExamAttempt = {
    ...sampleCompletedAttempt,
    id: 'att_prog',
    status: 'in_progress',
  };
  const res = canStudentReviewOrExportExam(sampleExam, [inProgress]);
  assert.equal(res.allowed, false);
  assert.equal(res.completedCount, 0);
});

test('blocks student review/export when teacher disabled allowReviewAttempts', () => {
  const res = canStudentReviewOrExportExam(
    { ...sampleExam, allowReviewAttempts: false },
    [sampleCompletedAttempt]
  );
  assert.equal(res.allowed, false);
  assert.equal(res.completedCount, 1);
});

test('allows student review/export once attempt is completed and review is permitted', () => {
  const res = canStudentReviewOrExportExam(sampleExam, [sampleCompletedAttempt]);
  assert.equal(res.allowed, true);
  assert.equal(res.completedCount, 1);
});

test('stripAnswerKeysFromQuestionForStudent removes all answer keys and option flags', () => {
  const clean = stripAnswerKeysFromQuestionForStudent(sampleExam.questions[0]);
  assert.equal('correctAnswer' in clean, false);
  assert.equal('explanation' in clean, false);
  assert.equal('statementAnswers' in clean, false);
  clean.options?.forEach((opt) => {
    assert.equal('isCorrect' in opt, false);
  });
});

test('student exam paper NEVER leaks answer keys even if caller requests includeAnswerKey: true', () => {
  const paper = buildSanitizedExamPaperData(sampleExam, {
    viewerRole: 'student',
    attempt: sampleCompletedAttempt,
    includeStudentAnswers: true,
    includeAnswerKey: true, // adversarial attempt to force answer key
  });

  assert.equal(paper.includeAnswerKey, false);
  assert.equal(paper.includeStudentAnswers, true);
  assert.equal(paper.totalQuestions, 4);

  // Must preserve attempt's randomized order: q2 then q1 then q3 then q4
  assert.equal(paper.questions[0].question.id, 'q2');
  assert.equal(paper.questions[1].question.id, 'q1');

  // Shared stimulus must render full only on first occurrence (q2), compact ref on second (q1)
  assert.equal(paper.questions[0].renderFullStimulus, true);
  assert.equal(paper.questions[0].renderCompactStimulusRef, false);
  assert.equal(paper.questions[1].renderFullStimulus, false);
  assert.equal(paper.questions[1].renderCompactStimulusRef, true);

  // Verify ZERO leakage of answer keys or explanations
  for (const q of paper.questions) {
    assert.equal(q.teacherAnswerKeySummary, undefined);
    assert.equal(q.teacherExplanation, undefined);
    assert.equal('correctAnswer' in q.question, false);
    assert.equal('statementAnswers' in q.question, false);
    assert.equal('explanation' in q.question, false);
    for (const opt of q.options) {
      assert.equal(opt.isCorrectForTeacher, undefined);
    }
    for (const stmt of q.trueFalseStatements) {
      assert.equal(stmt.correctChoiceForTeacher, undefined);
    }
  }

  // Verify student's own selections & question-level right/wrong status are preserved
  const q1Item = paper.questions.find((q) => q.question.id === 'q1')!;
  assert.equal(q1Item.gradingStatus, 'incorrect');
  assert.equal(q1Item.options.find((o) => o.label === 'B')?.isSelectedByStudent, true);
  assert.equal(q1Item.options.find((o) => o.label === 'A')?.isSelectedByStudent, false);

  const q3Item = paper.questions.find((q) => q.question.id === 'q3')!;
  assert.equal(q3Item.gradingStatus, 'partial');
  assert.equal(q3Item.trueFalseStatements.find((s) => s.key === 'a')?.studentChoice, true);
  assert.equal(q3Item.trueFalseStatements.find((s) => s.key === 'b')?.studentChoice, true);
  assert.equal(q3Item.trueFalseStatements.find((s) => s.key === 'd')?.studentChoice, false);

  const q4Item = paper.questions.find((q) => q.question.id === 'q4')!;
  assert.equal(q4Item.studentTextAnswer, '300');
  assert.equal(q4Item.gradingStatus, 'correct');
});

test('student clean blank exam paper omits student selections and statuses', () => {
  const paper = buildSanitizedExamPaperData(sampleExam, {
    viewerRole: 'student',
    attempt: null,
    includeStudentAnswers: false,
  });

  assert.equal(paper.includeStudentAnswers, false);
  assert.equal(paper.attemptMeta, undefined);
  assert.equal(paper.questions[0].question.id, 'q1'); // original order
  for (const q of paper.questions) {
    assert.equal(q.hasStudentAttemptData, false);
    assert.equal(q.gradingStatus, undefined);
    assert.equal(q.options.some((o) => o.isSelectedByStudent), false);
  }
});

test('teacher role can optionally include answer keys in paper data', () => {
  const paper = buildSanitizedExamPaperData(sampleExam, {
    viewerRole: 'teacher',
    includeAnswerKey: true,
  });

  assert.equal(paper.includeAnswerKey, true);
  const q1Item = paper.questions.find((q) => q.question.id === 'q1')!;
  assert.equal(q1Item.teacherAnswerKeySummary, 'A');
  assert.equal(q1Item.options.find((o) => o.label === 'A')?.isCorrectForTeacher, true);
  assert.equal(q1Item.options.find((o) => o.label === 'B')?.isCorrectForTeacher, false);

  const q3Item = paper.questions.find((q) => q.question.id === 'q3')!;
  assert.equal(q3Item.teacherAnswerKeySummary, 'a) Đ · b) S · c) Đ · d) S');
  assert.equal(q3Item.trueFalseStatements.find((s) => s.key === 'a')?.correctChoiceForTeacher, true);
  assert.equal(q3Item.trueFalseStatements.find((s) => s.key === 'b')?.correctChoiceForTeacher, false);
});

test('buildExamPdfDocumentTitle sanitizes forbidden filename characters and appends clear mode suffix', () => {
  const title1 = buildExamPdfDocumentTitle(
    { title: 'Đề thi: Vật lý / Chương 1? *2026*', subjectName: 'Vật lý' },
    { includeStudentAnswers: true }
  );
  assert.equal(/[\\/:*?"<>|]/.test(title1), false);
  assert.ok(title1.endsWith('- Kem bai lam'));

  const title2 = buildExamPdfDocumentTitle(
    { title: 'Đề thi thử THPTQG', subjectName: 'Toán' },
    { includeStudentAnswers: false }
  );
  assert.ok(title2.endsWith('- De thi'));
});

test('formatExamGradeLabel avoids duplicating "Khối" prefix', () => {
  assert.equal(formatExamGradeLabel('Khối 12'), 'Khối 12');
  assert.equal(formatExamGradeLabel('Khối Khối 12'), 'Khối 12');
  assert.equal(formatExamGradeLabel('12'), 'Khối 12');
  assert.equal(formatExamGradeLabel('Lớp 11'), 'Lớp 11');
  assert.equal(formatExamGradeLabel('THCS'), 'Khối THCS');
  assert.equal(formatExamGradeLabel('  '), undefined);
});

console.log(`All ${passed} examPaperExport tests passed!`);
