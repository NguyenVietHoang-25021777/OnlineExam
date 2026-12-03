import type { Assignment, Examination, PracticeCategory, Skill, Subject, Topic } from '../types';

export interface PracticeCategoryMeta {
  id: PracticeCategory;
  label: string;
  shortLabel: string;
  description: string;
  badgeClassName: string;
  labelVi: string;
  shortLabelVi: string;
  labelEn: string;
  descriptionVi: string;
}

export const PRACTICE_CATEGORY_META: Record<PracticeCategory, PracticeCategoryMeta> = {
  classroom_topic: {
    id: 'classroom_topic',
    label: 'Ôn tập chuyên đề trên lớp',
    shortLabel: 'Chuyên đề trên lớp',
    description: 'Bài tập và kiểm tra bám sát từng chương/bài học trong chương trình trên lớp',
    badgeClassName: 'bg-teal-50 text-teal-800 border border-teal-200',
    labelVi: 'Ôn tập theo chương trình học',
    shortLabelVi: 'Theo chương trình học',
    labelEn: 'Classroom Topic Practice',
    descriptionVi:
      'Bài tập và bài kiểm tra bám sát từng chương, bài học đang giảng dạy trên lớp.',
  },
  thptqg: {
    id: 'thptqg',
    label: 'Luyện đề THPTQG',
    shortLabel: 'Luyện đề THPTQG',
    description: 'Đề luyện tổng hợp, đề thi thử cấu trúc Kỳ thi Tốt nghiệp THPT Quốc gia',
    badgeClassName: 'bg-purple-50 text-purple-800 border border-purple-200',
    labelVi: 'Ôn thi tốt nghiệp THPTQG',
    shortLabelVi: 'Ôn thi THPTQG',
    labelEn: 'THPTQG Exam Practice',
    descriptionVi:
      'Đề luyện tập tổng hợp, đề thi thử cấu trúc Tốt nghiệp THPTQG (không giới hạn trong một chương).',
  },
};

export const GRADE_LEVEL_OPTIONS = [
  { value: '', label: 'Tất cả khối lớp' },
  { value: '10', label: 'Lớp 10' },
  { value: '11', label: 'Lớp 11' },
  { value: '12', label: 'Lớp 12' },
] as const;

export interface ClassifiableItem {
  id?: string;
  title?: string;
  description?: string;
  subjectId?: string;
  subjectName?: string;
  practiceCategory?: PracticeCategory;
  gradeLevel?: string;
  curriculumChapterId?: string;
  curriculumChapterName?: string;
  curriculumLessonId?: string;
  curriculumLessonName?: string;
  examTemplateType?: string;
  templateType?: string;
  isHomeworkQuiz?: boolean;
}

export type PracticeClassifiableRecord = ClassifiableItem;

export interface ResolvedPracticeClassification {
  category: PracticeCategory;
  categoryMeta: PracticeCategoryMeta;
  isLegacyFallback: boolean;
  gradeLevel?: string;
  chapterId?: string;
  chapterName?: string;
  chapterOrder: number;
  lessonId?: string;
  lessonName?: string;
}

