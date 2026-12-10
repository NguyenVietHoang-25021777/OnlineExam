import {
  KNTT_CURRICULUM_LESSONS,
  KNTT_TEXTBOOKS,
  type KNTTChapterOrTopicMeta,
  type KNTTCurriculumLesson,
} from '../components/physicsLab/knttCurriculumData';
import type { PhysicsGrade } from '../components/physicsLab/physicsCatalog';
import type { Skill, Subject, Topic } from '../types';

export type PhysicsCurriculumSyncMode = 'per_grade' | 'single_subject';

export interface PhysicsCurriculumSyncOptions {
  grades?: readonly PhysicsGrade[];
  includeSpecialized?: boolean;
  includeLessons?: boolean;
  mode?: PhysicsCurriculumSyncMode;
  targetSubjectId?: string;
}

export interface PhysicsGradeSubjectTemplate {
  grade: PhysicsGrade;
  name: string;
  code: string;
  color: string;
  description: string;
}

export const PHYSICS_GRADE_SUBJECT_TEMPLATES: Record<PhysicsGrade, PhysicsGradeSubjectTemplate> = {
  10: {
    grade: 10,
    name: 'Vật lý 10',
    code: 'VL10',
    color: '#0284c7',
    description:
      'Chương trình Vật lí 10 (SGK & Chuyên đề học tập Kết nối tri thức - GDPT 2018), đồng bộ trực tiếp với Phòng thí nghiệm Vật lý.',
  },
  11: {
    grade: 11,
    name: 'Vật lý 11',
    code: 'VL11',
    color: '#4f46e5',
    description:
      'Chương trình Vật lí 11 (SGK & Chuyên đề học tập Kết nối tri thức - GDPT 2018), đồng bộ trực tiếp với Phòng thí nghiệm Vật lý.',
  },
  12: {
    grade: 12,
    name: 'Vật lý 12',
    code: 'VL12',
    color: '#7c3aed',
    description:
      'Chương trình Vật lí 12 (SGK & Chuyên đề học tập Kết nối tri thức - GDPT 2018), đồng bộ trực tiếp với Phòng thí nghiệm Vật lý.',
  },
};

export interface PhysicsSyncChapterBlueprint {
  chapterId: string;
  grade: PhysicsGrade;
  textbookType: 'MAIN' | 'SPECIALIZED';
  code: string;
  titleVi: string;
  displayName: string;
  order: number;
  description: string;
  lessons: KNTTCurriculumLesson[];
}

export interface PhysicsCurriculumSyncPlan {
  mode: PhysicsCurriculumSyncMode;
  grades: PhysicsGrade[];
  includeSpecialized: boolean;
  includeLessons: boolean;
  subjectsToCreate: Subject[];
  reusedSubjectIds: string[];
  topicsToCreate: Topic[];
  topicsToUpdate: Topic[];
  reusedTopicIds: string[];
  skillsToCreate: Skill[];
  skillsToUpdate: Skill[];
  reusedSkillIds: string[];
  totalChaptersInScope: number;
  totalLessonsInScope: number;
  totalWrites: number;
  primarySubjectId: string;
}

export interface PhysicsCurriculumSyncResult {
  createdSubjects: number;
  reusedSubjects: number;
  createdTopics: number;
  updatedTopics: number;
  reusedTopics: number;
  createdSkills: number;
  updatedSkills: number;
  reusedSkills: number;
  totalWrites: number;
  primarySubjectId: string;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
}

const VALID_GRADES: readonly PhysicsGrade[] = [10, 11, 12];

const ROMAN_CHAPTER_TO_ARABIC: Record<string, string> = {
  i: '1',
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
  ix: '9',
  x: '10',
};

function sanitizeTeacherIdForDocId(teacherId: string): string {
  const cleaned = (teacherId || 'teacher').replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 36) || 'teacher';
}

