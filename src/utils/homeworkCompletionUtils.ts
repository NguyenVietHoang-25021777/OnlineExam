import {
  Assignment,
  ClassJoinRequest,
  HomeworkSubmission,
  Student
} from '../types';

export type HomeworkCompletionStatusType =
  | 'no_homework_assigned'
  | 'completed'
  | 'incomplete'
  | 'in_progress'
  | 'not_started';

export type HomeworkSubmissionGradingState =
  | 'not_submitted'
  | 'in_progress'
  | 'submitted_ungraded'
  | 'graded';

export interface StudentHomeworkItemDetail {
  assignment: Assignment;
  submission?: HomeworkSubmission;
  isCompleted: boolean;
  isInProgress: boolean;
  isLate: boolean;
  isGraded: boolean;
  grade?: number;
  maxPoints: number;
  submissionState: HomeworkSubmissionGradingState;
  submissionStateLabel: string;
  completionBadgeLabel: string;
}

export interface StudentHomeworkCompletionSummary {
  studentId: string;
  studentName: string;
  classId: string;
  assignedHomeworkCount: number;
  completedHomeworkCount: number;
  inProgressHomeworkCount: number;
  pendingHomeworkCount: number;
  lateHomeworkCount: number;
  awaitingGradingCount: number;
  gradedHomeworkCount: number;
  completionPercentage: number | null;
  completionPercentageDisplay: string;
  status: HomeworkCompletionStatusType;
  statusLabel: string;
  statusEnLabel: string;
  hasLateSubmissions: boolean;
  lateIndicatorLabel: string | null;
  gradingSummaryLabel: string;
  averageHomeworkGrade: number | null;
  items: StudentHomeworkItemDetail[];
}

/**
 * Builds the canonical set of identifiers and normalized emails belonging to a specific student
 * within a class, strictly scoped to that student.
 */
export function buildStudentIdentityAliases(
  student: Student,
  joinRequests: ClassJoinRequest[] = [],
  classId?: string
): { idSet: Set<string>; emailSet: Set<string> } {
  const idSet = new Set<string>();
  const emailSet = new Set<string>();

  if (student.id && student.id.trim()) {
    idSet.add(student.id.trim());
  }
  if (student.userId && student.userId.trim()) {
    idSet.add(student.userId.trim());
  }
  if (student.email && student.email.trim()) {
    emailSet.add(student.email.trim().toLowerCase());
  }

  for (const req of joinRequests) {
    if (!req || req.status !== 'approved') continue;
    if (classId && req.classId && req.classId !== classId) continue;

    const reqUid = (req.studentUid || '').trim();
    const reqStuId = (req.studentId || '').trim();
    const reqEmail = (req.studentEmail || '').trim().toLowerCase();

    const matchesStudent =
      (reqUid && idSet.has(reqUid)) ||
      (reqStuId && idSet.has(reqStuId)) ||
      (reqEmail && emailSet.has(reqEmail));

    if (matchesStudent) {
      if (reqUid) idSet.add(reqUid);
      if (reqStuId) idSet.add(reqStuId);
      if (reqEmail) emailSet.add(reqEmail);
    }
  }

  return { idSet, emailSet };
}

/**
 * Determines whether a homework assignment is applicable (assigned) to a specific student in a class.
 * - Excludes draft and archived assignments.
 * - Requires the assignment to be assigned to the given classId.
 * - If the assignment specifies target studentIds (custom student targeting), only counts it if
 *   the student is in that target list.
 */
export function isHomeworkAssignedToStudentInClass(
  assignment: Assignment,
  classId: string,
  studentIdSet: Set<string>
): boolean {
  if (!assignment || !classId) return false;

  // Draft or archived assignments are not active/applicable to students
  if (assignment.status !== 'published' && assignment.status !== 'closed') {
    return false;
  }

  // Must belong to the target class
  const assignedClassIds = Array.isArray(assignment.classIds)
    ? assignment.classIds
    : assignment.classId
    ? [assignment.classId]
    : [];
  const belongsToClass =
    assignment.classId === classId || assignedClassIds.includes(classId);
  if (!belongsToClass) return false;

  // Check per-student targeting (if teacher assigned to specific students only)
  const targetStudentIds = Array.isArray(assignment.studentIds)
    ? assignment.studentIds.filter(Boolean)
    : Array.isArray((assignment as any).assignedStudentIds)
    ? (assignment as any).assignedStudentIds.filter(Boolean)
    : [];

  if (targetStudentIds.length > 0) {
    const isTargeted = targetStudentIds.some((tid: string) => studentIdSet.has(tid));
    if (!isTargeted) return false;
  }

  return true;
}

/**
 * Checks whether a submission record represents a valid, persisted completed homework submission
 * (as opposed to a failed upload, invalid empty record, or unsubmitted draft).
 */
