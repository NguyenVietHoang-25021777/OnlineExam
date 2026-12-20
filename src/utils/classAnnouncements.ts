import {
  ClassAnnouncement,
  ClassAnnouncementAudienceType,
  ClassAnnouncementLinkedType,
  ClassAnnouncementPriority,
} from '../types';

export const CLASS_ANNOUNCEMENT_LIMITS = {
  titleMax: 200,
  contentMax: 3000,
  classNameMax: 200,
  authorNameMax: 200,
  linkedItemIdMax: 128,
  linkedItemTitleMax: 300,
  dueAtMax: 64,
  targetStudentsMax: 200,
} as const;

export const VALID_ANNOUNCEMENT_PRIORITIES: readonly ClassAnnouncementPriority[] = [
  'reminder',
  'important',
  'general',
] as const;

export const VALID_LINKED_ITEM_TYPES: readonly ClassAnnouncementLinkedType[] = [
  'assignment',
  'examination',
] as const;

export const VALID_AUDIENCE_TYPES: readonly ClassAnnouncementAudienceType[] = [
  'all',
  'specific',
] as const;

export interface ClassAnnouncementDraftInput {
  title: string;
  content: string;
  priority?: ClassAnnouncementPriority;
  isPinned?: boolean;
  audienceType?: ClassAnnouncementAudienceType;
  targetStudentIds?: string[] | null;
  targetStudentNames?: string[] | null;
  linkedItemType?: ClassAnnouncementLinkedType | null;
  linkedItemId?: string | null;
  linkedItemTitle?: string | null;
  dueAt?: string | null;
}

export interface SanitizedClassAnnouncementInput {
  title: string;
  content: string;
  priority: ClassAnnouncementPriority;
  isPinned: boolean;
  audienceType: ClassAnnouncementAudienceType;
  targetStudentIds?: string[];
  targetStudentNames?: string[];
  linkedItemType?: ClassAnnouncementLinkedType;
  linkedItemId?: string;
  linkedItemTitle?: string;
  dueAt?: string;
}

export function sanitizeTargetIdList(rawIds?: string[] | null): string[] {
  if (!Array.isArray(rawIds)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawIds) {
    const clean = typeof raw === 'string' ? raw.trim() : '';
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean.slice(0, 128));
    if (result.length >= CLASS_ANNOUNCEMENT_LIMITS.targetStudentsMax) break;
  }
  return result;
}

export function sanitizeTargetNameList(rawNames?: string[] | null): string[] {
  if (!Array.isArray(rawNames)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of rawNames) {
    const clean = typeof raw === 'string' ? raw.trim() : '';
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean.slice(0, 200));
    if (result.length >= CLASS_ANNOUNCEMENT_LIMITS.targetStudentsMax) break;
  }
  return result;
}

export function validateAndSanitizeAnnouncementInput(
  input: ClassAnnouncementDraftInput
): { ok: true; data: SanitizedClassAnnouncementInput } | { ok: false; error: string } {
  const title = (input.title || '').trim();
  const content = (input.content || '').trim();

  if (!title) {
    return { ok: false, error: 'Vui lòng nhập tiêu đề thông báo.' };
  }
  if (title.length > CLASS_ANNOUNCEMENT_LIMITS.titleMax) {
    return {
      ok: false,
      error: `Tiêu đề thông báo tối đa ${CLASS_ANNOUNCEMENT_LIMITS.titleMax} ký tự.`,
    };
  }

  if (!content) {
    return { ok: false, error: 'Vui lòng nhập nội dung hướng dẫn hoặc lời nhắc cho học sinh.' };
  }
  if (content.length > CLASS_ANNOUNCEMENT_LIMITS.contentMax) {
    return {
      ok: false,
      error: `Nội dung thông báo tối đa ${CLASS_ANNOUNCEMENT_LIMITS.contentMax} ký tự.`,
    };
  }

  const priority: ClassAnnouncementPriority =
    input.priority && VALID_ANNOUNCEMENT_PRIORITIES.includes(input.priority)
      ? input.priority
      : 'reminder';

  const isPinned = Boolean(input.isPinned);

  const audienceType: ClassAnnouncementAudienceType =
    input.audienceType && VALID_AUDIENCE_TYPES.includes(input.audienceType)
      ? input.audienceType
      : 'all';

  const sanitized: SanitizedClassAnnouncementInput = {
    title,
    content,
    priority,
    isPinned,
    audienceType,
  };

  if (audienceType === 'specific') {
    const cleanIds = sanitizeTargetIdList(input.targetStudentIds);
    if (cleanIds.length === 0) {
      return {
        ok: false,
        error: 'Vui lòng chọn ít nhất 1 học sinh nhận thông báo riêng.',
      };
    }
    sanitized.targetStudentIds = cleanIds;
    const cleanNames = sanitizeTargetNameList(input.targetStudentNames);
    if (cleanNames.length > 0) {
      sanitized.targetStudentNames = cleanNames;
    }
  }

  const rawLinkedType = input.linkedItemType || null;
  const rawLinkedId = (input.linkedItemId || '').trim();
  const rawLinkedTitle = (input.linkedItemTitle || '').trim();

  if (rawLinkedType && rawLinkedId) {
    if (!VALID_LINKED_ITEM_TYPES.includes(rawLinkedType)) {
      return { ok: false, error: 'Loại bài tập/bài thi đính kèm không hợp lệ.' };
    }
    sanitized.linkedItemType = rawLinkedType;
    sanitized.linkedItemId = rawLinkedId.slice(0, CLASS_ANNOUNCEMENT_LIMITS.linkedItemIdMax);
    if (rawLinkedTitle) {
      sanitized.linkedItemTitle = rawLinkedTitle.slice(
        0,
        CLASS_ANNOUNCEMENT_LIMITS.linkedItemTitleMax
      );
    }
  }

  const rawDueAt = (input.dueAt || '').trim();
  if (rawDueAt) {
    const parsedMs = new Date(rawDueAt).getTime();
    if (!Number.isNaN(parsedMs)) {
      sanitized.dueAt = new Date(parsedMs).toISOString().slice(0, CLASS_ANNOUNCEMENT_LIMITS.dueAtMax);
    }
  }

  return { ok: true, data: sanitized };
}

