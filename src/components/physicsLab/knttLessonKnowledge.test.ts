import assert from 'node:assert/strict';
import test from 'node:test';
import { KNTT_CURRICULUM_LESSONS } from './knttCurriculumData';
import {
  ALL_KNTT_LESSON_KNOWLEDGE,
  KNTT_LESSON_KNOWLEDGE_MAP,
  getKNTTFormulaCount,
  getKNTTLessonKnowledge,
  matchesLessonKnowledgeQuery,
} from './knttLessonKnowledge';

test('KNTT lesson knowledge covers 100% of all 116 KNTT curriculum lessons with zero duplicates or orphans', () => {
  const curriculumIds = new Set(KNTT_CURRICULUM_LESSONS.map(l => l.id));
  const knowledgeIds = ALL_KNTT_LESSON_KNOWLEDGE.map(k => k.lessonId);
  const uniqueKnowledgeIds = new Set(knowledgeIds);

  assert.equal(
    knowledgeIds.length,
    uniqueKnowledgeIds.size,
    'Duplicate lessonId entries found in ALL_KNTT_LESSON_KNOWLEDGE'
  );
  assert.equal(
    uniqueKnowledgeIds.size,
    curriculumIds.size,
    `Expected ${curriculumIds.size} knowledge entries, got ${uniqueKnowledgeIds.size}`
  );

  for (const lesson of KNTT_CURRICULUM_LESSONS) {
    const entry = getKNTTLessonKnowledge(lesson.id);
    assert.ok(entry, `Missing knowledge entry for lesson ${lesson.id} (${lesson.lessonTitleVi})`);
    assert.ok(
      entry.coreConcepts.length >= 2,
      `Lesson ${lesson.id} should have at least 2 core concepts`
    );
    for (const concept of entry.coreConcepts) {
      assert.ok(concept.trim().length > 10, `Concept too short in ${lesson.id}`);
    }
    for (const formula of entry.importantFormulas) {
      assert.ok(formula.name.trim().length > 0, `Empty formula name in ${lesson.id}`);
      assert.ok(formula.latex.trim().length > 0, `Empty formula latex in ${lesson.id}`);
      assert.ok(formula.variables.trim().length > 0, `Empty formula variables in ${lesson.id}`);
      assert.equal(
        formula.latex.startsWith('$'),
        false,
        `Formula latex in ${lesson.id} should not be wrapped in $ delimiters`
      );
    }
  }

  for (const id of Object.keys(KNTT_LESSON_KNOWLEDGE_MAP)) {
    assert.ok(curriculumIds.has(id), `Orphan knowledge entry ${id} not found in KNTT_CURRICULUM_LESSONS`);
  }
});

test('Key quantitative lessons across Grades 10, 11, and 12 contain important KNTT formulas and search matches', () => {
  const keyFormulaLessons = [
    'kntt_g10_main_b09', // Chuyển động thẳng biến đổi đều
    'kntt_g10_main_b15', // Định luật 2 Newton
    'kntt_g10_main_b26', // Cơ năng và bảo toàn cơ năng
    'kntt_g10_main_b33', // Định luật Hooke
    'kntt_g11_main_b01', // Dao động điều hòa
    'kntt_g11_main_b12', // Giao thoa sóng
    'kntt_g11_main_b16', // Định luật Coulomb
    'kntt_g11_main_b24', // Nguồn điện / Định luật Ohm toàn mạch
    'kntt_g12_main_b02', // Định luật I NĐLH
    'kntt_g12_main_b11', // Phương trình trạng thái khí lí tưởng
    'kntt_g12_main_b16', // Từ thông & Faraday
    'kntt_g12_main_b23', // Phóng xạ
    'kntt_g12_spec_b02', // Mạch RLC nối tiếp
    'kntt_g12_spec_b09', // Quang điện & Einstein
  ];

  for (const id of keyFormulaLessons) {
    assert.ok(
      getKNTTFormulaCount(id) >= 1,
      `Expected at least 1 important formula for key lesson ${id}`
    );
  }

  assert.equal(matchesLessonKnowledgeQuery('kntt_g10_main_b33', 'hooke'), true);
  assert.equal(matchesLessonKnowledgeQuery('kntt_g12_main_b09', 'boyle'), true);
  assert.equal(matchesLessonKnowledgeQuery('kntt_g12_main_b16', 'faraday'), true);
  assert.equal(matchesLessonKnowledgeQuery('kntt_g11_main_b16', 'coulomb'), true);
});