export function isValidCompletedHomeworkSubmission(
  submission: HomeworkSubmission | undefined | null
): boolean {
  if (!submission) return false;

  const rawStatus = String(submission.status || '').toLowerCase();
  // Failed or draft/in-progress submissions are NOT completed
  if (
    rawStatus === 'failed' ||
    rawStatus === 'error' ||
    rawStatus === 'draft' ||
    rawStatus === 'in_progress'
  ) {
    return false;
  }

  // Must be 'submitted', 'graded', or 'late'
  if (
    rawStatus !== 'submitted' &&
    rawStatus !== 'graded' &&
    rawStatus !== 'late'
  ) {
    return false;
  }

  // Must have a valid submission timestamp
  if (!submission.submittedAt || Number.isNaN(new Date(submission.submittedAt).getTime())) {
    return false;
  }

  // Must contain either non-empty content or at least one valid attachment
  const hasContent = Boolean(submission.content && submission.content.trim().length > 0);
  const hasAttachments =
    Array.isArray(submission.attachments) && submission.attachments.length > 0;

  return hasContent || hasAttachments;
}

/**
 * Checks if a submission record is an unsubmitted in-progress draft.
 */
export function isInProgressHomeworkSubmission(
  submission: HomeworkSubmission | undefined | null
): boolean {
  if (!submission) return false;
  const rawStatus = String(submission.status || '').toLowerCase();
  return rawStatus === 'in_progress' || rawStatus === 'draft';
}

/**
 * Determines whether a completed homework submission was submitted after the assignment deadline.
 */
export function isHomeworkSubmissionLate(
  submission: HomeworkSubmission,
  assignment: Assignment
): boolean {
  if (submission.isLate === true || submission.status === 'late') {
    return true;
  }
  const deadlineStr = assignment.deadline || assignment.dueDate;
  if (!deadlineStr || !submission.submittedAt) return false;

  const deadlineMs = new Date(deadlineStr).getTime();
  const submittedMs = new Date(submission.submittedAt).getTime();
  if (Number.isNaN(deadlineMs) || Number.isNaN(submittedMs)) return false;

  return submittedMs > deadlineMs;
}

/**
 * Matches and deduplicates all submission records for a specific (student, assignment, class).
 * - Strictly excludes submissions from other students or other classes.
 * - Ignores failed submissions.
 * - If multiple valid submissions exist for the same homework, returns the latest valid completed submission
 *   so duplicate records never inflate completion counts.
 */
export function resolveStudentHomeworkSubmission(
  assignment: Assignment,
  classId: string,
  studentIdSet: Set<string>,
  studentEmailSet: Set<string>,
  allSubmissions: HomeworkSubmission[]
): {
  completedSubmission?: HomeworkSubmission;
  inProgressSubmission?: HomeworkSubmission;
} {
  const completedCandidates: HomeworkSubmission[] = [];
  const inProgressCandidates: HomeworkSubmission[] = [];
  const assignmentClassIds = new Set<string>([
    ...(Array.isArray(assignment.classIds) ? assignment.classIds : []),
    ...(assignment.classId ? [assignment.classId] : []),
  ]);

  for (const sub of allSubmissions) {
    if (!sub || sub.assignmentId !== assignment.id) continue;

    // If submission explicitly specifies a classId, ensure it belongs to this class
    // or another class on the same multi-class assignment (student identity is still strictly matched below)
    const subClassId = (sub.classId || '').trim();
    if (
      subClassId !== '' &&
      subClassId !== classId &&
      !(assignmentClassIds.has(classId) && assignmentClassIds.has(subClassId))
    ) {
      continue;
    }

    // Match student identity strictly
    const subStuId = (sub.studentId || '').trim();
    const subStuUid = (sub.studentUid || '').trim();
    const subUserId = (sub.userId || '').trim();
    const subEmail = (sub.studentEmail || '').trim().toLowerCase();

    const matchesStudent =
      (subStuId && studentIdSet.has(subStuId)) ||
      (subStuUid && studentIdSet.has(subStuUid)) ||
      (subUserId && studentIdSet.has(subUserId)) ||
      (subEmail && studentEmailSet.has(subEmail));

    if (!matchesStudent) continue;

    if (isValidCompletedHomeworkSubmission(sub)) {
      completedCandidates.push(sub);
    } else if (isInProgressHomeworkSubmission(sub)) {
      inProgressCandidates.push(sub);
    }
  }

  const getLatestTimestampMs = (s: HomeworkSubmission): number =>
    Math.max(
      new Date(s.submittedAt || 0).getTime() || 0,
      new Date(s.updatedAt || 0).getTime() || 0,
      new Date(s.gradedAt || 0).getTime() || 0,
      new Date(s.createdAt || 0).getTime() || 0
    );

  // Sort latest first so duplicate submission records resolve to the single most recent valid submission
  // On equal timestamps, prefer graded submissions over ungraded ones
  completedCandidates.sort((a, b) => {
    const timeDiff = getLatestTimestampMs(b) - getLatestTimestampMs(a);
    if (timeDiff !== 0) return timeDiff;
    const aGraded = a.status === 'graded' ? 1 : 0;
    const bGraded = b.status === 'graded' ? 1 : 0;
    return bGraded - aGraded;
  });

  inProgressCandidates.sort((a, b) => getLatestTimestampMs(b) - getLatestTimestampMs(a));

  return {
    completedSubmission: completedCandidates[0],
    inProgressSubmission: completedCandidates.length === 0 ? inProgressCandidates[0] : undefined
  };
}

