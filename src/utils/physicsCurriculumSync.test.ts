import assert from 'node:assert/strict';
import test from 'node:test';
import {
  KNTT_CURRICULUM_LESSONS,
  KNTT_TEXTBOOKS,
} from '../components/physicsLab/knttCurriculumData';
import type { Skill, Subject, Topic } from '../types';
import { getChaptersForSubject, getLessonsForChapter } from './practiceClassification';
import {
  getPhysicsLabCurriculumBlueprints,
  isGenericPhysicsSubject,
  mergePhysicsSyncPlanIntoState,
  normalizeChapterMatchKey,
  planPhysicsCurriculumSync,
} from './physicsCurriculumSync';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

test('blueprints stay 100% aligned with KNTT_TEXTBOOKS and KNTT_CURRICULUM_LESSONS', () => {
  const allBlueprints = getPhysicsLabCurriculumBlueprints({
    grades: [10, 11, 12],
    includeSpecialized: true,
  });

  const expectedChapterCount = KNTT_TEXTBOOKS.reduce(
    (sum, book) => sum + book.chaptersOrTopics.length,
    0
  );
  assert.equal(allBlueprints.length, expectedChapterCount);
  assert.equal(allBlueprints.length, 24); // 7+3 (G10) + 4+3 (G11) + 4+3 (G12)

  const totalLessons = allBlueprints.reduce((sum, bp) => sum + bp.lessons.length, 0);
  assert.equal(totalLessons, KNTT_CURRICULUM_LESSONS.length);
  assert.equal(totalLessons, 116);

  // Main-only option excludes the 9 specialized topics (15 chapters, 85 lessons)
  const mainOnly = getPhysicsLabCurriculumBlueprints({
    grades: [10, 11, 12],
    includeSpecialized: false,
  });
  assert.equal(mainOnly.length, 15);
  assert.equal(
    mainOnly.reduce((sum, bp) => sum + bp.lessons.length, 0),
    85
  );
});

test('full sync plan creates valid Firestore-compliant documents and is strictly idempotent', () => {
  const teacherId = 'teacher_uid_abc123';
  const plan1 = planPhysicsCurriculumSync({
    teacherId,
    existingSubjects: [],
    existingTopics: [],
    existingSkills: [],
    nowIso: '2026-04-12T00:00:00.000Z',
  });

  assert.equal(plan1.subjectsToCreate.length, 3);
  assert.equal(plan1.topicsToCreate.length, 24);
  assert.equal(plan1.skillsToCreate.length, 116);
  assert.equal(plan1.totalWrites, 143);

  // Verify every single record conforms strictly to firestore.rules limits
  for (const sub of plan1.subjectsToCreate) {
    assert.match(sub.id, VALID_ID_REGEX);
    assert.equal(sub.teacherId, teacherId);
    assert.ok(sub.name.length > 0 && sub.name.length <= 200);
    assert.ok(sub.code.length > 0 && sub.code.length <= 64);
    assert.ok(sub.color.length <= 32);
    assert.ok((sub.description || '').length <= 2000);
    assert.ok(Object.keys(sub).length <= 15);
  }

  for (const top of plan1.topicsToCreate) {
    assert.match(top.id, VALID_ID_REGEX);
    assert.equal(top.teacherId, teacherId);
    assert.ok(top.name.length > 0 && top.name.length <= 300);
    assert.ok(typeof top.order === 'number' && top.order >= 0 && top.order <= 10000);
    assert.ok((top.description || '').length <= 2000);
    assert.ok(Object.keys(top).length <= 15);
  }

  for (const skl of plan1.skillsToCreate) {
    assert.match(skl.id, VALID_ID_REGEX);
    assert.equal(skl.teacherId, teacherId);
    assert.ok(skl.name.length > 0 && skl.name.length <= 300);
    assert.ok(skl.code.length > 0 && skl.code.length <= 64);
    assert.ok(['easy', 'medium', 'hard'].includes(skl.difficulty));
    assert.ok((skl.description || '').length <= 2000);
    assert.ok(Object.keys(skl).length <= 16);
  }

  const mergedState = mergePhysicsSyncPlanIntoState({
    existingSubjects: [],
    existingTopics: [],
    existingSkills: [],
    plan: plan1,
  });

  // Running sync a second time must produce ZERO writes
  const plan2 = planPhysicsCurriculumSync({
    teacherId,
    existingSubjects: mergedState.subjects,
    existingTopics: mergedState.topics,
    existingSkills: mergedState.skills,
    nowIso: '2026-04-12T01:00:00.000Z',
  });

  assert.equal(plan2.totalWrites, 0);
  assert.equal(plan2.subjectsToCreate.length, 0);
  assert.equal(plan2.topicsToCreate.length, 0);
  assert.equal(plan2.topicsToUpdate.length, 0);
  assert.equal(plan2.skillsToCreate.length, 0);
  assert.equal(plan2.skillsToUpdate.length, 0);
  assert.equal(plan2.reusedSubjectIds.length, 3);
  assert.equal(plan2.reusedTopicIds.length, 24);
  assert.equal(plan2.reusedSkillIds.length, 116);

  // Verify synced chapters and lessons flow cleanly into practiceClassification selectors
  const g10Sub = mergedState.subjects.find((s) => s.code === 'VL10')!;
  const g10Chapters = getChaptersForSubject(mergedState.topics, g10Sub.id, '10', mergedState.subjects);
  assert.equal(g10Chapters.length, 10);
  assert.equal(g10Chapters[0].name, 'Chương I: Mở đầu');

  const ch1Lessons = getLessonsForChapter(mergedState.skills, g10Sub.id, g10Chapters[0].id);
  assert.equal(ch1Lessons.length, 3);
  assert.equal(ch1Lessons[0].code, 'VL10-B01');
  assert.equal(ch1Lessons[2].code, 'VL10-B03');
});