export interface PracticeClassificationPayload {
  practiceCategory: PracticeCategory;
  gradeLevel?: string;
  curriculumChapterId: string;
  curriculumChapterName: string;
  curriculumLessonId: string;
  curriculumLessonName: string;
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

const THPTQG_LEGACY_PATTERN =
  /\b(thpt\s*qg|thptqg|tốt\s*nghiệp\s*thpt|thi\s*thử\s*thpt|đề\s*minh\s*họa\s*thpt|luyện\s*thi\s*thpt)\b/i;

function cleanOptionalId(value?: string | null): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function normalizeGradeLevel(grade?: string | null): string {
  if (!grade) return '';
  const match = String(grade).match(/\b(10|11|12)\b/);
  return match ? match[1] : String(grade).trim();
}

export function formatGradeLevelLabel(grade?: string | null): string {
  const normalized = normalizeGradeLevel(grade);
  if (!normalized) return '';
  if (/^\d+$/.test(normalized)) return `Lớp ${normalized}`;
  return normalized;
}

function resolvePracticeCategoryDetailed(
  item?: ClassifiableItem | null
): { category: PracticeCategory; isLegacyFallback: boolean } {
  if (!item) return { category: 'classroom_topic', isLegacyFallback: true };
  if (item.practiceCategory === 'classroom_topic' || item.practiceCategory === 'thptqg') {
    return { category: item.practiceCategory, isLegacyFallback: false };
  }
  if (cleanOptionalId(item.curriculumChapterId)) {
    return { category: 'classroom_topic', isLegacyFallback: true };
  }
  const isStandard10Pt =
    item.examTemplateType === 'standard_10pt' || item.templateType === 'standard_10pt';
  const textToInspect = `${item.title || ''} ${item.description || ''}`;
  if (isStandard10Pt || THPTQG_LEGACY_PATTERN.test(textToInspect)) {
    return { category: 'thptqg', isLegacyFallback: true };
  }
  return { category: 'classroom_topic', isLegacyFallback: true };
}

/**
 * Safely resolves the effective PracticeCategory for both new and legacy records
 * without mutating or falsely assigning chapters to legacy items.
 */
export function resolvePracticeCategory(item?: ClassifiableItem | null): PracticeCategory {
  return resolvePracticeCategoryDetailed(item).category;
}

/**
 * Resolves full classification metadata, always preferring live curriculum names from `topics` and `skills`
 * via stable IDs so renaming a chapter or lesson in Subject Management automatically reflects everywhere.
 */
export function resolvePracticeClassification(
  record: PracticeClassifiableRecord,
  topics: Topic[] = [],
  skills: Skill[] = []
): ResolvedPracticeClassification {
  const { category, isLegacyFallback } = resolvePracticeCategoryDetailed(record);
  const gradeLevel = normalizeGradeLevel(record.gradeLevel) || undefined;

  if (category === 'thptqg') {
    return {
      category,
      categoryMeta: PRACTICE_CATEGORY_META.thptqg,
      isLegacyFallback,
      gradeLevel,
      chapterId: undefined,
      chapterName: undefined,
      chapterOrder: Number.MAX_SAFE_INTEGER,
      lessonId: undefined,
      lessonName: undefined,
    };
  }

  const chapterId = cleanOptionalId(record.curriculumChapterId);
  const liveTopic = chapterId ? topics.find((t) => t.id === chapterId) : undefined;
  const chapterName =
    liveTopic?.name || (chapterId ? cleanOptionalId(record.curriculumChapterName) : undefined);
  const chapterOrder =
    typeof liveTopic?.order === 'number' ? liveTopic.order : Number.MAX_SAFE_INTEGER;

  const lessonId = chapterId ? cleanOptionalId(record.curriculumLessonId) : undefined;
  const liveSkill = lessonId ? skills.find((s) => s.id === lessonId) : undefined;
  const lessonName =
    liveSkill?.name || (lessonId ? cleanOptionalId(record.curriculumLessonName) : undefined);

  return {
    category,
    categoryMeta: PRACTICE_CATEGORY_META.classroom_topic,
    isLegacyFallback,
    gradeLevel,
    chapterId,
    chapterName,
    chapterOrder,
    lessonId,
    lessonName,
  };
}

/**
 * Returns existing curriculum chapters (Topic records) belonging to a subject, sorted by order.
 * Optionally narrows by grade when chapters explicitly encode grade levels.
 */
export function getChaptersForSubject(
  topics: Topic[],
  subjectId?: string,
  gradeLevel?: string,
  subjects: Subject[] = []
): Topic[] {
  if (!Array.isArray(topics) || topics.length === 0) return [];
  const filtered = subjectId ? topics.filter((t) => t.subjectId === subjectId) : topics;
  const subjectTopics = [...filtered].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name, 'vi')
  );

  const normalizedGrade = normalizeGradeLevel(gradeLevel);
  if (!subjectId || !normalizedGrade || subjectTopics.length === 0) {
    return subjectTopics;
  }

  const subject = subjects.find((s) => s.id === subjectId);
  const subjectGradeMatch = subject
    ? `${subject.name || ''} ${subject.code || ''}`.match(/(?:lớp\s*|khối\s*|[a-zA-Z])?(10|11|12)\b/i)
    : null;
  if (subjectGradeMatch && subjectGradeMatch[1] === normalizedGrade) {
    return subjectTopics;
  }

  const gradeRegex = /(?:lớp|khối)\s*(10|11|12)\b/i;
  const hasAnyGradeTaggedTopic = subjectTopics.some((t) =>
    gradeRegex.test(`${t.name} ${t.description || ''}`)
  );
  if (!hasAnyGradeTaggedTopic) {
    return subjectTopics;
  }

  return subjectTopics.filter((t) => {
    const m = `${t.name} ${t.description || ''}`.match(gradeRegex);
    return !m || m[1] === normalizedGrade;
  });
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
  return skills
    .filter((s) => s.topicId === chapterId && (!subjectId || s.subjectId === subjectId))
    .sort((a, b) => (a.code || '').localeCompare(b.code || '', 'vi') || a.name.localeCompare(b.name, 'vi'));
}

