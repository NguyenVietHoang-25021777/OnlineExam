import { ClassRoom, UserProfile } from '../types';

export const TEACHER_UNAVAILABLE_SHORT = 'Chưa có thông tin giáo viên';
export const TEACHER_UNAVAILABLE_FULL =
  'Chưa có thông tin giáo viên (Teacher information unavailable)';

const GENERIC_TEACHER_PLACEHOLDERS = new Set([
  'giáo viên bộ môn',
  'giao vien bo mon',
  'giáo viên phụ trách',
  'giao vien phu trach',
  'giáo viên chủ nhiệm',
  'giao vien chu nhiem',
  'giáo viên',
  'giao vien',
  'subject teacher',
  'homeroom teacher',
  'class teacher',
  'teacher',
  'unknown',
  'unknown teacher',
  'n/a',
  'none',
  'undefined',
  'null',
  'chưa cập nhật',
  'chua cap nhat',
  'chưa có thông tin giáo viên',
  'chưa có thông tin giáo viên (teacher information unavailable)'
]);

export interface TeacherProfileLike {
  uid?: string;
  id?: string;
  displayName?: string;
  fullName?: string;
  name?: string;
  email?: string;
  role?: string;
}

/**
 * Checks whether a string is empty, a generic placeholder ("Giáo viên bộ môn", "Subject Teacher", etc.),
 * an email address, or a raw Firebase UID / internal ID.
 */
export function isGenericOrInvalidTeacherName(value?: string | null): boolean {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;

  const lower = trimmed.toLowerCase();
  if (GENERIC_TEACHER_PLACEHOLDERS.has(lower)) return true;

  // Never expose raw email addresses as teacher display names
  if (trimmed.includes('@')) return true;

  // Never expose raw UIDs or internal IDs (e.g., 20+ alphanumeric chars with no spaces, or usr_/tch_/stu_ prefixes)
  if (/^(usr_|stu_|cls_|doc_|exm_|asg_)/i.test(trimmed)) return true;
  if (!trimmed.includes(' ') && /^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return true;

  return false;
}

/**
 * Returns a clean teacher display name if valid, or null if the candidate is empty/generic/UID/email.
 */
export function sanitizeTeacherDisplayName(candidate?: string | null): string | null {
  if (isGenericOrInvalidTeacherName(candidate)) return null;
  return candidate!.trim();
}

/**
 * Extracts a valid teacher display name from a user profile object.
 * Never returns raw UIDs, emails, or generic placeholders.
 */
export function extractTeacherNameFromProfile(
  profile?: TeacherProfileLike | UserProfile | null
): string | null {
  if (!profile) return null;
  const candidates = [
    (profile as TeacherProfileLike).displayName,
    (profile as TeacherProfileLike).fullName,
    (profile as TeacherProfileLike).name
  ];
  for (const c of candidates) {
    const valid = sanitizeTeacherDisplayName(c);
    if (valid) return valid;
  }
  return null;
}

export interface ResolveClassTeacherOptions {
  /**
   * When true, returns the bilingual fallback:
   * "Chưa có thông tin giáo viên (Teacher information unavailable)"
   * Otherwise returns "Chưa có thông tin giáo viên".
   */
  bilingualFallback?: boolean;
  /**
   * When true and a class has multiple teachers (teacherIds / teacherNames),
   * returns all resolved teacher names joined by ", ".
   */
  includeCoTeachers?: boolean;
}

/**
 * Resolves the actual creator / assigned teacher's display name for a class.
 *
 * CRITICAL GUARANTEES:
 * 1. Resolves strictly from the class's own creator/teacher associations (`cls.createdBy`, `cls.teacherId`,
 *    `cls.teacherName`, `cls.homeroomTeacher`, `cls.teacherIds`, `cls.teacherNames`) and `teacherProfilesById`.
 * 2. NEVER infers the teacher from the currently logged-in viewer when viewing an existing class.
 * 3. NEVER returns generic placeholders like "Giáo viên bộ môn" or "Subject Teacher" when the real teacher name
 *    is available, nor raw UIDs or emails.
 * 4. If the teacher profile is missing/unavailable and no valid name is stored on the class, returns a clear
 *    unavailable message instead of a fake placeholder or another user's name.
 */
export function resolveClassTeacherDisplayName(
  cls?: Partial<ClassRoom> | null,
  teacherProfilesById?: Record<string, TeacherProfileLike | UserProfile | undefined> | null,
  options?: ResolveClassTeacherOptions
): string {
  const fallback = options?.bilingualFallback
    ? TEACHER_UNAVAILABLE_FULL
    : TEACHER_UNAVAILABLE_SHORT;

  if (!cls) return fallback;

  const creatorId = (cls.createdBy || cls.teacherId || '').trim();
  const resolvedNames: string[] = [];

  const addUniqueName = (name: string | null) => {
    if (!name) return;
    if (!resolvedNames.some(existing => existing.toLowerCase() === name.toLowerCase())) {
      resolvedNames.push(name);
    }
  };

  // 1. Primary source: Look up the creator teacher's profile by creatorId / teacherId in teacherProfilesById
  if (creatorId && teacherProfilesById && teacherProfilesById[creatorId]) {
    const profileName = extractTeacherNameFromProfile(teacherProfilesById[creatorId]);
    addUniqueName(profileName);
  }

  // 2. Stored creator name on the class document (`teacherName`)
  addUniqueName(sanitizeTeacherDisplayName(cls.teacherName));

  // 3. Stored `homeroomTeacher` on the class document (only if it is a real name, not "Giáo viên bộ môn")
  addUniqueName(sanitizeTeacherDisplayName(cls.homeroomTeacher));

  // 4. Multi-teacher support (`teacherIds` and `teacherNames`)
  if (Array.isArray(cls.teacherIds) && teacherProfilesById) {
    for (const tid of cls.teacherIds) {
      if (tid && teacherProfilesById[tid]) {
        addUniqueName(extractTeacherNameFromProfile(teacherProfilesById[tid]));
      }
    }
  }
  if (Array.isArray(cls.teacherNames)) {
    for (const tName of cls.teacherNames) {
      addUniqueName(sanitizeTeacherDisplayName(tName));
    }
  }

  if (resolvedNames.length === 0) {
    return fallback;
  }

  if (options?.includeCoTeachers && resolvedNames.length > 1) {
    return resolvedNames.join(', ');
  }

  return resolvedNames[0];
}