function truncateText(text: string, maxLength: number): string {
  const trimmed = (text || '').trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

/**
 * Normalizes Vietnamese curriculum titles so minor spelling/punctuation differences
 * (e.g. "Vật lí" vs "Vật lý", "Khí lí tưởng" vs "Khí lý tưởng") match cleanly without duplicates.
 */
export function normalizeCurriculumText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\bvat\s*li\b/g, 'vat ly')
    .replace(/\bkhi\s*li\b/g, 'khi ly')
    .replace(/\bli\b/g, 'ly')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Normalizes a chapter heading so "Chương I: Mở đầu" and "Chương 1: Mở đầu"
 * resolve to the same canonical comparison key.
 */
export function normalizeChapterMatchKey(name: string): string {
  const normalized = normalizeCurriculumText(name);
  return normalized.replace(/\bchuong\s+(viii|vii|iii|iv|vi|ix|ii|i|v|x)\b/g, (_match, roman) => {
    const arabic = ROMAN_CHAPTER_TO_ARABIC[roman];
    return arabic ? `chuong ${arabic}` : _match;
  });
}

export function buildPhysicsSubjectDocId(teacherId: string, grade: PhysicsGrade): string {
  return `sub_physlab_g${grade}_${sanitizeTeacherIdForDocId(teacherId)}`.slice(0, 128);
}

export function buildPhysicsTopicDocId(
  teacherId: string,
  chapterId: string,
  mode: PhysicsCurriculumSyncMode
): string {
  const safeChapter = chapterId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const prefix = mode === 'single_subject' ? 'top_physlab_all' : 'top_physlab';
  return `${prefix}_${safeChapter}_${sanitizeTeacherIdForDocId(teacherId)}`.slice(0, 128);
}

export function buildPhysicsSkillDocId(
  teacherId: string,
  lessonId: string,
  mode: PhysicsCurriculumSyncMode
): string {
  const safeLesson = lessonId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const prefix = mode === 'single_subject' ? 'skl_physlab_all' : 'skl_physlab';
  return `${prefix}_${safeLesson}_${sanitizeTeacherIdForDocId(teacherId)}`.slice(0, 128);
}

/**
 * Detects whether a Subject represents a general Physics subject without a grade number
 * (e.g., "Vật lý", "Vật lí", code "VL" / "LY" / "PHY").
 */
export function isGenericPhysicsSubject(subject?: Pick<Subject, 'name' | 'code'> | null): boolean {
  if (!subject) return false;
  const normName = normalizeCurriculumText(subject.name || '');
  const normCode = (subject.code || '').trim().toUpperCase();
  const hasGrade = /\b(10|11|12)\b/.test(normName) || /(10|11|12)$/.test(normCode);
  if (hasGrade) return false;

  const isPhysicsName = /\b(vat ly|physics)\b/.test(normName) || normName === 'ly';
  const isPhysicsCode = /^(VL|LY|PHY|VATLY|VATLI|PHYSICS)$/.test(normCode);
  return isPhysicsName || isPhysicsCode;
}

/**
 * Finds an existing teacher-owned subject corresponding to a specific Physics grade (10, 11, or 12).
 */
export function findMatchingGradePhysicsSubject(
  subjects: Subject[],
  teacherId: string,
  grade: PhysicsGrade
): Subject | undefined {
  const deterministicId = buildPhysicsSubjectDocId(teacherId, grade);
  const byId = subjects.find((s) => s.id === deterministicId);
  if (byId) return byId;

  const gradeCodeRegex = new RegExp(`^(VL|LY|PHY|VATLY|VATLI|PHYSICS)0?${grade}$`, 'i');
  const gradeWordRegex = new RegExp(`\\b${grade}\\b`);

  const owned = subjects.filter((s) => !s.teacherId || s.teacherId === teacherId);
  return owned.find((s) => {
    const code = (s.code || '').trim();
    if (gradeCodeRegex.test(code)) return true;
    const normName = normalizeCurriculumText(s.name || '');
    return (
      gradeWordRegex.test(normName) &&
      (/\b(vat ly|physics)\b/.test(normName) || /^ly\s+(10|11|12)$/.test(normName))
    );
  });
}