/**
 * Checks whether a given announcement is visible to a student identified by their ID aliases.
 */
export function isAnnouncementVisibleToStudent(
  announcement: Pick<ClassAnnouncement, 'audienceType' | 'targetStudentIds'>,
  studentIdentityIds: Iterable<string>
): boolean {
  if (announcement.audienceType !== 'specific') {
    return true;
  }
  const targetIds = announcement.targetStudentIds;
  if (!Array.isArray(targetIds) || targetIds.length === 0) {
    return false;
  }
  const targetSet = new Set(targetIds.map(id => id.trim()).filter(Boolean));
  for (const id of studentIdentityIds) {
    const clean = (id || '').trim();
    if (clean && targetSet.has(clean)) {
      return true;
    }
  }
  return false;
}

/**
 * Sorts class announcements so pinned reminders always float to the top,
 * followed by newest createdAtMs descending (with stable ID tie-breaker).
 */
export function sortClassAnnouncements(
  announcements: readonly ClassAnnouncement[]
): ClassAnnouncement[] {
  return [...announcements].sort((a, b) => {
    if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
      return a.isPinned ? -1 : 1;
    }
    const aMs = typeof a.createdAtMs === 'number' ? a.createdAtMs : new Date(a.createdAt).getTime() || 0;
    const bMs = typeof b.createdAtMs === 'number' ? b.createdAtMs : new Date(b.createdAt).getTime() || 0;
    if (aMs !== bMs) {
      return bMs - aMs;
    }
    return b.id.localeCompare(a.id);
  });
}

export interface AnnouncementDueMeta {
  state: 'overdue' | 'urgent' | 'upcoming';
  label: string;
  formattedDate: string;
}

/**
 * Computes human-readable Vietnamese deadline status for an announcement reminder.
 */
export function getAnnouncementDueMeta(
  dueAt?: string,
  nowMs: number = Date.now()
): AnnouncementDueMeta | null {
  if (!dueAt) return null;
  const dueMs = new Date(dueAt).getTime();
  if (Number.isNaN(dueMs)) return null;

  const formattedDate = new Date(dueMs).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const diffMs = dueMs - nowMs;
  if (diffMs <= 0) {
    return {
      state: 'overdue',
      label: 'Đã quá hạn',
      formattedDate,
    };
  }

  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) {
    return {
      state: 'urgent',
      label: `Còn ${totalMinutes} phút`,
      formattedDate,
    };
  }

  const totalHours = Math.ceil(diffMs / 3_600_000);
  if (totalHours <= 24) {
    return {
      state: 'urgent',
      label: `Còn ${totalHours} giờ`,
      formattedDate,
    };
  }

  const totalDays = Math.ceil(diffMs / 86_400_000);
  return {
    state: 'upcoming',
    label: `Còn ${totalDays} ngày`,
    formattedDate,
  };
}
