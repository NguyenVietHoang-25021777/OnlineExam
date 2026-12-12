import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveStudentAnswerDisplay, unwrapStudentAnswerValue } from './examAnswerDisplay';

test('unwrapStudentAnswerValue unwraps StudentAnswerItem records cleanly', () => {
  assert.equal(unwrapStudentAnswerValue({ questionId: 'q1', answer: 'B' }), 'B');
  assert.deepEqual(
    unwrapStudentAnswerValue({ questionId: 'q2', answer: { a: true, b: false } }),
    { a: true, b: false }
  );
  assert.equal(unwrapStudentAnswerValue('A'), 'A');
  assert.equal(unwrapStudentAnswerValue(undefined), undefined);
});

test('resolveStudentAnswerDisplay returns option label AND full LaTeX content for single choice without duplicate prefix', () => {
  const question = {
    questionType: 'single_choice' as const,
    options: [
      { id: 'A', label: 'A', text: '$v = v_0 + at$', isCorrect: false },
      { id: 'B', label: 'B', text: 'B. $F = m \\cdot a$', isCorrect: true },
      { id: 'C', label: 'C', text: '$W_đ = \\frac{1}{2}mv^2$', isCorrect: false },
      { id: 'D', label: 'D', text: '$p = mv$', isCorrect: false },
    ],
  };

  const resolved = resolveStudentAnswerDisplay(question, { questionId: 'q1', answer: 'B' });
  assert.equal(resolved.kind, 'options');
  if (resolved.kind === 'options') {
    assert.equal(resolved.items.length, 1);
    assert.equal(resolved.items[0].label, 'B');
    assert.equal(resolved.items[0].text, '$F = m \\cdot a$');
    // Strictly never leaks isCorrect / correctAnswer
    assert.equal('isCorrect' in resolved.items[0], false);
  }
});

test('resolveStudentAnswerDisplay resolves multiple choice arrays and true/false statements with statement content', () => {
  const tfQuestion = {
    questionType: 'true_false' as const,
    options: [
      { id: 'a', label: 'a', text: 'a) Gia tốc hướng về vị trí cân bằng $a = -\\omega^2 x$', isCorrect: true },
      { id: 'b', label: 'b', text: 'Vận tốc sớm pha $\\frac{\\pi}{2}$ so với li độ', isCorrect: true },
      { id: 'c', label: 'c', text: 'Chu kì tỉ lệ với biên độ $A$', isCorrect: false },
      { id: 'd', label: 'd', text: 'Cơ năng bảo toàn khi không có ma sát', isCorrect: true },
    ],
  };

  const resolved = resolveStudentAnswerDisplay(tfQuestion, {
    a: true,
    b: false,
    c: true,
  });
  assert.equal(resolved.kind, 'true_false');
  if (resolved.kind === 'true_false') {
    assert.equal(resolved.statements.length, 4);
    assert.equal(resolved.statements[0].key, 'a');
    assert.equal(resolved.statements[0].choice, true);
    assert.equal(resolved.statements[0].text, 'Gia tốc hướng về vị trí cân bằng $a = -\\omega^2 x$');
    assert.equal(resolved.statements[1].choice, false);
    assert.equal(resolved.statements[2].choice, true);
    assert.equal(resolved.statements[3].choice, null);
    for (const st of resolved.statements) {
      assert.equal('isCorrect' in st, false);
      assert.equal('correctChoice' in st, false);
    }
  }
});

test('resolveStudentAnswerDisplay handles short answer and unanswered cleanly', () => {
  const shortQ = { questionType: 'short_answer' as const, options: [] };
  assert.deepEqual(resolveStudentAnswerDisplay(shortQ, '2,5'), { kind: 'text', value: '2,5' });
  assert.deepEqual(resolveStudentAnswerDisplay(shortQ, ''), { kind: 'unanswered' });
  assert.deepEqual(resolveStudentAnswerDisplay(shortQ, null), { kind: 'unanswered' });
});