/**
 * Returns the canonical Physics Lab chapters & lessons for the selected grades directly from
 * `KNTT_TEXTBOOKS` and `KNTT_CURRICULUM_LESSONS` (single source of truth).
 */
export function getPhysicsLabCurriculumBlueprints(options?: {
  grades?: readonly PhysicsGrade[];
  includeSpecialized?: boolean;
  includeGradePrefixInChapterName?: boolean;
}): PhysicsSyncChapterBlueprint[] {
  const selectedGrades = normalizeSelectedGrades(options?.grades);
  const includeSpecialized = options?.includeSpecialized ?? true;
  const includeGradePrefix = options?.includeGradePrefixInChapterName ?? false;

  const blueprints: PhysicsSyncChapterBlueprint[] = [];
  let globalOrder = 1;

  for (const grade of selectedGrades) {
    const gradeBooks = KNTT_TEXTBOOKS.filter(
      (tb) => tb.grade === grade && (includeSpecialized || tb.textbookType === 'MAIN')
    );

    let perGradeOrder = 1;
    for (const book of gradeBooks) {
      for (const chapter of book.chaptersOrTopics) {
        const lessons = KNTT_CURRICULUM_LESSONS.filter(
          (l) => l.chapterOrTopicId === chapter.id
        ).sort((a, b) => a.lessonNumber - b.lessonNumber);

        const baseChapterTitle = `${chapter.code}: ${chapter.titleVi}`;
        const displayName = includeGradePrefix
          ? `Lớp ${grade} — ${baseChapterTitle}`
          : baseChapterTitle;

        const textbookKindLabel =
          book.textbookType === 'MAIN'
            ? `SGK Vật lí ${grade} (KNTT - GDPT 2018)`
            : `Chuyên đề học tập Vật lí ${grade} (KNTT - GDPT 2018)`;

        const description = truncateText(
          `${textbookKindLabel} · ${lessons.length} bài học · Đồng bộ từ Phòng thí nghiệm Vật lý`,
          2000
        );

        blueprints.push({
          chapterId: chapter.id,
          grade,
          textbookType: book.textbookType,
          code: chapter.code,
          titleVi: chapter.titleVi,
          displayName: truncateText(displayName, 300),
          order: includeGradePrefix ? globalOrder : perGradeOrder,
          description,
          lessons,
        });

        perGradeOrder += 1;
        globalOrder += 1;
      }
    }
  }

  return blueprints;
}

function normalizeSelectedGrades(grades?: readonly PhysicsGrade[]): PhysicsGrade[] {
  if (!grades || grades.length === 0) return [...VALID_GRADES];
  const unique = new Set<PhysicsGrade>();
  for (const g of grades) {
    if (g === 10 || g === 11 || g === 12) unique.add(g);
  }
  const sorted = Array.from(unique).sort((a, b) => a - b);
  return sorted.length > 0 ? sorted : [...VALID_GRADES];
}

function buildLessonSkillCode(lesson: KNTTCurriculumLesson): string {
  const paddedNum = String(lesson.lessonNumber).padStart(2, '0');
  if (lesson.textbookType === 'SPECIALIZED') {
    return `VL${lesson.grade}-CD${lesson.chapterOrTopicNumber}-B${paddedNum}`.slice(0, 64);
  }
  return `VL${lesson.grade}-B${paddedNum}`.slice(0, 64);
}

function buildLessonSkillDifficulty(lesson: KNTTCurriculumLesson): 'easy' | 'medium' | 'hard' {
  if (lesson.textbookType === 'SPECIALIZED') return 'hard';
  if (lesson.coverageStatus === 'NO_SEPARATE_LAB_REQUIRED') return 'easy';
  return 'medium';
}

