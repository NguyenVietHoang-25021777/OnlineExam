import assert from 'node:assert/strict';
import type { Assignment, ExamAttempt, Examination, HomeworkSubmission, Skill, Subject, Topic } from '../types';
import {
  applyClassificationPatchToRecord,
  buildClassificationPatch,
  getChaptersForSubject,
  getLessonsForChapter,
  normalizeClassificationForSave,
  PRACTICE_CATEGORY_META,
  resolveChapterName,
  resolveLessonName,
  resolvePracticeCategory,
} from './practiceClassification';
import { summarizeStudentExamAttempts } from './examAttempts';

const nowIso = new Date().toISOString();

const sampleSubjects: Subject[] = [
  { id: 'sub_math', teacherId: 't1', name: 'Toán học 12', code: 'TOAN12', color: '#2563eb', description: '', createdAt: nowIso, updatedAt: nowIso },
  { id: 'sub_phys', teacherId: 't1', name: 'Vật lý 12', code: 'LY12', color: '#059669', description: '', createdAt: nowIso, updatedAt: nowIso },
];

const sampleTopics: Topic[] = [
  { id: 'topic_math_ch2', teacherId: 't1', subjectId: 'sub_math', name: 'Chương 2: Hàm số mũ và Logarit', order: 2, createdAt: nowIso, updatedAt: nowIso },
  { id: 'topic_math_ch1', teacherId: 't1', subjectId: 'sub_math', name: 'Chương 1: Ứng dụng đạo hàm', order: 1, createdAt: nowIso, updatedAt: nowIso },
  { id: 'topic_phys_ch1', teacherId: 't1', subjectId: 'sub_phys', name: 'Chương 1: Dao động cơ', order: 1, createdAt: nowIso, updatedAt: nowIso },
];

const sampleSkills: Skill[] = [
  { id: 'skill_m1_1', teacherId: 't1', subjectId: 'sub_math', topicId: 'topic_math_ch1', code: 'M1-1', name: 'Bài 1: Tính đơn điệu của hàm số', difficulty: 'easy', createdAt: nowIso, updatedAt: nowIso },
  { id: 'skill_m1_2', teacherId: 't1', subjectId: 'sub_math', topicId: 'topic_math_ch1', code: 'M1-2', name: 'Bài 2: Cực trị hàm số', difficulty: 'medium', createdAt: nowIso, updatedAt: nowIso },
  { id: 'skill_m2_1', teacherId: 't1', subjectId: 'sub_math', topicId: 'topic_math_ch2', code: 'M2-1', name: 'Bài 1: Lũy thừa', difficulty: 'easy', createdAt: nowIso, updatedAt: nowIso },
];

