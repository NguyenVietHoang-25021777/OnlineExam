import {
  Assignment,
  Examination,
  PracticeCategory,
  Skill,
  Subject,
  Topic,
} from '../types';

export interface PracticeCategoryMeta {
  id: PracticeCategory;
  labelVi: string;
  shortLabelVi: string;
  labelEn: string;
  descriptionVi: string;
}

export const PRACTICE_CATEGORY_META: Record<PracticeCategory, PracticeCategoryMeta> = {
  classroom_topic: {
    id: 'classroom_topic',
    labelVi: 'Ôn tập theo chương trình học',
    shortLabelVi: 'Theo chương trình học',
    labelEn: 'Classroom Topic Practice',
    descriptionVi:
      'Bài tập và bài kiểm tra bám sát từng chương, bài học đang giảng dạy trên lớp.',
  },
  thptqg: {
    id: 'thptqg',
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

export interface PracticeClassifiableRecord {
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
}

export interface ResolvedPracticeClassification {
  category: PracticeCategory;
  categoryMeta: PracticeCategoryMeta;
  /** True when the record predates structured classification and used a safe non-destructive fallback */
  isLegacyFallback: boolean;
  gradeLevel?: string;
  chapterId?: string;
  /** Live name resolved from Topic by chapterId (falls back to cached snapshot only if topic deleted) */
  chapterName?: string;
  /** Live sort order from Topic (Infinity if unassigned) */
  chapterOrder: number;
  lessonId?: string;
  /** Live name resolved from Skill by lessonId (falls back to cached snapshot only if skill deleted) */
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

/**
 * Resolves the practice category for both new and legacy records without mutating stored data.
 * Never fabricates or guesses a chapter ID for legacy records.
 */
export function resolvePracticeCategory(
  record: PracticeClassifiableRecord
): { category: PracticeCategory; isLegacyFallback: boolean } {
  if (record.practiceCategory === 'classroom_topic' || record.practiceCategory === 'thptqg') {
    return {
      category: record.practiceCategory,
      isLegacyFallback: false,
    };
  }

  // Legacy record without explicit practiceCategory:
  // 1. If it already carries a chapter reference, treat as classroom_topic.
  const existingChapterId = cleanOptionalId(record.curriculumChapterId);
  if (existingChapterId) {
    return {
      category: 'classroom_topic',
      isLegacyFallback: true,
    };
  }

  // 2. If it uses the standard 10-pt THPTQG graduation template or explicitly names THPTQG in title/description
  const isStandard10Pt =
    record.examTemplateType === 'standard_10pt' || record.templateType === 'standard_10pt';
  const textToInspect = `${record.title || ''} ${record.description || ''}`;
  if (isStandard10Pt || THPTQG_LEGACY_PATTERN.test(textToInspect)) {
    return {
      category: 'thptqg',
      isLegacyFallback: true,
    };
  }

  // 3. Safe default for all other legacy assignments/exams: classroom_topic (with unassigned chapter)
  return {
    category: 'classroom_topic',
    isLegacyFallback: true,
  };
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
  const { category, isLegacyFallback } = resolvePracticeCategory(record);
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
 * Retrieves chapters (Topics) from the existing curriculum belonging to the chosen subject
 * (and narrows by grade when chapters explicitly encode grade levels without hiding un-tagged chapters).
 */
export function getChaptersForSubject(
  topics: Topic[],
  subjectId: string,
  gradeLevel?: string,
  subjects: Subject[] = []
): Topic[] {
  if (!subjectId) return [];
  const subjectTopics = topics
    .filter((t) => t.subjectId === subjectId)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name, 'vi'));

  const normalizedGrade = normalizeGradeLevel(gradeLevel);
  if (!normalizedGrade || subjectTopics.length === 0) {
    return subjectTopics;
  }

  // If the subject itself already specifies a grade (e.g. "Vật lý 12" / "LY12"), all its chapters belong to that grade
  const subject = subjects.find((s) => s.id === subjectId);
  const subjectGradeMatch = subject
    ? `${subject.name || ''} ${subject.code || ''}`.match(/(?:lớp\s*|khối\s*|[a-zA-Z])?(10|11|12)\b/i)
    : null;
  if (subjectGradeMatch && subjectGradeMatch[1] === normalizedGrade) {
    return subjectTopics;
  }

  // Otherwise, if some chapters explicitly tag a grade (e.g. "Lớp 11 - Chương 1"), filter to matching grade + un-tagged chapters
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
 * Retrieves lessons/subtopics (Skills) belonging to the selected subject and chapter.
 */
export function getLessonsForChapter(
  skills: Skill[],
  subjectId: string,
  chapterId?: string
): Skill[] {
  if (!subjectId || !chapterId) return [];
  return skills
    .filter((s) => s.subjectId === subjectId && s.topicId === chapterId)
    .sort((a, b) => (a.code || '').localeCompare(b.code || '', 'vi') || a.name.localeCompare(b.name, 'vi'));
}

/**
 * Validates and builds the clean, normalized classification payload to save on an Assignment or Examination.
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

  // THPTQG Exam Practice never requires or stores a single chapter link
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

  // Classroom Topic Practice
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

export interface PracticeFilterCriteria {
  practiceCategory?: 'all' | PracticeCategory;
  subjectId?: string;
  chapterId?: string;
  classId?: string;
  searchQuery?: string;
}

/**
 * Shared filter predicate for Teacher and Student lists.
 */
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
    const classIds = record.classIds || (record.classId ? [record.classId] : []);
    if (!classIds.includes(filters.classId)) return false;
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

/**
 * Groups Classroom Topic Practice items by Subject and Curriculum Chapter
 * (ordered by Subject name, then Topic.order ascending; unassigned legacy items appear cleanly at the end).
 */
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