function buildLessonSkillName(lesson: KNTTCurriculumLesson): string {
  return truncateText(`${lesson.lessonNumberLabel}: ${lesson.lessonTitleVi}`, 300);
}

function buildLessonSkillDescription(lesson: KNTTCurriculumLesson): string {
  const base = (lesson.summaryVi || lesson.notes || '').trim();
  return truncateText(base, 2000);
}

function findMatchingTopic(
  existingTopics: Topic[],
  subjectId: string,
  deterministicId: string,
  expectedDisplayName: string,
  chapterMeta: Pick<KNTTChapterOrTopicMeta, 'code' | 'titleVi'>
): Topic | undefined {
  const subjectTopics = existingTopics.filter((t) => t.subjectId === subjectId);
  const byId = subjectTopics.find((t) => t.id === deterministicId);
  if (byId) return byId;

  const expectedKey = normalizeChapterMatchKey(expectedDisplayName);
  const baseKey = normalizeChapterMatchKey(`${chapterMeta.code}: ${chapterMeta.titleVi}`);

  return subjectTopics.find((t) => {
    const candidateKey = normalizeChapterMatchKey(t.name);
    return candidateKey === expectedKey || candidateKey === baseKey;
  });
}

function findMatchingSkill(
  existingSkills: Skill[],
  subjectId: string,
  topicId: string,
  deterministicId: string,
  expectedCode: string,
  expectedName: string
): Skill | undefined {
  const topicSkills = existingSkills.filter(
    (s) => s.subjectId === subjectId && s.topicId === topicId
  );
  const byId = topicSkills.find((s) => s.id === deterministicId);
  if (byId) return byId;

  const upperCode = expectedCode.trim().toUpperCase();
  const byCode = topicSkills.find((s) => (s.code || '').trim().toUpperCase() === upperCode);
  if (byCode) return byCode;

  const expectedNameKey = normalizeCurriculumText(expectedName);
  return topicSkills.find((s) => normalizeCurriculumText(s.name) === expectedNameKey);
}

/**
 * Pure, deterministic diff planner for synchronizing the Virtual Physics Lab curriculum
 * into SmartExam's `subjects`, `topics`, and `skills` collections.
 *
 * Guarantees:
 * - Zero deletions and zero overwrites of unrelated teacher curriculum records.
 * - Idempotent: running a second time over synced state plans 0 writes.
 * - Every generated record strictly conforms to `firestore.rules` schema & length limits.
 */
