import type { Assignment, Examination, PracticeCategory, Skill, Subject, Topic } from '../types';

export const PRACTICE_CATEGORY_META: Record<
  PracticeCategory,
  {
    id: PracticeCategory;
    label: string;
    shortLabel: string;
    description: string;
    badgeClassName: string;
  }
> = {
  classroom_topic: {
    id: 'classroom_topic',
    label: 'Ôn tập chuyên đề trên lớp',
    shortLabel: 'Chuyên đề trên lớp',
    description: 'Bài tập và kiểm tra bám sát từng chương/bài học trong chương trình trên lớp',
    badgeClassName: 'bg-teal-50 text-teal-800 border border-teal-200',
  },
  thptqg: {
    id: 'thptqg',
    label: 'Luyện đề THPTQG',
    shortLabel: 'Luyện đề THPTQG',
    description: 'Đề luyện tổng hợp, đề thi thử cấu trúc Kỳ thi Tốt nghiệp THPT Quốc gia',
    badgeClassName: 'bg-purple-50 text-purple-800 border border-purple-200',
  },
};

export interface ClassifiableItem {
  practiceCategory?: PracticeCategory;
  curriculumChapterId?: string;
  curriculumChapterName?: string;
  curriculumLessonId?: string;
  curriculumLessonName?: string;
  examTemplateType?: string;
  templateType?: string;
  isHomeworkQuiz?: boolean;
}

/**
 * Safely resolves the effective PracticeCategory for both new and legacy records
 * without mutating or falsely assigning chapters to legacy items.
 */
export function resolvePracticeCategory(item?: ClassifiableItem | null): PracticeCategory {
  if (!item) return 'classroom_topic';
  if (item.practiceCategory === 'classroom_topic' || item.practiceCategory === 'thptqg') {
    return item.practiceCategory;
  }
  if (item.curriculumChapterId) {
    return 'classroom_topic';
  }
  if (item.examTemplateType === 'standard_10pt' || item.templateType === 'standard_10pt') {
    return 'thptqg';
  }
  return 'classroom_topic';
}

/**
 * Returns existing curriculum chapters (Topic records) belonging to a subject, sorted by order.
 */
export function getChaptersForSubject(topics: Topic[], subjectId?: string): Topic[] {
  if (!Array.isArray(topics) || topics.length === 0) return [];
  const filtered = subjectId ? topics.filter((t) => t.subjectId === subjectId) : topics;
  return [...filtered].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}

/**
 * Returns optional lesson/topic items (Skill records) associated with a specific curriculum chapter.
 */
export function getLessonsForChapter(
  skills: Skill[],
  subjectId?: string,
  chapterId?: string
): Skill[] {
  if (!Array.isArray(skills) || skills.length === 0 || !chapterId) return [];
  return skills.filter(
    (s) => s.topicId === chapterId && (!subjectId || s.subjectId === subjectId)
  );
}

/**
 * Resolves the live chapter display name by curriculumChapterId first (stable across renames),
 * falling back to stored curriculumChapterName only if the Topic record is not loaded.
 */
export function resolveChapterName(
  item: Pick<Assignment | Examination, 'curriculumChapterId' | 'curriculumChapterName'>,
  topics: Topic[]
): string | undefined {
  if (item.curriculumChapterId) {
    const live = topics.find((t) => t.id === item.curriculumChapterId);
    if (live?.name) return live.name;
  }
  return item.curriculumChapterName || undefined;
}

/**
 * Resolves the live lesson/skill display name by curriculumLessonId first (stable across renames),
 * falling back to stored curriculumLessonName only if the Skill record is not loaded.
 */
export function resolveLessonName(
  item: Pick<Assignment | Examination, 'curriculumLessonId' | 'curriculumLessonName'>,
  skills: Skill[]
): string | undefined {
  if (item.curriculumLessonId) {
    const live = skills.find((s) => s.id === item.curriculumLessonId);
    if (live?.name) return live.name;
  }
  return item.curriculumLessonName || undefined;
}

