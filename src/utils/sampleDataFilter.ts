import {
  ClassRoom,
  Skill,
  Student,
  Subject,
  Topic,
} from '../types';

const DEMO_TEACHER_IDS = new Set([
  'teacher_demo_nguyenviethoang',
  'demo_teacher',
]);

const LEGACY_SAMPLE_SUBJECT_CODES = new Set(['TOAN10', 'TIN10', 'ENG10']);

/**
 * Checks whether a student record is a legacy seeded demo/sample student.
 */
export function isSampleStudentRecord(
  student: Partial<Student> | null | undefined
): boolean {
  if (!student) return false;
  if (student.isSample === true) return true;
  const id = String(student.id || '').trim();
  const teacherId = String(student.teacherId || '').trim();
  if (DEMO_TEACHER_IDS.has(teacherId)) return true;
  if (id.startsWith('stu_sample_') || id.endsWith('_demo')) return true;
  return false;
}

/**
 * Checks whether a class record is one of the legacy seeded demo/sample classes.
 * Real classes created via createClass() always use timestamp IDs (`cls_<ms>_<rand>`).
 */
export function isSampleClassRecord(
  cls: Partial<ClassRoom> | null | undefined
): boolean {
  if (!cls) return false;
  if ((cls as { isSample?: unknown }).isSample === true) return true;
  const id = String(cls.id || '').trim();
  const teacherId = String(cls.teacherId || '').trim();
  if (DEMO_TEACHER_IDS.has(teacherId)) return true;
  return (
    id === 'cls_10A1' ||
    id === 'cls_10A2' ||
    id === 'cls_11B1' ||
    id.startsWith('cls_10A1_') ||
    id.startsWith('cls_10A2_') ||
    id.startsWith('cls_11B1_') ||
    id.endsWith('_demo')
  );
}

/**
 * Checks whether a subject record is one of the legacy seeded sample subjects
 * (`sub_math_<uid|demo>`, `sub_cs_<uid|demo>`, `sub_eng_<uid|demo>`).
 * Real teacher-created subjects always use `sub_<timestamp>_<rand>`, and synced
 * Physics Lab subjects use `sub_phys_kntt_*`.
 */
export function isSampleSubjectRecord(
  subject: Partial<Subject> | null | undefined
): boolean {
  if (!subject) return false;
  if ((subject as { isSample?: unknown }).isSample === true) return true;
  const id = String(subject.id || '').trim();
  const teacherId = String(subject.teacherId || '').trim();
  const code = String(subject.code || '').trim().toUpperCase();

  if (DEMO_TEACHER_IDS.has(teacherId)) return true;
  if (id === 'sub_math_demo' || id === 'sub_cs_demo' || id === 'sub_eng_demo') {
    return true;
  }
  if (id.endsWith('_demo')) return true;

  if (
    id === 'sub_math' ||
    id === 'sub_cs' ||
    id === 'sub_eng'
  ) {
    return true;
  }

  // Legacy seedSampleData() wrote `sub_math_${cleanTeacherId}`, `sub_cs_${cleanTeacherId}`, `sub_eng_${cleanTeacherId}`
  if (
    id.startsWith('sub_math_') ||
    id.startsWith('sub_cs_') ||
    id.startsWith('sub_eng_')
  ) {
    if (!code || LEGACY_SAMPLE_SUBJECT_CODES.has(code)) {
      return true;
    }
    if (teacherId) {
      const cleanTeacherId = teacherId.replace(/[^a-zA-Z0-9_]/g, '_');
      if (
        id === `sub_math_${cleanTeacherId}` ||
        id === `sub_cs_${cleanTeacherId}` ||
        id === `sub_eng_${cleanTeacherId}`
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Checks whether a topic record is one of the legacy seeded sample topics
 * (`top_math_1_*`..`top_math_3_*`, `top_cs_1_*`..`top_cs_2_*`, or `*_demo`).
 */
export function isSampleTopicRecord(
  topic: Partial<Topic> | null | undefined
): boolean {
  if (!topic) return false;
  if ((topic as { isSample?: unknown }).isSample === true) return true;
  const id = String(topic.id || '').trim();
  const teacherId = String(topic.teacherId || '').trim();
  const subjectId = String(topic.subjectId || '').trim();

  if (DEMO_TEACHER_IDS.has(teacherId)) return true;
  if (id.endsWith('_demo')) return true;
  if (
    id.startsWith('top_math_1_') ||
    id.startsWith('top_math_2_') ||
    id.startsWith('top_math_3_') ||
    id.startsWith('top_cs_1_') ||
    id.startsWith('top_cs_2_')
  ) {
    return true;
  }
  if (
    subjectId === 'sub_math_demo' ||
    subjectId === 'sub_cs_demo' ||
    subjectId === 'sub_eng_demo'
  ) {
    return true;
  }
  return false;
}

/**
 * Checks whether a skill record is one of the legacy seeded sample skills
 * (`skl_1_*`..`skl_5_*`, or `*_demo`).
 * Real teacher-created skills always use `skl_<13-digit-timestamp>_<rand>`.
 */
export function isSampleSkillRecord(
  skill: Partial<Skill> | null | undefined
): boolean {
  if (!skill) return false;
  if ((skill as { isSample?: unknown }).isSample === true) return true;
  const id = String(skill.id || '').trim();
  const teacherId = String(skill.teacherId || '').trim();
  const subjectId = String(skill.subjectId || '').trim();

  if (DEMO_TEACHER_IDS.has(teacherId)) return true;
  if (id.endsWith('_demo')) return true;
  if (/^skl_[1-5]_.+/.test(id)) return true;
  if (
    subjectId === 'sub_math_demo' ||
    subjectId === 'sub_cs_demo' ||
    subjectId === 'sub_eng_demo'
  ) {
    return true;
  }
  return false;
}

/**
 * Checks whether a generic Firestore record (document, question, exam, assignment,
 * attempt, analytics stat, weakness, or practice set) is a legacy demo/sample doc.
 */
export function isSampleDemoRecord(
  record: { id?: string; teacherId?: string; studentId?: string; isSample?: boolean } | null | undefined
): boolean {
  if (!record) return false;
  if (record.isSample === true) return true;
  const id = String(record.id || '').trim();
  const teacherId = String(record.teacherId || '').trim();
  const studentId = String(record.studentId || '').trim();

  if (DEMO_TEACHER_IDS.has(teacherId)) return true;
  if (studentId.startsWith('stu_sample_') || studentId.endsWith('_demo')) return true;
  if (
    id.endsWith('_demo') ||
    id.startsWith('stat_demo_') ||
    id.startsWith('wk_demo_') ||
    id.startsWith('prac_demo_') ||
    id.startsWith('prac_sample_') ||
    id.startsWith('att_demo_')
  ) {
    return true;
  }
  return false;
}

/**
 * Checks whether a legacy sample class can be permanently deleted without affecting
 * any real (non-sample) enrolled student.
 */
export function canSafelyDeleteLegacySampleClass(
  cls: Partial<ClassRoom> | null | undefined
): boolean {
  if (!cls || !isSampleClassRecord(cls)) return false;
  const studentIds = Array.isArray(cls.studentIds) ? cls.studentIds : [];
  return studentIds.every(sid => {
    const cleanSid = String(sid || '').trim();
    return !cleanSid || cleanSid.startsWith('stu_sample_') || cleanSid.endsWith('_demo');
  });
}