test('non-destructive merge reuses existing teacher Physics subject and Roman/Arabic or lí/lý chapters', () => {
  const teacherId = 'teacher_custom_1';
  const existingSubjects: Subject[] = [
    {
      id: 'sub_math_custom',
      teacherId,
      name: 'Toán học 10',
      code: 'TOAN10',
      color: '#2563eb',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'sub_custom_ly12',
      teacherId,
      name: 'Vật lí 12',
      code: 'LY12',
      color: '#dc2626',
      description: 'Môn tự tạo của giáo viên',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const existingTopics: Topic[] = [
    {
      id: 'top_custom_nhiet',
      teacherId,
      subjectId: 'sub_custom_ly12',
      name: 'Chương 1: Vật lý nhiệt', // Arabic "1" + "lý" vs KNTT "Chương I: Vật lí nhiệt"
      order: 1,
      description: 'Chương tự tạo trước đó',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'top_custom_extra',
      teacherId,
      subjectId: 'sub_custom_ly12',
      name: 'Ôn tập học kỳ I',
      order: 99,
      description: 'Chủ đề riêng của giáo viên',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  assert.equal(
    normalizeChapterMatchKey('Chương 1: Vật lý nhiệt'),
    normalizeChapterMatchKey('Chương I: Vật lí nhiệt')
  );

  const plan = planPhysicsCurriculumSync({
    teacherId,
    existingSubjects,
    existingTopics,
    existingSkills: [],
    options: { grades: [12], includeSpecialized: false, includeLessons: false },
  });

  // Must reuse teacher's existing Vật lí 12 subject without creating a duplicate
  assert.equal(plan.subjectsToCreate.length, 0);
  assert.deepEqual(plan.reusedSubjectIds, ['sub_custom_ly12']);

  // Must reuse existing Chương 1: Vật lý nhiệt and create only the 3 missing main chapters
  assert.deepEqual(plan.reusedTopicIds, ['top_custom_nhiet']);
  assert.equal(plan.topicsToCreate.length, 3);
  assert.ok(plan.topicsToCreate.every((t) => t.subjectId === 'sub_custom_ly12'));

  const merged = mergePhysicsSyncPlanIntoState({
    existingSubjects,
    existingTopics,
    existingSkills: [],
    plan,
  });

  // Unrelated Toán học 10 and custom topic "Ôn tập học kỳ I" remain untouched
  assert.ok(merged.subjects.some((s) => s.id === 'sub_math_custom'));
  assert.ok(merged.topics.some((t) => t.id === 'top_custom_extra'));
  assert.equal(merged.topics.filter((t) => t.subjectId === 'sub_custom_ly12').length, 5);
});

test('single_subject mode prefixes chapters with Lớp 10/11/12 so grade filtering works automatically', () => {
  const teacherId = 'teacher_single_1';
  const genericPhysics: Subject = {
    id: 'sub_physics_generic',
    teacherId,
    name: 'Vật lý',
    code: 'VL',
    color: '#0284c7',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  assert.equal(isGenericPhysicsSubject(genericPhysics), true);
  assert.equal(isGenericPhysicsSubject({ name: 'Vật lý 10', code: 'VL10' }), false);

  const plan = planPhysicsCurriculumSync({
    teacherId,
    existingSubjects: [genericPhysics],
    existingTopics: [],
    existingSkills: [],
    options: {
      grades: [10, 11, 12],
      includeSpecialized: false,
      includeLessons: true,
      mode: 'single_subject',
      targetSubjectId: genericPhysics.id,
    },
  });

  assert.equal(plan.mode, 'single_subject');
  assert.equal(plan.subjectsToCreate.length, 0);
  assert.equal(plan.topicsToCreate.length, 15);
  assert.ok(plan.topicsToCreate[0].name.startsWith('Lớp 10 — '));

  const merged = mergePhysicsSyncPlanIntoState({
    existingSubjects: [genericPhysics],
    existingTopics: [],
    existingSkills: [],
    plan,
  });

  const g11Chapters = getChaptersForSubject(merged.topics, genericPhysics.id, '11', merged.subjects);
  assert.equal(g11Chapters.length, 4);
  assert.ok(g11Chapters.every((ch) => ch.name.startsWith('Lớp 11 — ')));

  // Second run in single_subject mode is also idempotent (0 writes)
  const secondPlan = planPhysicsCurriculumSync({
    teacherId,
    existingSubjects: merged.subjects,
    existingTopics: merged.topics,
    existingSkills: merged.skills,
    options: {
      grades: [10, 11, 12],
      includeSpecialized: false,
      includeLessons: true,
      mode: 'single_subject',
      targetSubjectId: genericPhysics.id,
    },
  });
  assert.equal(secondPlan.totalWrites, 0);
});