export const CLASSIFICATION_CLEARABLE_FIELDS = [
  'gradeLevel',
  'curriculumChapterId',
  'curriculumChapterName',
  'curriculumLessonId',
  'curriculumLessonName',
] as const;

export type ClassificationClearableField = (typeof CLASSIFICATION_CLEARABLE_FIELDS)[number];

export interface ClassificationPatch {
  practiceCategory: PracticeCategory;
  subjectId: string;
  subjectName?: string;
  gradeLevel?: string;
  curriculumChapterId?: string;
  curriculumChapterName?: string;
  curriculumLessonId?: string;
  curriculumLessonName?: string;
}

/**
 * Validates and normalizes practice-category curriculum fields before saving.
 * - Requires a valid subjectId.
 * - For 'classroom_topic': validates that chapter belongs to subjectId and optional lesson belongs to chapterId;
 *   requires chapter when subject has chapters; stores current live chapter/lesson names.
 * - For 'thptqg': does NOT require a chapter and clears chapter/lesson IDs cleanly.
 */
export function normalizeClassificationForSave(params: {
  practiceCategory: PracticeCategory;
  subjectId: string;
  gradeLevel?: string;
  curriculumChapterId?: string;
  curriculumLessonId?: string;
  topics: Topic[];
  skills: Skill[];
}): {
  valid: boolean;
  error?: string;
  payload: {
    practiceCategory: PracticeCategory;
    gradeLevel?: string;
    curriculumChapterId?: string;
    curriculumChapterName?: string;
    curriculumLessonId?: string;
    curriculumLessonName?: string;
  };
  clearedFields: ClassificationClearableField[];
} {
  const {
    practiceCategory,
    subjectId,
    gradeLevel,
    curriculumChapterId,
    curriculumLessonId,
    topics,
    skills,
  } = params;

  const trimmedSubjectId = (subjectId || '').trim();
  const trimmedGrade = gradeLevel?.trim() || undefined;
  const trimmedChapterId = curriculumChapterId?.trim() || undefined;
  const trimmedLessonId = curriculumLessonId?.trim() || undefined;

  if (!trimmedSubjectId) {
    return {
      valid: false,
      error: 'Vui lòng chọn Môn học trước khi lưu phân loại.',
      payload: {
        practiceCategory,
        gradeLevel: trimmedGrade,
      },
      clearedFields: [],
    };
  }

  if (practiceCategory === 'thptqg') {
    const clearedFields: ClassificationClearableField[] = [
      'curriculumChapterId',
      'curriculumChapterName',
      'curriculumLessonId',
      'curriculumLessonName',
    ];
    if (!trimmedGrade) clearedFields.push('gradeLevel');
    return {
      valid: true,
      payload: {
        practiceCategory: 'thptqg',
        gradeLevel: trimmedGrade,
        curriculumChapterId: undefined,
        curriculumChapterName: undefined,
        curriculumLessonId: undefined,
        curriculumLessonName: undefined,
      },
      clearedFields,
    };
  }

  const subjectChapters = getChaptersForSubject(topics, trimmedSubjectId);

  if (subjectChapters.length > 0 && !trimmedChapterId) {
    return {
      valid: false,
      error: 'Vui lòng chọn Chương học tương ứng cho bài Ôn tập chuyên đề trên lớp.',
      payload: {
        practiceCategory: 'classroom_topic',
        gradeLevel: trimmedGrade,
      },
      clearedFields: [],
    };
  }

  let matchedChapter: Topic | undefined;
  if (trimmedChapterId) {
    matchedChapter = topics.find((t) => t.id === trimmedChapterId);
    if (!matchedChapter || matchedChapter.subjectId !== trimmedSubjectId) {
      return {
        valid: false,
        error: 'Chương học đã chọn không thuộc môn học này. Vui lòng chọn lại chương hợp lệ.',
        payload: {
          practiceCategory: 'classroom_topic',
          gradeLevel: trimmedGrade,
        },
        clearedFields: [],
      };
    }
  }

  let matchedLesson: Skill | undefined;
  if (trimmedLessonId) {
    if (!matchedChapter) {
      return {
        valid: false,
        error: 'Vui lòng chọn Chương học trước khi chọn Bài học / Kỹ năng.',
        payload: {
          practiceCategory: 'classroom_topic',
          gradeLevel: trimmedGrade,
        },
        clearedFields: [],
      };
    }
    matchedLesson = skills.find(
      (s) =>
        s.id === trimmedLessonId &&
        s.topicId === matchedChapter!.id &&
        (!s.subjectId || s.subjectId === trimmedSubjectId)
    );
    if (!matchedLesson) {
      return {
        valid: false,
        error: 'Bài học / Kỹ năng đã chọn không thuộc chương học hiện tại.',
        payload: {
          practiceCategory: 'classroom_topic',
          gradeLevel: trimmedGrade,
        },
        clearedFields: [],
      };
    }
  }

  const clearedFields: ClassificationClearableField[] = [];
  if (!trimmedGrade) clearedFields.push('gradeLevel');
  if (!matchedChapter) {
    clearedFields.push('curriculumChapterId', 'curriculumChapterName');
  }
  if (!matchedLesson) {
    clearedFields.push('curriculumLessonId', 'curriculumLessonName');
  }

  return {
    valid: true,
    payload: {
      practiceCategory: 'classroom_topic',
      gradeLevel: trimmedGrade,
      curriculumChapterId: matchedChapter?.id,
      curriculumChapterName: matchedChapter?.name,
      curriculumLessonId: matchedLesson?.id,
      curriculumLessonName: matchedLesson?.name,
    },
    clearedFields,
  };
}