/**
 * Computes the complete, real-data-driven Homework Completion Status for a student in a class.
 */
export function computeStudentHomeworkCompletion(params: {
  student: Student;
  classId: string;
  assignments: Assignment[];
  homeworkSubmissions: HomeworkSubmission[];
  joinRequests?: ClassJoinRequest[];
}): StudentHomeworkCompletionSummary {
  const {
    student,
    classId,
    assignments = [],
    homeworkSubmissions = [],
    joinRequests = []
  } = params;

  const { idSet, emailSet } = buildStudentIdentityAliases(student, joinRequests, classId);

  // Filter assignments applicable to this student in this class
  const applicableAssignments = assignments.filter(asg =>
    isHomeworkAssignedToStudentInClass(asg, classId, idSet)
  );

  const items: StudentHomeworkItemDetail[] = [];
  let completedHomeworkCount = 0;
  let inProgressHomeworkCount = 0;
  let lateHomeworkCount = 0;
  let awaitingGradingCount = 0;
  let gradedHomeworkCount = 0;

  let totalNormalizedGrade = 0;
  let gradedScoreCount = 0;

  for (const asg of applicableAssignments) {
    const { completedSubmission, inProgressSubmission } = resolveStudentHomeworkSubmission(
      asg,
      classId,
      idSet,
      emailSet,
      homeworkSubmissions
    );

    const maxPoints = asg.totalPoints && asg.totalPoints > 0 ? asg.totalPoints : 10;

    if (completedSubmission) {
      completedHomeworkCount++;
      const isLate = isHomeworkSubmissionLate(completedSubmission, asg);
      if (isLate) {
        lateHomeworkCount++;
      }

      const isGraded =
        completedSubmission.status === 'graded' &&
        typeof completedSubmission.grade === 'number' &&
        Number.isFinite(completedSubmission.grade);

      if (isGraded) {
        gradedHomeworkCount++;
        const normalized10 = (Number(completedSubmission.grade) / maxPoints) * 10;
        totalNormalizedGrade += normalized10;
        gradedScoreCount++;
      } else {
        awaitingGradingCount++;
      }

      const submissionState: HomeworkSubmissionGradingState = isGraded
        ? 'graded'
        : 'submitted_ungraded';

      const submissionStateLabel = isGraded
        ? `Đã chấm (${completedSubmission.grade}/${maxPoints})`
        : 'Đã nộp — Chờ chấm';

      const completionBadgeLabel = isLate
        ? 'Hoàn thành (Nộp muộn)'
        : 'Hoàn thành';

      items.push({
        assignment: asg,
        submission: completedSubmission,
        isCompleted: true,
        isInProgress: false,
        isLate,
        isGraded,
        grade: isGraded ? completedSubmission.grade : undefined,
        maxPoints,
        submissionState,
        submissionStateLabel,
        completionBadgeLabel
      });
    } else if (inProgressSubmission) {
      inProgressHomeworkCount++;
      items.push({
        assignment: asg,
        submission: inProgressSubmission,
        isCompleted: false,
        isInProgress: true,
        isLate: false,
        isGraded: false,
        grade: undefined,
        maxPoints,
        submissionState: 'in_progress',
        submissionStateLabel: 'Đang làm (Lưu nháp)',
        completionBadgeLabel: 'Đang làm'
      });
    } else {
      items.push({
        assignment: asg,
        submission: undefined,
        isCompleted: false,
        isInProgress: false,
        isLate: false,
        isGraded: false,
        grade: undefined,
        maxPoints,
        submissionState: 'not_submitted',
        submissionStateLabel: 'Chưa nộp',
        completionBadgeLabel: 'Chưa hoàn thành'
      });
    }
  }

  const assignedHomeworkCount = applicableAssignments.length;
  const pendingHomeworkCount = Math.max(0, assignedHomeworkCount - completedHomeworkCount);

  const completionPercentage =
    assignedHomeworkCount > 0
      ? Math.round((completedHomeworkCount / assignedHomeworkCount) * 100)
      : null;

  const completionPercentageDisplay =
    completionPercentage !== null ? `${completionPercentage}%` : 'Chưa giao bài tập';

  let status: HomeworkCompletionStatusType;
  let statusLabel: string;
  let statusEnLabel: string;

  if (assignedHomeworkCount === 0) {
    status = 'no_homework_assigned';
    statusLabel = 'Chưa giao bài tập';
    statusEnLabel = 'No homework assigned';
  } else if (completedHomeworkCount === assignedHomeworkCount) {
    status = 'completed';
    statusLabel = 'Hoàn thành';
    statusEnLabel = 'Completed';
  } else if (completedHomeworkCount > 0) {
    status = 'incomplete';
    statusLabel = 'Chưa hoàn thành';
    statusEnLabel = 'Incomplete';
  } else if (inProgressHomeworkCount > 0) {
    status = 'in_progress';
    statusLabel = 'Đang làm';
    statusEnLabel = 'In Progress';
  } else {
    status = 'not_started';
    statusLabel = 'Chưa làm';
    statusEnLabel = 'Not Started';
  }

  const hasLateSubmissions = lateHomeworkCount > 0;
  const lateIndicatorLabel = hasLateSubmissions
    ? lateHomeworkCount === 1 && assignedHomeworkCount === 1
      ? 'Nộp muộn (Late)'
      : `${lateHomeworkCount} bài nộp muộn`
    : null;

  let gradingSummaryLabel = 'Chưa có bài nộp';
  if (assignedHomeworkCount === 0) {
    gradingSummaryLabel = 'Chưa giao bài tập';
  } else if (completedHomeworkCount > 0) {
    if (awaitingGradingCount > 0 && gradedHomeworkCount > 0) {
      gradingSummaryLabel = `${gradedHomeworkCount} đã chấm • ${awaitingGradingCount} chờ chấm`;
    } else if (awaitingGradingCount > 0) {
      gradingSummaryLabel = `Đã nộp — Chờ chấm (${awaitingGradingCount} bài)`;
    } else {
      gradingSummaryLabel = `Đã chấm (${gradedHomeworkCount}/${completedHomeworkCount} bài)`;
    }
  }

  const averageHomeworkGrade =
    gradedScoreCount > 0
      ? Math.round((totalNormalizedGrade / gradedScoreCount) * 10) / 10
      : null;

  return {
    studentId: student.id,
    studentName: student.fullName,
    classId,
    assignedHomeworkCount,
    completedHomeworkCount,
    inProgressHomeworkCount,
    pendingHomeworkCount,
    lateHomeworkCount,
    awaitingGradingCount,
    gradedHomeworkCount,
    completionPercentage,
    completionPercentageDisplay,
    status,
    statusLabel,
    statusEnLabel,
    hasLateSubmissions,
    lateIndicatorLabel,
    gradingSummaryLabel,
    averageHomeworkGrade,
    items
  };
}