export function planPhysicsCurriculumSync(params: {
  teacherId: string;
  existingSubjects: Subject[];
  existingTopics: Topic[];
  existingSkills: Skill[];
  options?: PhysicsCurriculumSyncOptions;
  nowIso?: string;
}): PhysicsCurriculumSyncPlan {
  const {
    teacherId,
    existingSubjects,
    existingTopics,
    existingSkills,
    options,
    nowIso = new Date().toISOString(),
  } = params;

  const grades = normalizeSelectedGrades(options?.grades);
  const includeSpecialized = options?.includeSpecialized ?? true;
  const includeLessons = options?.includeLessons ?? true;

  const requestedMode: PhysicsCurriculumSyncMode =
    options?.mode === 'single_subject' && options?.targetSubjectId
      ? 'single_subject'
      : 'per_grade';

  const targetSingleSubject =
    requestedMode === 'single_subject'
      ? existingSubjects.find((s) => s.id === options?.targetSubjectId)
      : undefined;

  const effectiveMode: PhysicsCurriculumSyncMode = targetSingleSubject
    ? 'single_subject'
    : 'per_grade';

  const subjectsToCreate: Subject[] = [];
  const reusedSubjectIds: string[] = [];
  const topicsToCreate: Topic[] = [];
  const topicsToUpdate: Topic[] = [];
  const reusedTopicIds: string[] = [];
  const skillsToCreate: Skill[] = [];
  const skillsToUpdate: Skill[] = [];
  const reusedSkillIds: string[] = [];

  const gradeToSubjectId = new Map<PhysicsGrade, string>();

  if (effectiveMode === 'single_subject' && targetSingleSubject) {
    reusedSubjectIds.push(targetSingleSubject.id);
    for (const grade of grades) {
      gradeToSubjectId.set(grade, targetSingleSubject.id);
    }
  } else {
    for (const grade of grades) {
      const existing = findMatchingGradePhysicsSubject(existingSubjects, teacherId, grade);
      if (existing) {
        reusedSubjectIds.push(existing.id);
        gradeToSubjectId.set(grade, existing.id);
      } else {
        const template = PHYSICS_GRADE_SUBJECT_TEMPLATES[grade];
        const newSubjectId = buildPhysicsSubjectDocId(teacherId, grade);
        const newSubject: Subject = {
          id: newSubjectId,
          teacherId,
          name: truncateText(template.name, 200),
          code: truncateText(template.code, 64),
          color: template.color,
          description: truncateText(template.description, 2000),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        subjectsToCreate.push(newSubject);
        gradeToSubjectId.set(grade, newSubjectId);
      }
    }
  }

  const blueprints = getPhysicsLabCurriculumBlueprints({
    grades,
    includeSpecialized,
    includeGradePrefixInChapterName: effectiveMode === 'single_subject',
  });

  let totalLessonsInScope = 0;

  for (const bp of blueprints) {
    const subjectId = gradeToSubjectId.get(bp.grade);
    if (!subjectId) continue;

    const deterministicTopicId = buildPhysicsTopicDocId(teacherId, bp.chapterId, effectiveMode);
    const matchedTopic = findMatchingTopic(
      existingTopics,
      subjectId,
      deterministicTopicId,
      bp.displayName,
      { code: bp.code, titleVi: bp.titleVi }
    );

    let resolvedTopicId: string;
    if (matchedTopic) {
      resolvedTopicId = matchedTopic.id;
      const isManagedBySync = matchedTopic.id === deterministicTopicId;
      const isOwnedByTeacher = !matchedTopic.teacherId || matchedTopic.teacherId === teacherId;
      const needsOrderOrDescFill =
        isOwnedByTeacher &&
        ((isManagedBySync &&
          (matchedTopic.name !== bp.displayName ||
            matchedTopic.order !== bp.order ||
            (matchedTopic.description || '') !== bp.description)) ||
          (!isManagedBySync &&
            (!matchedTopic.description?.trim() || typeof matchedTopic.order !== 'number')));

      if (needsOrderOrDescFill) {
        topicsToUpdate.push({
          ...matchedTopic,
          name: isManagedBySync ? bp.displayName : matchedTopic.name,
          order: isManagedBySync
            ? bp.order
            : typeof matchedTopic.order === 'number'
            ? matchedTopic.order
            : bp.order,
          description: isManagedBySync
            ? bp.description
            : matchedTopic.description?.trim() || bp.description,
          updatedAt: nowIso,
        });
      } else {
        reusedTopicIds.push(matchedTopic.id);
      }
    } else {
      resolvedTopicId = deterministicTopicId;
      topicsToCreate.push({
        id: deterministicTopicId,
        teacherId,
        subjectId,
        name: bp.displayName,
        order: bp.order,
        description: bp.description,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    if (includeLessons) {
      totalLessonsInScope += bp.lessons.length;

      for (const lesson of bp.lessons) {
        const deterministicSkillId = buildPhysicsSkillDocId(teacherId, lesson.id, effectiveMode);
        const expectedCode = buildLessonSkillCode(lesson);
        const expectedName = buildLessonSkillName(lesson);
        const expectedDifficulty = buildLessonSkillDifficulty(lesson);
        const expectedDescription = buildLessonSkillDescription(lesson);

        const matchedSkill = findMatchingSkill(
          existingSkills,
          subjectId,
          resolvedTopicId,
          deterministicSkillId,
          expectedCode,
          expectedName
        );

        if (matchedSkill) {
          const isManagedBySync = matchedSkill.id === deterministicSkillId;
          const isOwnedByTeacher = !matchedSkill.teacherId || matchedSkill.teacherId === teacherId;
          const needsUpdate =
            isOwnedByTeacher &&
            ((isManagedBySync &&
              (matchedSkill.name !== expectedName ||
                matchedSkill.code !== expectedCode ||
                matchedSkill.difficulty !== expectedDifficulty ||
                (matchedSkill.description || '') !== expectedDescription)) ||
              (!isManagedBySync && !matchedSkill.description?.trim() && Boolean(expectedDescription)));

          if (needsUpdate) {
            skillsToUpdate.push({
              ...matchedSkill,
              name: isManagedBySync ? expectedName : matchedSkill.name,
              code: isManagedBySync ? expectedCode : matchedSkill.code,
              difficulty: isManagedBySync ? expectedDifficulty : matchedSkill.difficulty,
              description: isManagedBySync
                ? expectedDescription
                : matchedSkill.description?.trim() || expectedDescription,
              updatedAt: nowIso,
            });
          } else {
            reusedSkillIds.push(matchedSkill.id);
          }
        } else {
          skillsToCreate.push({
            id: deterministicSkillId,
            teacherId,
            subjectId,
            topicId: resolvedTopicId,
            name: expectedName,
            code: expectedCode,
            difficulty: expectedDifficulty,
            description: expectedDescription,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }
    }
  }

  const totalWrites =
    subjectsToCreate.length +
    topicsToCreate.length +
    topicsToUpdate.length +
    skillsToCreate.length +
    skillsToUpdate.length;

  const primarySubjectId =
    subjectsToCreate[0]?.id ||
    reusedSubjectIds[0] ||
    gradeToSubjectId.get(grades[0]) ||
    '';

  return {
    mode: effectiveMode,
    grades,
    includeSpecialized,
    includeLessons,
    subjectsToCreate,
    reusedSubjectIds,
    topicsToCreate,
    topicsToUpdate,
    reusedTopicIds,
    skillsToCreate,
    skillsToUpdate,
    reusedSkillIds,
    totalChaptersInScope: blueprints.length,
    totalLessonsInScope,
    totalWrites,
    primarySubjectId,
  };
}

/**
 * Applies a completed sync plan to in-memory React state arrays cleanly,
 * preserving all unrelated items and maintaining chapter/lesson ordering.
 */
export function mergePhysicsSyncPlanIntoState(params: {
  existingSubjects: Subject[];
  existingTopics: Topic[];
  existingSkills: Skill[];
  plan: PhysicsCurriculumSyncPlan;
}): {
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
} {
  const { existingSubjects, existingTopics, existingSkills, plan } = params;

  const subjectMap = new Map<string, Subject>();
  for (const s of existingSubjects) subjectMap.set(s.id, s);
  for (const s of plan.subjectsToCreate) subjectMap.set(s.id, s);

  const topicMap = new Map<string, Topic>();
  for (const t of existingTopics) topicMap.set(t.id, t);
  for (const t of plan.topicsToCreate) topicMap.set(t.id, t);
  for (const t of plan.topicsToUpdate) topicMap.set(t.id, t);

  const skillMap = new Map<string, Skill>();
  for (const sk of existingSkills) skillMap.set(sk.id, sk);
  for (const sk of plan.skillsToCreate) skillMap.set(sk.id, sk);
  for (const sk of plan.skillsToUpdate) skillMap.set(sk.id, sk);

  const topics = Array.from(topicMap.values()).sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name, 'vi')
  );
  const skills = Array.from(skillMap.values()).sort(
    (a, b) => (a.code || '').localeCompare(b.code || '', 'vi') || a.name.localeCompare(b.name, 'vi')
  );

  return {
    subjects: Array.from(subjectMap.values()),
    topics,
    skills,
  };
}