/**
 * Builds a strict metadata-only partial update patch for editing classification on an existing
 * Assignment or Examination without touching questions, answer keys, deadlines, files, or attempts.
 */
export function buildClassificationPatch(params: {
  practiceCategory: PracticeCategory;
  subjectId: string;
  gradeLevel?: string;
  curriculumChapterId?: string;
  curriculumLessonId?: string;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
}): {
  valid: boolean;
  error?: string;
  patch?: ClassificationPatch;
  clearedFields: ClassificationClearableField[];
} {
  const normalized = normalizeClassificationForSave({
    practiceCategory: params.practiceCategory,
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    curriculumChapterId: params.curriculumChapterId,
    curriculumLessonId: params.curriculumLessonId,
    topics: params.topics,
    skills: params.skills,
  });

  if (!normalized.valid) {
    return {
      valid: false,
      error: normalized.error,
      clearedFields: [],
    };
  }

  const matchedSubject = params.subjects.find((s) => s.id === params.subjectId.trim());
  const patch: ClassificationPatch = {
    practiceCategory: normalized.payload.practiceCategory,
    subjectId: params.subjectId.trim(),
    ...(matchedSubject?.name ? { subjectName: matchedSubject.name } : {}),
    gradeLevel: normalized.payload.gradeLevel,
    curriculumChapterId: normalized.payload.curriculumChapterId,
    curriculumChapterName: normalized.payload.curriculumChapterName,
    curriculumLessonId: normalized.payload.curriculumLessonId,
    curriculumLessonName: normalized.payload.curriculumLessonName,
  };

  return {
    valid: true,
    patch,
    clearedFields: normalized.clearedFields,
  };
}

/**
 * Immutably applies a classification metadata patch to an existing Assignment or Examination
 * record in local state, preserving every unrelated field (questions, answer keys, files, attempts, etc.).
 */
export function applyClassificationPatchToRecord<
  T extends Partial<ClassificationPatch> & { updatedAt?: string }
>(record: T, patch: ClassificationPatch, updatedAt?: string): T {
  return {
    ...record,
    practiceCategory: patch.practiceCategory,
    subjectId: patch.subjectId,
    ...(patch.subjectName ? { subjectName: patch.subjectName } : {}),
    gradeLevel: patch.gradeLevel,
    curriculumChapterId: patch.curriculumChapterId,
    curriculumChapterName: patch.curriculumChapterName,
    curriculumLessonId: patch.curriculumLessonId,
    curriculumLessonName: patch.curriculumLessonName,
    ...(updatedAt ? { updatedAt } : {}),
  };
}