/**
 * Counts how many distinct enrolled students in a class have completed a specific homework assignment.
 */
export function countClassHomeworkCompletionsForAssignment(params: {
  assignment: Assignment;
  classId: string;
  enrolledStudents: Student[];
  homeworkSubmissions: HomeworkSubmission[];
  joinRequests?: ClassJoinRequest[];
}): {
  assignedStudentCount: number;
  completedStudentCount: number;
  awaitingGradingCount: number;
  gradedCount: number;
  lateCount: number;
} {
  const {
    assignment,
    classId,
    enrolledStudents,
    homeworkSubmissions,
    joinRequests = []
  } = params;

  let assignedStudentCount = 0;
  let completedStudentCount = 0;
  let awaitingGradingCount = 0;
  let gradedCount = 0;
  let lateCount = 0;

  for (const stu of enrolledStudents) {
    const { idSet, emailSet } = buildStudentIdentityAliases(stu, joinRequests, classId);
    if (!isHomeworkAssignedToStudentInClass(assignment, classId, idSet)) {
      continue;
    }
    assignedStudentCount++;

    const { completedSubmission } = resolveStudentHomeworkSubmission(
      assignment,
      classId,
      idSet,
      emailSet,
      homeworkSubmissions
    );

    if (completedSubmission) {
      completedStudentCount++;
      if (isHomeworkSubmissionLate(completedSubmission, assignment)) {
        lateCount++;
      }
      if (
        completedSubmission.status === 'graded' &&
        typeof completedSubmission.grade === 'number' &&
        Number.isFinite(completedSubmission.grade)
      ) {
        gradedCount++;
      } else {
        awaitingGradingCount++;
      }
    }
  }

  return {
    assignedStudentCount,
    completedStudentCount,
    awaitingGradingCount,
    gradedCount,
    lateCount
  };
}
