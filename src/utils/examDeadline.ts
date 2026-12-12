import type { Examination } from '../types/index.js';

export type EffectiveExamDisplayStatus =
  | 'active'
  | 'expired'
  | 'scheduled'
  | 'draft'
  | 'archived'
  | 'closed'
  | 'completed';

export interface EffectiveExamStatusInfo {
  status: EffectiveExamDisplayStatus;
  label: string;
  badgeClassName: string;
  isExpired: boolean;
  isMonitoringClosed: boolean;
}

/**
 * Parses the closing deadline timestamp (ms) of an examination.
 * Checks `deadline`, `endTime`, and `dueDate` in priority order.
 */
export function parseExamDeadlineMs(exam?: Partial<Examination> | null): number | null {
  if (!exam) return null;
  const raw = exam.deadline || exam.endTime || (exam as { dueDate?: string }).dueDate;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Converts a browser `<input type="datetime-local">` value (or ISO string) into a canonical ISO-8601 UTC timestamp
 * so browser and server always evaluate the exact same closing instant regardless of timezone.
 */
export function normalizeDatetimeLocalToIso(value?: string | null): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString();
}

/**
 * Returns true if the exam has a valid deadline and `nowMs >= deadlineMs`.
 */
export function isExamDeadlinePassed(
  exam?: Partial<Examination> | null,
  nowMs: number = Date.now()
): boolean {
  const deadlineMs = parseExamDeadlineMs(exam);
  if (deadlineMs === null) return false;
  return nowMs >= deadlineMs;
}

/**
 * Returns true when the exam is past its deadline AND late submission is NOT permitted.
 * Used to block starting, resuming, or entering an expired exam.
 */
export function isExamHardClosedByDeadline(
  exam?: Partial<Examination> | null,
  nowMs: number = Date.now()
): boolean {
  if (!exam) return false;
  return isExamDeadlinePassed(exam, nowMs) && !exam.allowLateSubmission;
}

/**
 * Returns true when live proctoring/monitoring should be closed for an examination:
 * - Exam is draft, closed, completed, or archived, OR
 * - Exam deadline has passed (automatically closes monitoring after submission deadline).
 */
export function isExamMonitoringClosed(
  exam?: Partial<Examination> | null,
  nowMs: number = Date.now()
): boolean {
  if (!exam) return true;
  if (
    exam.status === 'draft' ||
    exam.status === 'closed' ||
    exam.status === 'completed' ||
    exam.status === 'archived'
  ) {
    return true;
  }
  return isExamDeadlinePassed(exam, nowMs);
}

/**
 * Returns true if the exam is currently live/open for real-time monitoring.
 */
export function isExamLiveForMonitoring(
  exam?: Partial<Examination> | null,
  nowMs: number = Date.now()
): boolean {
  if (!exam) return false;
  if (exam.status !== 'active' && exam.status !== 'published') return false;
  return !isExamDeadlinePassed(exam, nowMs);
}

/**
 * Caps a student's attempt deadline by the exam's closing deadline when late submission is disallowed,
 * ensuring a student who starts shortly before closing cannot continue past the exam deadline.
 */
export function computeEffectiveAttemptDeadlineIso(
  nowMs: number,
  durationMinutes: number,
  exam?: Partial<Examination> | null
): string {
  const safeDurationMs = Math.max(1, Number(durationMinutes) || 45) * 60 * 1000;
  const durationDeadlineMs = nowMs + safeDurationMs;
  const examDeadlineMs = parseExamDeadlineMs(exam);
  if (examDeadlineMs !== null && !exam?.allowLateSubmission) {
    const cappedMs = Math.max(nowMs, Math.min(durationDeadlineMs, examDeadlineMs));
    return new Date(cappedMs).toISOString();
  }
  return new Date(durationDeadlineMs).toISOString();
}

/**
 * Resolves the effective display status of an examination, automatically flipping open/scheduled exams
 * to `'expired'` once their deadline has passed.
 */
export function getEffectiveExamDisplayStatus(
  exam: Partial<Examination> | null | undefined,
  nowMs: number = Date.now()
): EffectiveExamStatusInfo {
  if (!exam) {
    return {
      status: 'closed',
      label: 'Đã đóng',
      badgeClassName: 'bg-slate-100 text-slate-600',
      isExpired: false,
      isMonitoringClosed: true,
    };
  }

  if (exam.status === 'draft') {
    return {
      status: 'draft',
      label: 'Bản nháp',
      badgeClassName: 'bg-amber-100 text-amber-800',
      isExpired: false,
      isMonitoringClosed: true,
    };
  }

  if (exam.status === 'archived') {
    return {
      status: 'archived',
      label: 'Lưu trữ',
      badgeClassName: 'bg-slate-100 text-slate-600',
      isExpired: isExamDeadlinePassed(exam, nowMs),
      isMonitoringClosed: true,
    };
  }

  if (exam.status === 'closed') {
    return {
      status: 'closed',
      label: 'Đã đóng',
      badgeClassName: 'bg-slate-100 text-slate-700',
      isExpired: isExamDeadlinePassed(exam, nowMs),
      isMonitoringClosed: true,
    };
  }

  if (exam.status === 'completed') {
    return {
      status: 'completed',
      label: 'Đã kết thúc',
      badgeClassName: 'bg-slate-100 text-slate-700',
      isExpired: true,
      isMonitoringClosed: true,
    };
  }

  if (isExamDeadlinePassed(exam, nowMs)) {
    return {
      status: 'expired',
      label: exam.allowLateSubmission ? 'Quá hạn (Cho nộp muộn)' : 'Đã hết hạn',
      badgeClassName: exam.allowLateSubmission
        ? 'bg-amber-100 text-amber-800 border border-amber-200'
        : 'bg-rose-100 text-rose-700 border border-rose-200',
      isExpired: true,
      isMonitoringClosed: true,
    };
  }

  if (exam.status === 'scheduled') {
    return {
      status: 'scheduled',
      label: 'Lên lịch',
      badgeClassName: 'bg-blue-100 text-blue-700',
      isExpired: false,
      isMonitoringClosed: false,
    };
  }

  return {
    status: 'active',
    label: 'Đang diễn ra',
    badgeClassName: 'bg-emerald-100 text-emerald-700',
    isExpired: false,
    isMonitoringClosed: false,
  };
}