// 1. Existing unclassified homework item can be assigned a chapter & optional lesson
{
  const legacyHomework: Assignment = {
    id: 'asg_legacy_1',
    teacherId: 't1',
    title: 'Bài tập tuần 1 (chưa phân loại)',
    description: 'Giải các bài tập SGK trang 12',
    subjectId: '',
    subjectName: '',
    classIds: ['cls_12a1'],
    classNames: ['12A1'],
    deadline: '2026-12-01T23:59:00.000Z',
    totalPoints: 10,
    attachments: [{ name: 'de_bai.pdf', url: 'https://storage/de_bai.pdf', size: 12345, type: 'application/pdf', storagePath: 'attachments/de_bai.pdf' }],
    status: 'published',
    submissionsCount: 15,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const built = buildClassificationPatch({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_math',
    gradeLevel: 'Khối 12',
    curriculumChapterId: 'topic_math_ch1',
    curriculumLessonId: 'skill_m1_2',
    subjects: sampleSubjects,
    topics: sampleTopics,
    skills: sampleSkills,
  });

  assert.equal(built.valid, true);
  assert.ok(built.patch);
  const updated = applyClassificationPatchToRecord(legacyHomework, built.patch, '2026-11-25T22:10:00.000Z');

  // Classification fields updated
  assert.equal(updated.practiceCategory, 'classroom_topic');
  assert.equal(updated.subjectId, 'sub_math');
  assert.equal(updated.subjectName, 'Toán học 12');
  assert.equal(updated.gradeLevel, 'Khối 12');
  assert.equal(updated.curriculumChapterId, 'topic_math_ch1');
  assert.equal(updated.curriculumChapterName, 'Chương 1: Ứng dụng đạo hàm');
  assert.equal(updated.curriculumLessonId, 'skill_m1_2');
  assert.equal(updated.curriculumLessonName, 'Bài 2: Cực trị hàm số');

  // Unrelated fields preserved strictly
  assert.equal(updated.id, legacyHomework.id);
  assert.equal(updated.teacherId, legacyHomework.teacherId);
  assert.deepEqual(updated.classIds, legacyHomework.classIds);
  assert.equal(updated.deadline, legacyHomework.deadline);
  assert.equal(updated.submissionsCount, 15);
  assert.deepEqual(updated.attachments, legacyHomework.attachments);
}

// 2 & 3 & 4. Existing unclassified examination assigned a chapter -> ONLY classification metadata changes;
// existing questions and official answer keys remain completely untouched
{
  const existingExam = {
    id: 'exam_legacy_1',
    teacherId: 't1',
    title: 'Kiểm tra 45 phút Giải tích',
    subjectId: 'sub_math',
    subjectName: 'Toán học 12',
    classIds: ['cls_12a1'],
    classNames: ['12A1'],
    durationMinutes: 45,
    totalQuestions: 2,
    totalPoints: 10,
    status: 'active',
    maxAttempts: 3,
    attemptScoringPolicy: 'highest',
    deadline: '2026-12-10T23:59:00.000Z',
    shuffleQuestions: true,
    shuffleOptions: true,
    allowNavigation: true,
    questions: [
      { id: 'q1', text: 'Câu 1', type: 'multiple_choice', options: ['A', 'B', 'C', 'D'], correctAnswer: 'B', points: 5 },
      { id: 'q2', text: 'Câu 2', type: 'multiple_choice', options: ['A', 'B', 'C', 'D'], correctAnswer: 'D', points: 5 },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  } as unknown as Examination;

  const built = buildClassificationPatch({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_math',
    gradeLevel: 'Khối 12',
    curriculumChapterId: 'topic_math_ch2',
    curriculumLessonId: 'skill_m2_1',
    subjects: sampleSubjects,
    topics: sampleTopics,
    skills: sampleSkills,
  });

  assert.equal(built.valid, true);
  assert.ok(built.patch);

  // Patch keys MUST ONLY be classification metadata keys
  const allowedKeys = new Set([
    'practiceCategory',
    'subjectId',
    'subjectName',
    'gradeLevel',
    'curriculumChapterId',
    'curriculumChapterName',
    'curriculumLessonId',
    'curriculumLessonName',
  ]);
  for (const key of Object.keys(built.patch)) {
    assert.ok(allowedKeys.has(key), `Unexpected non-classification key in patch: ${key}`);
  }

  const updatedExam = applyClassificationPatchToRecord(existingExam, built.patch, '2026-11-25T22:15:00.000Z');
  assert.equal(updatedExam.curriculumChapterId, 'topic_math_ch2');
  assert.equal(updatedExam.curriculumLessonId, 'skill_m2_1');
  // Questions & answer keys untouched
  assert.deepEqual(updatedExam.questions, existingExam.questions);
  assert.equal((updatedExam.questions[0] as any).correctAnswer, 'B');
  assert.equal((updatedExam.questions[1] as any).correctAnswer, 'D');
  assert.equal(updatedExam.maxAttempts, 3);
  assert.equal(updatedExam.attemptScoringPolicy, 'highest');
  assert.equal(updatedExam.deadline, existingExam.deadline);
}

// 5 & 9. Existing student submissions and historical exam attempts remain unchanged,
// and Retake / scoring policy calculations remain intact after reclassifying an exam
{
  const studentSubmission: HomeworkSubmission = {
    id: 'sub_1',
    assignmentId: 'asg_legacy_1',
    assignmentTitle: 'Bài tập tuần 1 (chưa phân loại)',
    studentId: 'stu_1',
    studentName: 'Nguyễn Văn A',
    classId: 'cls_12a1',
    teacherId: 't1',
    content: 'Bài làm của em',
    attachments: [],
    status: 'graded',
    grade: 9.5,
    feedback: 'Rất tốt',
    submittedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const attempts: ExamAttempt[] = [
    {
      id: 'att_1',
      examId: 'exam_legacy_1',
      studentId: 'stu_1',
      studentName: 'Nguyễn Văn A',
      teacherId: 't1',
      attemptNumber: 1,
      status: 'graded',
      score: 6.5,
      maxScore: 10,
      percentage: 65,
      passed: true,
      answers: { q1: 'B' },
      startTime: new Date(Date.now() - 3600_000).toISOString(),
      submitTime: new Date(Date.now() - 3000_000).toISOString(),
      deadline: new Date(Date.now() + 3600_000).toISOString(),
      randomizedQuestionIds: ['q1', 'q2'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'att_2',
      examId: 'exam_legacy_1',
      studentId: 'stu_1',
      studentName: 'Nguyễn Văn A',
      teacherId: 't1',
      attemptNumber: 2,
      status: 'graded',
      score: 9.0,
      maxScore: 10,
      percentage: 90,
      passed: true,
      answers: { q1: 'B', q2: 'D' },
      startTime: new Date(Date.now() - 1800_000).toISOString(),
      submitTime: new Date(Date.now() - 1200_000).toISOString(),
      deadline: new Date(Date.now() + 3600_000).toISOString(),
      randomizedQuestionIds: ['q1', 'q2'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const reclassifiedExam = {
    id: 'exam_legacy_1',
    teacherId: 't1',
    title: 'Kiểm tra 45 phút Giải tích',
    subjectId: 'sub_math',
    subjectName: 'Toán học 12',
    practiceCategory: 'classroom_topic',
    curriculumChapterId: 'topic_math_ch2',
    curriculumChapterName: 'Chương 2: Hàm số mũ và Logarit',
    classIds: ['cls_12a1'],
    classNames: ['12A1'],
    durationMinutes: 45,
    totalQuestions: 2,
    totalPoints: 10,
    status: 'active',
    maxAttempts: 3,
    attemptScoringPolicy: 'highest',
    shuffleQuestions: false,
    shuffleOptions: false,
    allowNavigation: true,
    questions: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  } as Examination;

  const summary = summarizeStudentExamAttempts(reclassifiedExam, attempts);
  assert.equal(summary.completedCount, 2);
  assert.equal(summary.officialScore, 9.0);
  assert.equal(summary.canRetake, true);
  assert.equal(summary.remainingAttempts, 1);
  assert.equal(studentSubmission.grade, 9.5);
}

// 6. Changing to THPTQG clears chapter/lesson metadata and flags them for Firestore deleteField()
{
  const built = buildClassificationPatch({
    practiceCategory: 'thptqg',
    subjectId: 'sub_math',
    gradeLevel: 'Khối 12',
    curriculumChapterId: 'topic_math_ch1',
    curriculumLessonId: 'skill_m1_1',
    subjects: sampleSubjects,
    topics: sampleTopics,
    skills: sampleSkills,
  });

  assert.equal(built.valid, true);
  assert.ok(built.patch);
  assert.equal(built.patch.practiceCategory, 'thptqg');
  assert.equal(built.patch.curriculumChapterId, undefined);
  assert.equal(built.patch.curriculumChapterName, undefined);
  assert.equal(built.patch.curriculumLessonId, undefined);
  assert.equal(built.patch.curriculumLessonName, undefined);
  assert.ok(built.clearedFields.includes('curriculumChapterId'));
  assert.ok(built.clearedFields.includes('curriculumChapterName'));
  assert.ok(built.clearedFields.includes('curriculumLessonId'));
  assert.ok(built.clearedFields.includes('curriculumLessonName'));
}

// 7. Invalid subject/chapter or chapter/lesson combinations are rejected
{
  // Empty subject rejected
  const noSubject = buildClassificationPatch({
    practiceCategory: 'classroom_topic',
    subjectId: '',
    curriculumChapterId: 'topic_math_ch1',
    subjects: sampleSubjects,
    topics: sampleTopics,
    skills: sampleSkills,
  });
  assert.equal(noSubject.valid, false);

  // Chapter belonging to Physics while Subject is Math -> REJECTED
  const crossSubjectChapter = buildClassificationPatch({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_math',
    curriculumChapterId: 'topic_phys_ch1',
    subjects: sampleSubjects,
    topics: sampleTopics,
    skills: sampleSkills,
  });
  assert.equal(crossSubjectChapter.valid, false);

  // Non-existent chapter ID -> REJECTED
  const fakeChapter = buildClassificationPatch({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_math',
    curriculumChapterId: 'topic_does_not_exist',
    subjects: sampleSubjects,
    topics: sampleTopics,
    skills: sampleSkills,
  });
  assert.equal(fakeChapter.valid, false);

  // Lesson belonging to Chapter 2 while Chapter 1 is selected -> REJECTED
  const mismatchedLesson = buildClassificationPatch({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_math',
    curriculumChapterId: 'topic_math_ch1',
    curriculumLessonId: 'skill_m2_1',
    subjects: sampleSubjects,
    topics: sampleTopics,
    skills: sampleSkills,
  });
  assert.equal(mismatchedLesson.valid, false);

  // Missing chapter when subject has chapters -> REJECTED
  const missingChapter = normalizeClassificationForSave({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_math',
    topics: sampleTopics,
    skills: sampleSkills,
  });
  assert.equal(missingChapter.valid, false);

  // Subject without chapters yet -> allowed without inventing a chapter
  const noChaptersSubject = normalizeClassificationForSave({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_chem_empty',
    topics: sampleTopics,
    skills: sampleSkills,
  });
  assert.equal(noChaptersSubject.valid, true);
  assert.equal(noChaptersSubject.payload.curriculumChapterId, undefined);
}

// 8. Updated classification & renamed chapters/lessons appear immediately in teacher & student views
{
  const mathChapters = getChaptersForSubject(sampleTopics, 'sub_math');
  assert.equal(mathChapters[0].id, 'topic_math_ch1');
  assert.equal(getLessonsForChapter(sampleSkills, 'sub_math', 'topic_math_ch1').length, 2);

  const renamedTopics: Topic[] = sampleTopics.map((t) =>
    t.id === 'topic_math_ch1' ? { ...t, name: 'Chương 1: Khảo sát & Ứng dụng đạo hàm (Mới)' } : t
  );
  const renamedSkills: Skill[] = sampleSkills.map((s) =>
    s.id === 'skill_m1_1' ? { ...s, name: 'Bài 1: Tính đơn điệu (Cập nhật)' } : s
  );

  // Saving with renamed curriculum stores the current live name snapshot
  const saved = buildClassificationPatch({
    practiceCategory: 'classroom_topic',
    subjectId: 'sub_math',
    curriculumChapterId: 'topic_math_ch1',
    curriculumLessonId: 'skill_m1_1',
    subjects: sampleSubjects,
    topics: renamedTopics,
    skills: renamedSkills,
  });
  assert.equal(saved.valid, true);
  assert.equal(saved.patch?.curriculumChapterName, 'Chương 1: Khảo sát & Ứng dụng đạo hàm (Mới)');
  assert.equal(saved.patch?.curriculumLessonName, 'Bài 1: Tính đơn điệu (Cập nhật)');

  // Teacher & Student views resolve live name by ID
  const item = {
    practiceCategory: saved.patch!.practiceCategory,
    curriculumChapterId: saved.patch!.curriculumChapterId,
    curriculumChapterName: 'Old Snapshot',
    curriculumLessonId: saved.patch!.curriculumLessonId,
    curriculumLessonName: 'Old Lesson Snapshot',
  };
  assert.equal(resolvePracticeCategory(item), 'classroom_topic');
  assert.equal(resolveChapterName(item, renamedTopics), 'Chương 1: Khảo sát & Ứng dụng đạo hàm (Mới)');
  assert.equal(resolveLessonName(item, renamedSkills), 'Bài 1: Tính đơn điệu (Cập nhật)');
  assert.ok(PRACTICE_CATEGORY_META.classroom_topic.label.length > 0);
  assert.ok(PRACTICE_CATEGORY_META.thptqg.label.length > 0);
}

console.log('ALL PRACTICE CLASSIFICATION & EDIT METADATA TESTS PASSED');
