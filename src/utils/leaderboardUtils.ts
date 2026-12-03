import {
  ClassJoinRequest,
  ClassRoom,
  ExamAttempt,
  ExamLeaderboardEntry,
  Examination,
  LeaderboardVisibilityMode,
  Student,
  UserRole,
} from '../types';
import { getAttemptScoringPolicy } from './examAttempts';

/**
 * Formats completion time in seconds into human-readable Vietnamese string (e.g. "12p 35s" or "01g 05p 10s")
 */
export function formatCompletionTime(seconds: number): string {
  const safeSec = Math.max(0, Math.round(Number(seconds) || 0));
  if (safeSec === 0) return '0s';
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;

  if (hrs > 0) {
    return `${hrs}g ${String(mins).padStart(2, '0')}p ${String(secs).padStart(2, '0')}s`;
  }
  if (mins > 0) {
    return `${mins}p ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

/**
 * Formats completion time in seconds into clock format (MM:SS or HH:MM:SS)
 */
export function formatCompletionTimeClock(seconds: number): string {
  const safeSec = Math.max(0, Math.round(Number(seconds) || 0));
  const hrs = Math.floor(safeSec / 3600);
  const mins = Math.floor((safeSec % 3600) / 60);
  const secs = safeSec % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Authoritatively calculates completion time in seconds from startTime and submitTime
 */
export function calculateCompletionTimeSeconds(
  attempt: Partial<ExamAttempt>,
  examDurationMinutes?: number
): number {
  const maxAllowedSeconds = Math.max(60, (Number(examDurationMinutes) || 180) * 60);

  if (
    typeof attempt.completionTimeSeconds === 'number' &&
    Number.isFinite(attempt.completionTimeSeconds) &&
    attempt.completionTimeSeconds > 0
  ) {
    return Math.min(maxAllowedSeconds, Math.max(1, Math.round(attempt.completionTimeSeconds)));
  }

  const startStr = attempt.startTime || attempt.createdAt;
  const submitStr = attempt.submitTime || attempt.submittedAt || attempt.updatedAt;

  if (startStr && submitStr) {
    const startMs = new Date(startStr).getTime();
    const submitMs = new Date(submitStr).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(submitMs) && submitMs >= startMs) {
      const diffSec = Math.round((submitMs - startMs) / 1000);
      return Math.min(maxAllowedSeconds, Math.max(1, diffSec));
    }
  }

  return Math.min(maxAllowedSeconds, 60);
}

/**
 * Checks whether an exam attempt is a valid, confirmed, graded submission eligible for official rankings.
 * Excludes in_progress, abandoned, or ungraded submissions.
 */
export function isValidLeaderboardAttempt(attempt: ExamAttempt | null | undefined): boolean {
  if (!attempt) return false;
  if (
    attempt.status !== 'submitted' &&
    attempt.status !== 'graded' &&
    attempt.status !== 'timeout'
  ) {
    return false;
  }
  // Exclude attempts where essay grading is still pending (unless status is explicitly 'graded')
  if (
    (attempt.gradingPending === true || attempt.hasPendingEssayGrading === true) &&
    attempt.status !== 'graded'
  ) {
    return false;
  }
  const numericScore =
    typeof attempt.score === 'number'
      ? attempt.score
      : typeof attempt.totalScore === 'number'
      ? attempt.totalScore
      : NaN;
  if (!Number.isFinite(numericScore) || numericScore < 0) {
    return false;
  }
  return true;
}

/**
 * Compares two valid exam attempts according to SmartExam's official ranking rules:
 * 1. Higher score ranks above lower score.
 * 2. Tie-breaker 1: Shorter completion time ranks higher.
 * 3. Tie-breaker 2: Earlier submission timestamp ranks higher.
 */
export function compareLeaderboardAttempts(
  a: { score: number; completionTimeSeconds: number; submitTimeMs: number },
  b: { score: number; completionTimeSeconds: number; submitTimeMs: number }
): number {
  const scoreDiff = Number(b.score.toFixed(4)) - Number(a.score.toFixed(4));
  if (Math.abs(scoreDiff) > 1e-6) {
    return scoreDiff > 0 ? 1 : -1;
  }
  if (a.completionTimeSeconds !== b.completionTimeSeconds) {
    return a.completionTimeSeconds - b.completionTimeSeconds;
  }
  if (a.submitTimeMs !== b.submitTimeMs) {
    return a.submitTimeMs - b.submitTimeMs;
  }
  return 0;
}

/**
 * Computes the official Exam Score Leaderboard from confirmed exam attempts.
 * - Filters out unsubmitted and ungraded attempts.
 * - Deduplicates multiple attempts per student (prevents duplicate records from network retries).
 * - Applies deterministic ranking and tie-breaking rules.
 */
export function computeExamLeaderboard(
  exam: Examination,
  attempts: ExamAttempt[],
  students: Student[] = [],
  classes: ClassRoom[] = []
): ExamLeaderboardEntry[] {
  if (!exam || !Array.isArray(attempts)) return [];

  // Deduplicate raw valid attempts by attempt ID so merged/retried records never inflate attemptCount
  const validById = new Map<string, ExamAttempt>();
  for (const att of attempts) {
    if (!att || att.examId !== exam.id || !isValidLeaderboardAttempt(att)) continue;
    const key = att.id || `anon_${validById.size}`;
    const prev = validById.get(key);
    if (!prev) {
      validById.set(key, att);
    } else {
      const prevMs =
        Date.parse(prev.gradedAt || prev.updatedAt || prev.submitTime || prev.submittedAt || prev.createdAt || '') || 0;
      const currMs =
        Date.parse(att.gradedAt || att.updatedAt || att.submitTime || att.submittedAt || att.createdAt || '') || 0;
      if (
        currMs > prevMs ||
        (currMs === prevMs && (att.serverPersisted === true || prev.serverPersisted !== true))
      ) {
        validById.set(key, att);
      }
    }
  }
  const examAttempts = Array.from(validById.values());

  const studentById = new Map<string, Student>();
  for (const s of students) {
    if (!s) continue;
    if (s.id) studentById.set(s.id, s);
    if (s.userId) studentById.set(s.userId, s);
    const cleanEmail = (s.email || '').trim().toLowerCase();
    if (cleanEmail) studentById.set(`email:${cleanEmail}`, s);
  }

  const classById = new Map<string, ClassRoom>();
  for (const c of classes) {
    if (c.id) classById.set(c.id, c);
  }

  const examClassIdSet = new Set<string>(
    Array.isArray(exam.classIds) && exam.classIds.length > 0
      ? exam.classIds
      : exam.classId
      ? [exam.classId]
      : []
  );

  // Group valid attempts by canonical student identity to prevent duplicate rows
  const scoringPolicy = getAttemptScoringPolicy(exam);
  const groupedByStudent = new Map<
    string,
    {
      bestAttempt: ExamAttempt;
      score: number;
      completionTimeSeconds: number;
      submitTimeMs: number;
      attemptCount: number;
    }
  >();

  for (const att of examAttempts) {
    const uidKey = (att.studentUid || '').trim();
    const stuKey = (att.studentId || '').trim();
    const userKey = (att.userId || '').trim();
    const emailKey = (att.studentEmail || '').trim().toLowerCase();
    const rawStudentId = uidKey || stuKey || userKey;
    if (!rawStudentId) continue;

    // Resolve canonical student key if linked in students collection
    const matchedStudent =
      (uidKey ? studentById.get(uidKey) : undefined) ||
      (stuKey ? studentById.get(stuKey) : undefined) ||
      (userKey ? studentById.get(userKey) : undefined) ||
      (emailKey ? studentById.get(`email:${emailKey}`) : undefined);
    const canonicalStudentKey = matchedStudent?.id || rawStudentId;

    const score = Number(
      (typeof att.score === 'number' ? att.score : att.totalScore || 0).toFixed(2)
    );
    const completionTimeSeconds = calculateCompletionTimeSeconds(att, exam.durationMinutes);
    const submitTimeStr = att.submitTime || att.submittedAt || att.updatedAt || att.createdAt;
    const submitTimeMs = new Date(submitTimeStr).getTime() || 0;

    const existing = groupedByStudent.get(canonicalStudentKey);
    if (!existing) {
      groupedByStudent.set(canonicalStudentKey, {
        bestAttempt: att,
        score,
        completionTimeSeconds,
        submitTimeMs,
        attemptCount: 1,
      });
    } else {
      existing.attemptCount += 1;
      const shouldReplace =
        scoringPolicy === 'latest'
          ? submitTimeMs > existing.submitTimeMs ||
            (submitTimeMs === existing.submitTimeMs &&
              (att.attemptNumber || 0) >= (existing.bestAttempt.attemptNumber || 0))
          : compareLeaderboardAttempts(
              { score, completionTimeSeconds, submitTimeMs },
              {
                score: existing.score,
                completionTimeSeconds: existing.completionTimeSeconds,
                submitTimeMs: existing.submitTimeMs,
              }
            ) < 0;

      if (shouldReplace) {
        existing.bestAttempt = att;
        existing.score = score;
        existing.completionTimeSeconds = completionTimeSeconds;
        existing.submitTimeMs = submitTimeMs;
      }
    }
  }

  // Build unranked entry list
  const rawEntries: Array<{
    entry: Omit<ExamLeaderboardEntry, 'rank' | 'isTied'>;
    submitTimeMs: number;
  }> = [];

  for (const [canonicalStudentKey, info] of groupedByStudent.entries()) {
    const { bestAttempt, score, completionTimeSeconds, submitTimeMs, attemptCount } = info;
    const stu =
      studentById.get(canonicalStudentKey) ||
      studentById.get(bestAttempt.studentId) ||
      (bestAttempt.studentUid ? studentById.get(bestAttempt.studentUid) : undefined);

    // Resolve student's class within this exam
    let resolvedClassId = bestAttempt.classId || '';
    if (!resolvedClassId && stu) {
      const stuClasses =
        Array.isArray(stu.classIds) && stu.classIds.length > 0
          ? stu.classIds
          : stu.classId
          ? [stu.classId]
          : [];
      resolvedClassId =
        stuClasses.find(cid => examClassIdSet.has(cid)) || stuClasses[0] || '';
    }
    if (!resolvedClassId) {
      // Check classes whose studentIds contain canonicalStudentKey
      const matchingCls = classes.find(
        c =>
          c.studentIds?.includes(canonicalStudentKey) ||
          c.studentIds?.includes(bestAttempt.studentId)
      );
      if (matchingCls) {
        resolvedClassId = matchingCls.id;
      } else if (exam.classIds?.length === 1) {
        resolvedClassId = exam.classIds[0];
      }
    }

    const clsObj = resolvedClassId ? classById.get(resolvedClassId) : undefined;
    const resolvedClassName =
      bestAttempt.className ||
      clsObj?.name ||
      (exam.classNames && exam.classNames.length === 1 ? exam.classNames[0] : 'Lớp học');

    const maxScore =
      bestAttempt.maxScore && bestAttempt.maxScore > 0
        ? bestAttempt.maxScore
        : exam.totalPoints && exam.totalPoints > 0
        ? exam.totalPoints
        : 10;

    const percentage =
      typeof bestAttempt.percentage === 'number'
        ? bestAttempt.percentage
        : Math.round((score / maxScore) * 100);

    const submitTimeIso =
      bestAttempt.submitTime ||
      bestAttempt.submittedAt ||
      bestAttempt.updatedAt ||
      bestAttempt.createdAt;

    rawEntries.push({
      submitTimeMs,
      entry: {
        attemptId: bestAttempt.id,
        examId: exam.id,
        studentId: stu?.id || bestAttempt.studentId,
        studentUid: stu?.userId || bestAttempt.studentUid || bestAttempt.studentId,
        studentName:
          stu?.fullName && stu.fullName !== 'Học sinh'
            ? stu.fullName
            : bestAttempt.studentName || 'Học sinh',
        studentCode:
          bestAttempt.studentCode ||
          stu?.studentCode ||
          `HS-${canonicalStudentKey.slice(0, 6).toUpperCase()}`,
        studentEmail: stu?.email || bestAttempt.studentEmail,
        avatarUrl: bestAttempt.avatarUrl,
        classId: resolvedClassId,
        className: resolvedClassName,
        score,
        maxScore,
        percentage,
        passed:
          typeof bestAttempt.passed === 'boolean'
            ? bestAttempt.passed
            : typeof exam.passingScore === 'number' && Number.isFinite(exam.passingScore)
            ? score >= exam.passingScore
            : percentage >= 50,
        completionTimeSeconds,
        formattedCompletionTime: formatCompletionTime(completionTimeSeconds),
        startTime: bestAttempt.startTime || bestAttempt.createdAt,
        submitTime: submitTimeIso,
        status:
          bestAttempt.status === 'timeout'
            ? 'timeout'
            : bestAttempt.status === 'graded'
            ? 'graded'
            : 'submitted',
        attemptCount,
      },
    });
  }

  // Sort deterministically
  rawEntries.sort((a, b) =>
    compareLeaderboardAttempts(
      {
        score: a.entry.score,
        completionTimeSeconds: a.entry.completionTimeSeconds,
        submitTimeMs: a.submitTimeMs,
      },
      {
        score: b.entry.score,
        completionTimeSeconds: b.entry.completionTimeSeconds,
        submitTimeMs: b.submitTimeMs,
      }
    )
  );

  // Assign competition ranks (1, 2, 2, 4...) when score, completion time, and submitTime (to second) are identical
  const rankedEntries: ExamLeaderboardEntry[] = [];
  for (let i = 0; i < rawEntries.length; i++) {
    const curr = rawEntries[i];
    let rank = i + 1;
    let isTied = false;

    if (i > 0) {
      const prev = rawEntries[i - 1];
      const sameScore = Math.abs(curr.entry.score - prev.entry.score) <= 1e-6;
      const sameDuration =
        curr.entry.completionTimeSeconds === prev.entry.completionTimeSeconds;
      const sameSubmitSec =
        Math.floor(curr.submitTimeMs / 1000) === Math.floor(prev.submitTimeMs / 1000);

      if (sameScore && sameDuration && sameSubmitSec) {
        rank = rankedEntries[i - 1].rank;
        isTied = true;
        rankedEntries[i - 1].isTied = true;
      }
    }

    rankedEntries.push({
      ...curr.entry,
      rank,
      isTied,
    });
  }

  return rankedEntries;
}

/**
 * Resolves the effective leaderboard visibility mode and whether students can currently view rankings.
 */
export function resolveLeaderboardVisibilityStatus(
  exam: Examination,
  nowMs: number = Date.now()
): {
  mode: LeaderboardVisibilityMode;
  isVisibleToStudents: boolean;
  statusLabel: string;
  reasonMessage: string;
} {
  const mode: LeaderboardVisibilityMode =
    exam.leaderboardVisibility ||
    (exam.resultReleaseMode === 'after_exam_ends'
      ? 'after_exam_ends'
      : exam.resultReleaseMode === 'manual_publish'
      ? 'manual_publish'
      : 'immediate');

  // If teacher explicitly published results manually, override and show
  if (exam.resultsPublished === true) {
    return {
      mode,
      isVisibleToStudents: true,
      statusLabel: 'Đã công bố bảng xếp hạng',
      reasonMessage: 'Giáo viên đã chính thức công bố kết quả và bảng xếp hạng kỳ thi.',
    };
  }

  if (mode === 'manual_publish') {
    return {
      mode,
      isVisibleToStudents: false,
      statusLabel: 'Chờ giáo viên công bố',
      reasonMessage:
        'Giáo viên cấu hình chỉ hiển thị bảng xếp hạng sau khi công bố kết quả chính thức.',
    };
  }

  if (mode === 'after_exam_ends') {
    const deadlineStr = exam.endTime || exam.deadline || exam.dueDate;
    const deadlineMs = deadlineStr ? new Date(deadlineStr).getTime() : NaN;
    const examEnded =
      exam.status === 'completed' ||
      exam.status === 'closed' ||
      (Number.isFinite(deadlineMs) && nowMs >= deadlineMs);

    if (examEnded) {
      return {
        mode,
        isVisibleToStudents: true,
        statusLabel: 'Đã mở sau khi kỳ thi kết thúc',
        reasonMessage: 'Kỳ thi đã kết thúc, bảng xếp hạng đã được mở cho tất cả thí sinh.',
      };
    }

    return {
      mode,
      isVisibleToStudents: false,
      statusLabel: 'Mở sau khi kết thúc kỳ thi',
      reasonMessage: deadlineStr
        ? `Bảng xếp hạng sẽ tự động mở sau khi kỳ thi kết thúc (${new Date(deadlineStr).toLocaleString('vi-VN')}).`
        : 'Bảng xếp hạng sẽ được mở sau khi kỳ thi kết thúc.',
    };
  }

  // Default: 'immediate'
  if (exam.resultsPublished === false) {
    return {
      mode,
      isVisibleToStudents: false,
      statusLabel: 'Đang tạm ẩn bởi giáo viên',
      reasonMessage: 'Giáo viên đang tạm khóa hiển thị bảng xếp hạng cho kỳ thi này.',
    };
  }

  return {
    mode: 'immediate',
    isVisibleToStudents: true,
    statusLabel: 'Công bố ngay sau khi nộp bài',
    reasonMessage: 'Bảng xếp hạng được cập nhật tự động ngay sau khi thí sinh hoàn thành bài thi.',
  };
}

/**
 * Checks whether a user has permission to access an exam's leaderboard.
 */
export function canUserAccessExamLeaderboard(params: {
  exam: Examination;
  userUid: string;
  userRole: UserRole;
  student?: Student | null;
  enrolledClassIds?: string[];
  attempts?: ExamAttempt[];
}): { allowed: boolean; reason?: string } {
  const { exam, userUid, userRole, student, enrolledClassIds = [], attempts = [] } = params;

  if (!exam || !userUid) {
    return { allowed: false, reason: 'Vui lòng đăng nhập để xem bảng xếp hạng.' };
  }

  if (userRole === 'admin' || userRole === 'teacher') {
    return { allowed: true };
  }

  // Student check: must belong to an assigned class or be an assigned student
  const studentClassSet = new Set<string>([
    ...enrolledClassIds,
    ...(student?.classIds || []),
    ...(student?.classId ? [student.classId] : []),
  ]);

  const examClassIds =
    Array.isArray(exam.classIds) && exam.classIds.length > 0
      ? exam.classIds
      : exam.classId
      ? [exam.classId]
      : [];

  const isInExamClass = examClassIds.some(cid => studentClassSet.has(cid));
  const isDirectStudent =
    exam.studentIds?.includes(userUid) ||
    (student?.id ? exam.studentIds?.includes(student.id) : false);
  const hasSubmittedAttempt = attempts.some(
    a =>
      a.examId === exam.id &&
      (a.studentId === userUid ||
        a.studentUid === userUid ||
        a.userId === userUid ||
        (student?.id && (a.studentId === student.id || a.studentUid === student.id)))
  );

  if (!isInExamClass && !isDirectStudent && !hasSubmittedAttempt) {
    return {
      allowed: false,
      reason: 'Bạn không thuộc danh sách lớp tham gia kỳ thi này.',
    };
  }

  const vis = resolveLeaderboardVisibilityStatus(exam);
  if (!vis.isVisibleToStudents) {
    return {
      allowed: false,
      reason: vis.reasonMessage,
    };
  }

  return { allowed: true };
}

/**
 * Checks whether a user is authorized to view and send messages in a class's chat.
 */
export function canUserAccessClassChat(params: {
  classRoom: ClassRoom | null | undefined;
  userUid: string;
  userRole: UserRole;
  student?: Student | null;
  enrolledClassIds?: string[];
  joinRequests?: ClassJoinRequest[];
}): { allowed: boolean; canModerate: boolean; reason?: string } {
  const {
    classRoom,
    userUid,
    userRole,
    student,
    enrolledClassIds = [],
    joinRequests = [],
  } = params;

  if (!classRoom || !userUid) {
    return {
      allowed: false,
      canModerate: false,
      reason: 'Không tìm thấy thông tin lớp học hoặc phiên đăng nhập.',
    };
  }

  if (userRole === 'admin') {
    return { allowed: true, canModerate: true };
  }

  if (userRole === 'teacher') {
    // Teacher managing the class can view, post, and delete inappropriate messages
    const isOwner = !classRoom.teacherId || classRoom.teacherId === userUid;
    return {
      allowed: isOwner,
      canModerate: isOwner,
      reason: isOwner
        ? undefined
        : 'Bạn không phải là giáo viên phụ trách lớp học này.',
    };
  }

  // Student membership verification
  const studentIdsInClass = new Set<string>(classRoom.studentIds || []);
  const isInClassStudentIds =
    studentIdsInClass.has(userUid) ||
    Boolean(student?.id && studentIdsInClass.has(student.id));

  const isInStudentProfile =
    enrolledClassIds.includes(classRoom.id) ||
    Boolean(student?.classIds?.includes(classRoom.id)) ||
    student?.classId === classRoom.id;

  const hasApprovedRequest = joinRequests.some(
    r =>
      r.classId === classRoom.id &&
      r.status === 'approved' &&
      (r.studentUid === userUid ||
        r.studentId === userUid ||
        (student?.id && (r.studentUid === student.id || r.studentId === student.id)))
  );

  if (isInClassStudentIds || isInStudentProfile || hasApprovedRequest) {
    return {
      allowed: true,
      canModerate: false,
    };
  }

  return {
    allowed: false,
    canModerate: false,
    reason: 'Bạn chưa phải là thành viên chính thức của lớp học này.',
  };
}
