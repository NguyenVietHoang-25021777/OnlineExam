import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  gradeExaminationSubmission,
  sanitizeAttemptForStudentView,
  shouldRevealAnswersToStudent,
} from './examStandard';

test('shouldRevealAnswersToStudent always keeps correct answers hidden for students', () => {
  assert.equal(shouldRevealAnswersToStudent({ resultReleaseMode: 'score_only' }), false);
  assert.equal(shouldRevealAnswersToStudent({ resultReleaseMode: 'immediate_with_answers' }), false);
  assert.equal(
    shouldRevealAnswersToStudent({ resultReleaseMode: 'after_exam_ends', resultsPublished: true, status: 'closed' }),
    false
  );
  assert.equal(
    shouldRevealAnswersToStudent({ resultReleaseMode: 'manual_publish', resultsPublished: true }),
    false
  );
});

test('sanitizeAttemptForStudentView strips correctAnswer, explanation, and T/F binary statement keys while preserving right/wrong status', () => {
  const sampleExam: any = {
    id: 'exam_privacy_1',
    examTemplateType: 'custom',
    resultReleaseMode: 'immediate_with_answers',
    totalPoints: 2,
    questions: [
      {
        id: 'q1',
        type: 'multiple_choice',
        points: 0.5,
        content: '1 + 1 = ?',
        options: [
          { id: 'A', label: 'A', content: '1', isCorrect: false },
          { id: 'B', label: 'B', content: '2', isCorrect: true },
          { id: 'C', label: 'C', content: '3', isCorrect: false },
          { id: 'D', label: 'D', content: '4', isCorrect: false },
        ],
        correctAnswer: 'B',
        explanation: 'Vì 1 + 1 = 2 nên chọn B.',
      },
      {
        id: 'q2',
        type: 'true_false',
        points: 1.0,
        content: 'Xét các mệnh đề:',
        options: [
          { id: 'a', label: 'a', content: 'Mệnh đề a', isCorrect: true },
          { id: 'b', label: 'b', content: 'Mệnh đề b', isCorrect: false },
          { id: 'c', label: 'c', content: 'Mệnh đề c', isCorrect: true },
          { id: 'd', label: 'd', content: 'Mệnh đề d', isCorrect: false },
        ],
        statementAnswers: { a: true, b: false, c: true, d: false },
        explanation: 'Giải thích từng mệnh đề...',
      },
      {
        id: 'q3',
        type: 'short_answer',
        points: 0.5,
        content: 'Kết quả là bao nhiêu?',
        correctAnswer: '42',
        explanation: 'Đáp số là 42.',
      },
    ],
  };

  // Simulate a historical attempt that previously stored revealed answers
  const gradedWithKeys = gradeExaminationSubmission(
    sampleExam,
    {
      q1: 'A', // wrong
      q2: { a: true, b: true, c: true, d: false }, // 3/4 correct (partial)
      q3: '42', // correct
    },
    { revealCorrectAnswers: true }
  );

  const legacyAttempt = {
    id: 'att_legacy_1',
    examId: 'exam_privacy_1',
    score: gradedWithKeys.totalScore,
    maxScore: gradedWithKeys.maxScore,
    gradingResults: gradedWithKeys.gradingResults,
    questionGradingResults: Object.values(gradedWithKeys.gradingResults),
  };

  const sanitized = sanitizeAttemptForStudentView(legacyAttempt);

  // Check MCQ wrong question: shows incorrect status & 0 pts, hides correctAnswer & explanation
  const sQ1 = sanitized.gradingResults.q1;
  assert.equal(sQ1.isCorrect, false);
  assert.equal(sQ1.gradingStatus, 'incorrect');
  assert.equal(sQ1.score, 0);
  assert.equal(sQ1.studentAnswer, 'A');
  assert.equal(sQ1.correctAnswer, undefined);
  assert.equal(sQ1.explanation, undefined);

  // Check T/F partial question: shows 3/4 count & partial score, hides correctAnswer & binary per-statement keys
  const sQ2 = sanitized.gradingResults.q2;
  assert.equal(sQ2.isCorrect, false);
  assert.equal(sQ2.isPartial, true);
  assert.equal(sQ2.correctStatementsCount, 3);
  assert.equal(sQ2.correctAnswer, undefined);
  assert.equal(sQ2.explanation, undefined);
  assert.ok(Array.isArray(sQ2.statementBreakdown));
  for (const stmt of sQ2.statementBreakdown!) {
    assert.equal((stmt as any).correctChoice, undefined);
    assert.equal((stmt as any).isCorrect, undefined);
  }

  // Check Short Answer correct question: shows correct status & full score, hides correctAnswer & explanation
  const sQ3 = sanitized.gradingResults.q3;
  assert.equal(sQ3.isCorrect, true);
  assert.equal(sQ3.score, 0.5);
  assert.equal(sQ3.correctAnswer, undefined);
  assert.equal(sQ3.explanation, undefined);

  // questionGradingResults array must also be sanitized
  for (const item of sanitized.questionGradingResults) {
    assert.equal(item.correctAnswer, undefined);
    assert.equal(item.explanation, undefined);
  }
});

test('server.ts and OnlineExamEngine.tsx never expose correctAnswer or explanation to students', () => {
  const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(
    serverSource.includes('sanitizeAttemptForStudentView'),
    'server.ts must sanitize student attempt responses'
  );
  assert.ok(
    serverSource.includes('const revealCorrectAnswers = false;'),
    'finalize-attempt must grade with revealCorrectAnswers = false'
  );

  const engineSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/exams/OnlineExamEngine.tsx'),
    'utf8'
  );
  assert.ok(
    engineSource.includes('sanitizeAttemptForStudentView'),
    'OnlineExamEngine must defensively sanitize completedAttempt'
  );
  assert.equal(
    engineSource.includes('res.correctAnswer'),
    false,
    'OnlineExamEngine must not render res.correctAnswer to students'
  );
  assert.equal(
    engineSource.includes('q.explanation'),
    false,
    'OnlineExamEngine must not render q.explanation to students'
  );
});