/**
 * Resolves the live chapter display name by curriculumChapterId first (stable across renames),
 * falling back to stored curriculumChapterName only if the Topic record is not loaded.
 */
export function resolveChapterName(
  item: Pick<Assignment | Examination, 'curriculumChapterId' | 'curriculumChapterName'>,
  topics: Topic[]
): string | undefined {
  const chapterId = cleanOptionalId(item.curriculumChapterId);
  if (chapterId) {
    const live = topics.find((t) => t.id === chapterId);
    if (live?.name) return live.name;
  }
  return cleanOptionalId(item.curriculumChapterName);
}

/**
 * Resolves the live lesson/skill display name by curriculumLessonId first (stable across renames),
 * falling back to stored curriculumLessonName only if the Skill record is not loaded.
 */
export function resolveLessonName(
  item: Pick<Assignment | Examination, 'curriculumLessonId' | 'curriculumLessonName'>,
  skills: Skill[]
): string | undefined {
  const lessonId = cleanOptionalId(item.curriculumLessonId);
  if (lessonId) {
    const live = skills.find((s) => s.id === lessonId);
    if (live?.name) return live.name;
  }
  return cleanOptionalId(item.curriculumLessonName);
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
 * Compatibility helper used by ExtractionReview and ExamGeneratorModal.
 */
export function buildAndValidatePracticeClassification(params: {
  practiceCategory: PracticeCategory;
  subjectId: string;
  gradeLevel?: string;
  curriculumChapterId?: string;
  curriculumLessonId?: string;
  topics: Topic[];
  skills: Skill[];
  subjects?: Subject[];
  requireChapterIfAvailable?: boolean;
}): {
  valid: boolean;
  error?: string;
  payload: PracticeClassificationPayload;
} {
  const {
    practiceCategory,
    subjectId,
    gradeLevel,
    curriculumChapterId,
    curriculumLessonId,
    topics,
    skills,
    subjects = [],
    requireChapterIfAvailable = true,
  } = params;

  const normalizedGrade = normalizeGradeLevel(gradeLevel) || undefined;

  if (!subjectId) {
    return {
      valid: false,
      error: 'Vui lòng chọn môn học.',
      payload: {
        practiceCategory,
        gradeLevel: normalizedGrade,
        curriculumChapterId: '',
        curriculumChapterName: '',
        curriculumLessonId: '',
        curriculumLessonName: '',
      },
    };
  }

  if (practiceCategory === 'thptqg') {
    return {
      valid: true,
      payload: {
        practiceCategory: 'thptqg',
        gradeLevel: normalizedGrade,
        curriculumChapterId: '',
        curriculumChapterName: '',
        curriculumLessonId: '',
        curriculumLessonName: '',
      },
    };
  }

  const subjectChapters = getChaptersForSubject(topics, subjectId, normalizedGrade, subjects);
  const cleanChapterId = cleanOptionalId(curriculumChapterId);
  const selectedChapter = cleanChapterId
    ? topics.find((t) => t.id === cleanChapterId && t.subjectId === subjectId)
    : undefined;

  if (requireChapterIfAvailable && subjectChapters.length > 0 && !selectedChapter) {
    return {
      valid: false,
      error:
        'Vui lòng chọn Chương / Chủ đề thuộc chương trình học cho phân loại "Ôn tập theo chương trình học".',
      payload: {
        practiceCategory: 'classroom_topic',
        gradeLevel: normalizedGrade,
        curriculumChapterId: '',
        curriculumChapterName: '',
        curriculumLessonId: '',
        curriculumLessonName: '',
      },
    };
  }

  const cleanLessonId = selectedChapter ? cleanOptionalId(curriculumLessonId) : undefined;
  const selectedLesson = cleanLessonId
    ? skills.find(
        (s) =>
          s.id === cleanLessonId &&
          s.subjectId === subjectId &&
          s.topicId === selectedChapter?.id
      )
    : undefined;

  return {
    valid: true,
    payload: {
      practiceCategory: 'classroom_topic',
      gradeLevel: normalizedGrade,
      curriculumChapterId: selectedChapter?.id || '',
      curriculumChapterName: selectedChapter?.name || '',
      curriculumLessonId: selectedLesson?.id || '',
      curriculumLessonName: selectedLesson?.name || '',
    },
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

export interface PracticeFilterCriteria {
  practiceCategory?: 'all' | PracticeCategory;
  subjectId?: string;
  chapterId?: string;
  classId?: string;
  searchQuery?: string;
}

export function matchesPracticeFilters(
  record: PracticeClassifiableRecord & { classIds?: string[]; classId?: string },
  filters: PracticeFilterCriteria,
  topics: Topic[] = [],
  skills: Skill[] = [],
  subjects: Subject[] = []
): boolean {
  const resolved = resolvePracticeClassification(record, topics, skills);

  if (
    filters.practiceCategory &&
    filters.practiceCategory !== 'all' &&
    resolved.category !== filters.practiceCategory
  ) {
    return false;
  }

  if (filters.subjectId && filters.subjectId !== 'all' && record.subjectId !== filters.subjectId) {
    return false;
  }

  if (filters.chapterId && filters.chapterId !== 'all') {
    if (filters.chapterId === 'unassigned') {
      if (resolved.category !== 'classroom_topic' || resolved.chapterId) return false;
    } else if (resolved.chapterId !== filters.chapterId) {
      return false;
    }
  }

  if (filters.classId && filters.classId !== 'all') {
    const classIds =
      Array.isArray(record.classIds) && record.classIds.length > 0
        ? record.classIds
        : record.classId
        ? [record.classId]
        : [];
    if (record.classId !== filters.classId && !classIds.includes(filters.classId)) return false;
  }

  if (filters.searchQuery && filters.searchQuery.trim()) {
    const q = filters.searchQuery.toLowerCase().trim();
    const subjectName =
      record.subjectName || subjects.find((s) => s.id === record.subjectId)?.name || '';
    const haystack = [
      record.title || '',
      record.description || '',
      subjectName,
      resolved.chapterName || '',
      resolved.lessonName || '',
      resolved.categoryMeta.labelVi,
      resolved.categoryMeta.label,
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  return true;
}

export interface ClassroomTopicChapterGroup<T> {
  groupKey: string;
  subjectId: string;
  subjectName: string;
  chapterId: string | null;
  chapterName: string;
  chapterOrder: number;
  isUnassignedLegacyGroup: boolean;
  items: T[];
}

export function groupClassroomTopicItems<
  T extends {
    subjectId?: string;
    subjectName?: string;
    classification: ResolvedPracticeClassification;
  }
>(items: T[], subjects: Subject[] = []): ClassroomTopicChapterGroup<T>[] {
  const map = new Map<string, ClassroomTopicChapterGroup<T>>();

  for (const item of items) {
    if (item.classification.category !== 'classroom_topic') continue;
    const subId = item.subjectId || 'unknown_subject';
    const subName =
      subjects.find((s) => s.id === subId)?.name || item.subjectName || 'Môn học';
    const chapId = item.classification.chapterId || null;
    const chapName = chapId
      ? item.classification.chapterName || 'Chương đã cập nhật'
      : 'Chưa phân loại chương';
    const groupKey = `${subId}::${chapId || '__unassigned__'}`;

    const existing = map.get(groupKey);
    if (existing) {
      existing.items.push(item);
    } else {
      map.set(groupKey, {
        groupKey,
        subjectId: subId,
        subjectName: subName,
        chapterId: chapId,
        chapterName: chapName,
        chapterOrder: chapId ? item.classification.chapterOrder : Number.MAX_SAFE_INTEGER,
        isUnassignedLegacyGroup: !chapId,
        items: [item],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const subCmp = a.subjectName.localeCompare(b.subjectName, 'vi');
    if (subCmp !== 0) return subCmp;
    if (a.isUnassignedLegacyGroup !== b.isUnassignedLegacyGroup) {
      return a.isUnassignedLegacyGroup ? 1 : -1;
    }
    if (a.chapterOrder !== b.chapterOrder) return a.chapterOrder - b.chapterOrder;
    return a.chapterName.localeCompare(b.chapterName, 'vi');
  });
}

export function inferGradeLevelFromClasses(
  classIds: string[],
  classes: Array<{ id: string; grade?: string }>
): string {
  const grades = Array.from(
    new Set(
      classes
        .filter((c) => classIds.includes(c.id))
        .map((c) => normalizeGradeLevel(c.grade))
        .filter(Boolean)
    )
  );
  return grades.length === 1 ? grades[0] : '';
}

export type ClassifiableAssignmentOrExam = Assignment | Examination;
