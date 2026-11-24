import {
  Assignment,
  ClassJoinRequest,
  ClassRoom,
  ExamAttempt,
  Examination,
  HomeworkSubmission,
  Student,
  Subject,
} from '../types';
import { isValidLeaderboardAttempt } from './leaderboardUtils';
import { isCompletedAttemptStatus, selectOfficialAttempt } from './examAttempts';

/**
 * Checks whether a student record is a seeded demo/sample student.
 */
export function isSampleStudentRecord(student: Partial<Student> | null | undefined): boolean {
  if (!student) return false;
  if (student.isSample === true) return true;
  const id = String(student.id || '');
  if (id.startsWith('stu_sample_')) return true;
  return false;
}

/**
 * Checks whether a class record is one of the seeded demo/sample classes.
 */
export function isSampleClassRecord(cls: Partial<ClassRoom> | null | undefined): boolean {
  if (!cls) return false;
  if ((cls as any).isSample === true) return true;
  const id = String(cls.id || '');
  return (
    id.startsWith('cls_10A1_') ||
    id.startsWith('cls_10A2_') ||
    id.startsWith('cls_11B1_')
  );
}

/**
 * Checks whether a student status represents an active student.
 * Excludes deleted, inactive, suspended, removed, pending, or rejected records.
 */
export function isActiveStudentStatus(status: string | undefined | null): boolean {
  if (!status) return true;
  const normalized = status.toLowerCase().trim();
  return (
    normalized !== 'inactive' &&
    normalized !== 'suspended' &&
    normalized !== 'deleted' &&
    normalized !== 'removed' &&
    normalized !== 'pending' &&
    normalized !== 'rejected'
  );
}

export interface DeduplicateStudentsOptions {
  onlyActive?: boolean;
  excludeSample?: boolean;
  nonStudentUids?: Iterable<string>;
  nonStudentEmails?: Iterable<string>;
}

/**
 * Deduplicates student records by canonical identity (`id`, `userId`, and normalized `email`).
 * Excludes teachers, admins, and (optionally) inactive or sample records.
 */
export function deduplicateStudents(
  students: Student[],
  options: DeduplicateStudentsOptions = {}
): Student[] {
  const {
    onlyActive = true,
    excludeSample = false,
    nonStudentUids = [],
    nonStudentEmails = [],
  } = options;

  const excludedUidSet = new Set<string>(
    Array.from(nonStudentUids)
      .map(u => String(u || '').trim())
      .filter(Boolean)
  );
  const excludedEmailSet = new Set<string>(
    Array.from(nonStudentEmails)
      .map(e => String(e || '').trim().toLowerCase())
      .filter(Boolean)
  );

  // Maps from id, userId, and email -> canonical index in result list
  const canonicalList: Student[] = [];
  const keyToIndex = new Map<string, number>();

  for (const raw of students) {
    if (!raw) continue;

    // Exclude records explicitly marked as teacher or admin role
    const rawRole = String((raw as any).role || '').toLowerCase().trim();
    if (rawRole === 'teacher' || rawRole === 'admin') {
      continue;
    }

    const id = String(raw.id || '').trim();
    const userId = String(raw.userId || '').trim();
    const email = String(raw.email || '').trim().toLowerCase();

    if (!id && !userId) continue;

    // Exclude known teacher/admin UIDs or emails
    if (
      (id && excludedUidSet.has(id)) ||
      (userId && excludedUidSet.has(userId)) ||
      (email && excludedEmailSet.has(email))
    ) {
      continue;
    }

    // Exclude inactive/deleted/suspended students when onlyActive is true
    if (onlyActive && !isActiveStudentStatus(raw.status)) {
      continue;
    }

    // Exclude sample students when excludeSample is true
    if (excludeSample && isSampleStudentRecord(raw)) {
      continue;
    }

    const candidateKeys: string[] = [];
    if (id) candidateKeys.push(`id:${id}`);
    if (userId) candidateKeys.push(`id:${userId}`);
    if (email) candidateKeys.push(`email:${email}`);

    let matchedIdx: number | undefined;
    for (const k of candidateKeys) {
      const idx = keyToIndex.get(k);
      if (idx !== undefined) {
        matchedIdx = idx;
        break;
      }
    }

    if (matchedIdx === undefined) {
      const mergedClassIds = Array.from(
        new Set([
          ...(Array.isArray(raw.classIds) ? raw.classIds : []),
          ...(raw.classId ? [raw.classId] : []),
        ].filter(Boolean))
      );
      const normalizedStudent: Student = {
        ...raw,
        id: id || userId,
        userId: userId || (id && !id.startsWith('stu_') ? id : raw.userId),
        classIds: mergedClassIds,
      };
      const newIdx = canonicalList.length;
      canonicalList.push(normalizedStudent);
      for (const k of candidateKeys) {
        keyToIndex.set(k, newIdx);
      }
    } else {
      // Merge duplicate student records into a single canonical entry
      const existing = canonicalList[matchedIdx];
      const mergedClassIds = Array.from(
        new Set([
          ...(existing.classIds || []),
          ...(existing.classId ? [existing.classId] : []),
          ...(raw.classIds || []),
          ...(raw.classId ? [raw.classId] : []),
        ].filter(Boolean))
      );

      // Prefer a real name over generic 'Học sinh'
      const bestFullName =
        existing.fullName && existing.fullName !== 'Học sinh'
          ? existing.fullName
          : raw.fullName || existing.fullName || 'Học sinh';

      // Prefer non-synthetic id or keep primary id while preserving userId link
      const bestUserId =
        existing.userId ||
        userId ||
        (!existing.id.startsWith('stu_') ? existing.id : !id.startsWith('stu_') ? id : undefined);

      canonicalList[matchedIdx] = {
        ...existing,
        fullName: bestFullName,
        email: existing.email || raw.email || '',
        studentCode: existing.studentCode || raw.studentCode || '',
        userId: bestUserId,
        classIds: mergedClassIds,
      };

      for (const k of candidateKeys) {
        keyToIndex.set(k, matchedIdx);
      }
    }
  }

  return canonicalList;
}

/**
 * Builds a lookup function that resolves any student identifier (student.id, student.userId, email)
 * to the canonical Student record from a deduplicated student list.
 */
export function buildStudentIdentityResolver(canonicalStudents: Student[]): {
  resolveStudent: (idOrUidOrEmail?: string | null) => Student | undefined;
  resolveCanonicalId: (idOrUidOrEmail?: string | null) => string;
} {
  const byKey = new Map<string, Student>();
  for (const s of canonicalStudents) {
    if (s.id) byKey.set(s.id, s);
    if (s.userId) byKey.set(s.userId, s);
    if (s.email) byKey.set(s.email.trim().toLowerCase(), s);
  }

  const resolveStudent = (idOrUidOrEmail?: string | null): Student | undefined => {
    if (!idOrUidOrEmail) return undefined;
    const trimmed = String(idOrUidOrEmail).trim();
    if (!trimmed) return undefined;
    return byKey.get(trimmed) || byKey.get(trimmed.toLowerCase());
  };

  const resolveCanonicalId = (idOrUidOrEmail?: string | null): string => {
    if (!idOrUidOrEmail) return '';
    const trimmed = String(idOrUidOrEmail).trim();
    const stu = resolveStudent(trimmed);
    return stu ? stu.id : trimmed;
  };

  return { resolveStudent, resolveCanonicalId };
}

export interface GetCanonicalClassStudentsOptions {
  onlyActive?: boolean;
  excludeSampleIfRealClass?: boolean;
  nonStudentUids?: Iterable<string>;
  nonStudentEmails?: Iterable<string>;
}

/**
 * Returns the exact, deduplicated list of active students enrolled in a specific class.
 * - Matches via `cls.studentIds`, `student.classIds`, `student.classId`, and approved `joinRequests`.
 * - Deduplicates dual IDs (`student.id` vs `student.userId` vs `email`) so one student is NEVER counted twice.
 * - Excludes teachers, admins, inactive/deleted students, pending/rejected join requests, and unrelated students.
 * - Excludes demo/sample students from real classes.
 */
export function getCanonicalClassStudents(
  cls: ClassRoom | null | undefined,
  allStudents: Student[],
  joinRequests: ClassJoinRequest[] = [],
  options: GetCanonicalClassStudentsOptions = {}
): Student[] {
  if (!cls || !cls.id) return [];

  const {
    onlyActive = true,
    excludeSampleIfRealClass = true,
    nonStudentUids = [],
    nonStudentEmails = [],
  } = options;

  const excludedUids = new Set<string>([
    ...(cls.teacherId ? [cls.teacherId] : []),
    ...Array.from(nonStudentUids).map(u => String(u || '').trim()),
  ].filter(Boolean));

  const excludedEmails = new Set<string>(
    Array.from(nonStudentEmails)
      .map(e => String(e || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const isRealClass = !isSampleClassRecord(cls);
  const excludeSample = excludeSampleIfRealClass && isRealClass;

  // Approved join requests strictly for this class
  const approvedReqsForClass = joinRequests.filter(
    r => r && r.classId === cls.id && r.status === 'approved'
  );

  // Rejected or pending join requests for this class (should not be synthesized as approved)
  const approvedUidSet = new Set<string>();
  const approvedEmailSet = new Set<string>();
  for (const req of approvedReqsForClass) {
    const uid = String(req.studentUid || req.studentId || '').trim();
    const email = String(req.studentEmail || '').trim().toLowerCase();
    if (uid && !excludedUids.has(uid)) approvedUidSet.add(uid);
    if (email && !excludedEmails.has(email)) approvedEmailSet.add(email);
  }

  const classMemberIdSet = new Set<string>(
    (cls.studentIds || [])
      .map(id => String(id || '').trim())
      .filter(id => Boolean(id) && !excludedUids.has(id))
  );

  // First deduplicate the input student pool so we have clean identities
  const cleanPool = deduplicateStudents(allStudents, {
    onlyActive,
    excludeSample,
    nonStudentUids: excludedUids,
    nonStudentEmails: excludedEmails,
  });

  // Also keep a set of inactive/deleted student IDs so we never synthesize an inactive student from cls.studentIds or joinRequests
  const inactiveIdentitySet = new Set<string>();
  if (onlyActive) {
    for (const s of allStudents) {
      if (s && !isActiveStudentStatus(s.status)) {
        if (s.id) inactiveIdentitySet.add(s.id.trim());
        if (s.userId) inactiveIdentitySet.add(s.userId.trim());
        if (s.email) inactiveIdentitySet.add(s.email.trim().toLowerCase());
      }
    }
  }

  const matchedStudents: Student[] = [];
  for (const s of cleanPool) {
    const sid = s.id?.trim() || '';
    const suid = s.userId?.trim() || '';
    const semail = s.email?.trim().toLowerCase() || '';

    const inClassStudentIds =
      (sid && classMemberIdSet.has(sid)) ||
      (suid && classMemberIdSet.has(suid));
    const inStudentClassIds =
      Boolean(s.classIds && s.classIds.includes(cls.id)) ||
      s.classId === cls.id;
    const inApprovedReqs =
      (sid && approvedUidSet.has(sid)) ||
      (suid && approvedUidSet.has(suid)) ||
      (semail && approvedEmailSet.has(semail));

    if (inClassStudentIds || inStudentClassIds || inApprovedReqs) {
      matchedStudents.push(s);
    }
  }

  // Synthesize any approved joinRequest student not yet present in `allStudents`
  for (const req of approvedReqsForClass) {
    const uid = String(req.studentUid || req.studentId || '').trim();
    const email = String(req.studentEmail || '').trim().toLowerCase();
    if (!uid && !email) continue;
    if (uid && (excludedUids.has(uid) || inactiveIdentitySet.has(uid))) continue;
    if (email && (excludedEmails.has(email) || inactiveIdentitySet.has(email))) continue;

    const alreadyMatched = matchedStudents.some(
      s =>
        (uid && (s.id === uid || s.userId === uid)) ||
        (email && s.email?.trim().toLowerCase() === email)
    );

    if (!alreadyMatched) {
      matchedStudents.push({
        id: uid || `stu_${email}`,
        userId: uid || undefined,
        teacherId: cls.teacherId,
        fullName: req.studentName || 'Học sinh',
        studentCode: `HS-${(uid || email).slice(0, 6).toUpperCase()}`,
        email: req.studentEmail || '',
        phone: '',
        dateOfBirth: '2010-01-01',
        gender: 'other',
        classIds: [cls.id],
        status: 'active',
        notes: '',
        averageScore: 0,
        examHistory: [],
        createdAt: req.requestedAt || new Date().toISOString(),
        updatedAt: req.approvedAt || req.requestedAt || new Date().toISOString(),
      });
    }
  }

  return deduplicateStudents(matchedStudents, {
    onlyActive,
    excludeSample,
    nonStudentUids: excludedUids,
    nonStudentEmails: excludedEmails,
  });
}

export interface ClassDashboardStatItem {
  id: string;
  name: string;
  code: string;
  grade: string;
  status: 'active' | 'archived';
  studentCount: number;
  students: Student[];
  examCount: number;
  assignmentCount: number;
  totalAssignedCount: number;
  submissionCount: number;
  completedExamsCount: number;
  pendingGradingCount: number;
  averageScore: number | null;
   numericAverageScore: number;
  passRate: number | null;
  hasGradedScores: boolean;
}

export interface DashboardActivityItem {
  id: string;
  type: 'exam_submission' | 'homework_submission' | 'exam_created' | 'assignment_created' | 'student_joined';
  title: string;
  subtitle: string;
  timestamp: string;
  timestampMs: number;
  badgeText?: string;
  badgeColor?: string;
}

export interface TeacherDashboardMetricsResult {
  totalStudents: number;
  activeStudentsCount: number;
  canonicalStudents: Student[];
  totalClasses: number;
  activeClassesCount: number;
  archivedClassesCount: number;
  totalSubjects: number;
  totalExams: number;
  publishedExamsCount: number;
  totalAssignments: number;
  publishedAssignmentsCount: number;
  totalSubmissions: number;
  completedExamsCount: number;
  completedHomeworkCount: number;
  pendingSubmissionsCount: number;
  gradedSubmissionsCount: number;
  averageScore: number | null;
  numericAverageScore: number;
  passRate: number | null;
  hasGradedScores: boolean;
  scoreDistribution: {
    name: string;
    count: number;
    fill: string;
  }[];
  classStats: ClassDashboardStatItem[];
  classScoreChartData: {
    id: string;
    name: string;
    students: number;
    avgScore: number;
    hasGradedScores: boolean;
    submissions: number;
  }[];
  recentActivities: DashboardActivityItem[];
}

/**
 * Computes synchronized, real-time Teacher Dashboard & Analytics metrics directly from database collections.
 * Never returns fabricated fallback statistics or counts sample/unrelated students in real classes.
 */
export function computeTeacherDashboardMetrics(params: {
  classes: ClassRoom[];
  students: Student[];
  subjects?: Subject[];
  examinations: Examination[];
  assignments?: Assignment[];
  homeworkSubmissions?: HomeworkSubmission[];
  examAttempts?: ExamAttempt[];
  joinRequests?: ClassJoinRequest[];
  teacherId?: string;
  teacherEmail?: string;
  nonStudentUids?: Iterable<string>;
  nonStudentEmails?: Iterable<string>;
}): TeacherDashboardMetricsResult {
  const {
    classes = [],
    students = [],
    subjects = [],
    examinations = [],
    assignments = [],
    homeworkSubmissions = [],
    examAttempts = [],
    joinRequests = [],
    teacherId = '',
    teacherEmail = '',
    nonStudentUids = [],
    nonStudentEmails = [],
  } = params;

  const excludedUids = new Set<string>([
    ...(teacherId ? [teacherId] : []),
    ...Array.from(nonStudentUids).map(u => String(u || '').trim()),
  ].filter(Boolean));

  const excludedEmails = new Set<string>([
    ...(teacherEmail ? [teacherEmail.trim().toLowerCase()] : []),
    ...Array.from(nonStudentEmails).map(e => String(e || '').trim().toLowerCase()),
  ].filter(Boolean));

  // Filter classes belonging to this teacher (or all passed classes if already scoped)
  const teacherClasses = classes.filter(
    c => c && (!teacherId || !c.teacherId || c.teacherId === teacherId)
  );
  const activeClasses = teacherClasses.filter(c => c.status !== 'archived');
  const archivedClasses = teacherClasses.filter(c => c.status === 'archived');

  const hasRealClasses = teacherClasses.some(c => !isSampleClassRecord(c));

  // Compute per-class canonical students
  const enrolledAcrossClasses: Student[] = [];
  const classStudentsMap = new Map<string, Student[]>();

  for (const cls of teacherClasses) {
    const clsStudents = getCanonicalClassStudents(cls, students, joinRequests, {
      onlyActive: true,
      excludeSampleIfRealClass: true,
      nonStudentUids: excludedUids,
      nonStudentEmails: excludedEmails,
    });
    classStudentsMap.set(cls.id, clsStudents);
    if (cls.status !== 'archived') {
      enrolledAcrossClasses.push(...clsStudents);
    }
  }

  // Also include active non-sample students directly created by this teacher
  const directTeacherStudents = students.filter(s => {
    if (!s) return false;
    if (isSampleStudentRecord(s) && hasRealClasses) return false;
    if (teacherId && s.teacherId === teacherId && !isSampleStudentRecord(s)) {
      return true;
    }
    return false;
  });

  // Canonical deduplicated active students managed by this teacher
  const canonicalStudents = deduplicateStudents(
    [...enrolledAcrossClasses, ...directTeacherStudents],
    {
      onlyActive: true,
      excludeSample: hasRealClasses,
      nonStudentUids: excludedUids,
      nonStudentEmails: excludedEmails,
    }
  );

  // Build identity resolver across all known students (for submission attribution)
  const allDedupedStudents = deduplicateStudents(
    [...canonicalStudents, ...students],
    {
      onlyActive: false,
      excludeSample: false,
      nonStudentUids: excludedUids,
      nonStudentEmails: excludedEmails,
    }
  );
  const { resolveStudent, resolveCanonicalId } = buildStudentIdentityResolver(allDedupedStudents);
  const managedStudentIdSet = new Set<string>(canonicalStudents.map(s => s.id));

  // Filter teacher's valid examinations & assignments
  const validExams = examinations.filter(
    e =>
      e &&
      (e.status as string) !== 'archived' &&
      (!teacherId || !e.teacherId || e.teacherId === teacherId)
  );
  const publishedExams = validExams.filter(e =>
    ['active', 'published', 'scheduled', 'completed'].includes(e.status)
  );
  const validExamIdSet = new Set<string>(validExams.map(e => e.id));
  const examById = new Map<string, Examination>(validExams.map(e => [e.id, e]));

  const validAssignments = assignments.filter(
    a =>
      a &&
      a.status !== 'archived' &&
      (!teacherId || !a.teacherId || a.teacherId === teacherId)
  );
  const publishedAssignments = validAssignments.filter(
    a => a.status === 'published' || a.status === 'closed'
  );
  const validAssignmentIdSet = new Set<string>(validAssignments.map(a => a.id));
  const assignmentById = new Map<string, Assignment>(validAssignments.map(a => [a.id, a]));

  // Group submitted/completed exam attempts by (examId, canonicalStudentId) and select official attempt per exam policy
  const attemptsByExamStudent = new Map<string, ExamAttempt[]>();
  for (const att of examAttempts) {
    if (!att || !validExamIdSet.has(att.examId)) continue;
    if (!isCompletedAttemptStatus(att.status)) {
      continue;
    }
    const rawStuId = att.studentUid || att.studentId;
    if (!rawStuId || excludedUids.has(rawStuId)) continue;
    const canonicalStuId = resolveCanonicalId(rawStuId);
    if (!canonicalStuId) continue;

    // If teacher has real classes/students, exclude demo attempts from stu_sample_* unless student is in canonicalStudents
    if (
      hasRealClasses &&
      canonicalStuId.startsWith('stu_sample_') &&
      !managedStudentIdSet.has(canonicalStuId)
    ) {
      continue;
    }

    const key = `${att.examId}::${canonicalStuId}`;
    const list = attemptsByExamStudent.get(key);
    if (list) {
      list.push(att);
    } else {
      attemptsByExamStudent.set(key, [att]);
    }
  }

  const latestExamAttemptByKey = new Map<string, ExamAttempt>();
  for (const [key, list] of attemptsByExamStudent.entries()) {
    const examId = key.split('::')[0];
    const official = selectOfficialAttempt(examById.get(examId), list);
    if (official) {
      latestExamAttemptByKey.set(key, official);
    }
  }

  // Deduplicate homework submissions by (assignmentId, canonicalStudentId)
  const latestHomeworkSubByKey = new Map<string, HomeworkSubmission>();
  for (const sub of homeworkSubmissions) {
    if (!sub || !validAssignmentIdSet.has(sub.assignmentId)) continue;
    if (
      sub.status !== 'submitted' &&
      sub.status !== 'graded' &&
      sub.status !== 'late'
    ) {
      continue;
    }
    const rawStuId = sub.studentId;
    if (!rawStuId || excludedUids.has(rawStuId)) continue;
    const canonicalStuId = resolveCanonicalId(rawStuId);
    if (!canonicalStuId) continue;

    if (
      hasRealClasses &&
      canonicalStuId.startsWith('stu_sample_') &&
      !managedStudentIdSet.has(canonicalStuId)
    ) {
      continue;
    }

    const key = `${sub.assignmentId}::${canonicalStuId}`;
    const existing = latestHomeworkSubByKey.get(key);
    if (!existing) {
      latestHomeworkSubByKey.set(key, sub);
    } else {
      const existingTime = new Date(existing.gradedAt || existing.submittedAt).getTime() || 0;
      const currTime = new Date(sub.gradedAt || sub.submittedAt).getTime() || 0;
      if (currTime >= existingTime) {
        latestHomeworkSubByKey.set(key, sub);
      }
    }
  }

  const dedupedExamAttempts = Array.from(latestExamAttemptByKey.values());
  const dedupedHomeworkSubs = Array.from(latestHomeworkSubByKey.values());

  const completedExamsCount = dedupedExamAttempts.length;
  const completedHomeworkCount = dedupedHomeworkSubs.length;
  const totalSubmissions = completedExamsCount + completedHomeworkCount;

  // Pending grading count: ungraded homework submissions + exam attempts awaiting manual essay grading
  let pendingSubmissionsCount = 0;
  const gradedScores10Scale: number[] = [];

  for (const att of dedupedExamAttempts) {
    const exam = examById.get(att.examId);
    const isPendingEssay =
      (att.gradingPending === true || att.hasPendingEssayGrading === true) &&
      att.status !== 'graded';
    if (isPendingEssay) {
      pendingSubmissionsCount += 1;
    } else if (isValidLeaderboardAttempt(att)) {
      const rawScore =
        typeof att.score === 'number'
          ? att.score
          : typeof att.totalScore === 'number'
          ? att.totalScore
          : NaN;
      if (Number.isFinite(rawScore) && rawScore >= 0) {
        const maxPts =
          att.maxScore && att.maxScore > 0
            ? att.maxScore
            : exam?.totalPoints && exam.totalPoints > 0
            ? exam.totalPoints
            : 10;
        const normalized10 = Math.min(10, Math.max(0, Number(((rawScore / maxPts) * 10).toFixed(2))));
        gradedScores10Scale.push(normalized10);
      }
    }
  }

  for (const sub of dedupedHomeworkSubs) {
    const asg = assignmentById.get(sub.assignmentId);
    if (sub.status === 'graded' && typeof sub.grade === 'number' && Number.isFinite(sub.grade)) {
      const maxPts = asg?.totalPoints && asg.totalPoints > 0 ? asg.totalPoints : 10;
      const normalized10 = Math.min(10, Math.max(0, Number(((sub.grade / maxPts) * 10).toFixed(2))));
      gradedScores10Scale.push(normalized10);
    } else {
      pendingSubmissionsCount += 1;
    }
  }

  const hasGradedScores = gradedScores10Scale.length > 0;
  const averageScore = hasGradedScores
    ? Number(
        (
          gradedScores10Scale.reduce((sum, val) => sum + val, 0) /
          gradedScores10Scale.length
        ).toFixed(1)
      )
    : null;
  const numericAverageScore = averageScore ?? 0;

  const passedCount = gradedScores10Scale.filter(s => s >= 5.0).length;
  const passRate = hasGradedScores
    ? Number(((passedCount / gradedScores10Scale.length) * 100).toFixed(1))
    : null;

  // Score distribution across graded submissions
  const scoreDistribution = [
    {
      name: 'Giỏi (8-10)',
      count: gradedScores10Scale.filter(s => s >= 8).length,
      fill: '#10b981',
    },
    {
      name: 'Khá (6.5-8)',
      count: gradedScores10Scale.filter(s => s >= 6.5 && s < 8).length,
      fill: '#3b82f6',
    },
    {
      name: 'TB (5-6.5)',
      count: gradedScores10Scale.filter(s => s >= 5 && s < 6.5).length,
      fill: '#f59e0b',
    },
    {
      name: 'Yếu (<5)',
      count: gradedScores10Scale.filter(s => s < 5).length,
      fill: '#ef4444',
    },
  ];

  // Per-class statistics
  const classStats: ClassDashboardStatItem[] = teacherClasses.map(cls => {
    const clsStudents = classStudentsMap.get(cls.id) || [];
    const clsStudentIdSet = new Set<string>(clsStudents.map(s => s.id));

    const clsExams = validExams.filter(
      e => e.classIds?.includes(cls.id) || e.classId === cls.id
    );
    const clsExamIdSet = new Set<string>(clsExams.map(e => e.id));

    const clsAssignments = validAssignments.filter(
      a => a.classIds?.includes(cls.id) || a.classId === cls.id
    );
    const clsAssignmentIdSet = new Set<string>(clsAssignments.map(a => a.id));

    const clsScores10: number[] = [];
    let clsCompletedExams = 0;
    let clsSubmissionCount = 0;
    let clsPendingGrading = 0;

    for (const att of dedupedExamAttempts) {
      const canonicalStuId = resolveCanonicalId(att.studentUid || att.studentId);
      const belongsToClass =
        clsExamIdSet.has(att.examId) &&
        (clsStudentIdSet.has(canonicalStuId) || att.classId === cls.id);
      if (!belongsToClass) continue;

      clsCompletedExams += 1;
      clsSubmissionCount += 1;

      const isPendingEssay =
        (att.gradingPending === true || att.hasPendingEssayGrading === true) &&
        att.status !== 'graded';
      if (isPendingEssay) {
        clsPendingGrading += 1;
      } else if (isValidLeaderboardAttempt(att)) {
        const exam = examById.get(att.examId);
        const rawScore =
          typeof att.score === 'number' ? att.score : att.totalScore || 0;
        const maxPts =
          att.maxScore && att.maxScore > 0
            ? att.maxScore
            : exam?.totalPoints && exam.totalPoints > 0
            ? exam.totalPoints
            : 10;
        clsScores10.push(
          Math.min(10, Math.max(0, Number(((rawScore / maxPts) * 10).toFixed(2))))
        );
      }
    }

    for (const sub of dedupedHomeworkSubs) {
      const canonicalStuId = resolveCanonicalId(sub.studentId);
      const belongsToClass =
        clsAssignmentIdSet.has(sub.assignmentId) &&
        clsStudentIdSet.has(canonicalStuId);
      if (!belongsToClass) continue;

      clsSubmissionCount += 1;
      if (sub.status === 'graded' && typeof sub.grade === 'number' && Number.isFinite(sub.grade)) {
        const asg = assignmentById.get(sub.assignmentId);
        const maxPts = asg?.totalPoints && asg.totalPoints > 0 ? asg.totalPoints : 10;
        clsScores10.push(
          Math.min(10, Math.max(0, Number(((sub.grade / maxPts) * 10).toFixed(2))))
        );
      } else {
        clsPendingGrading += 1;
      }
    }

    const clsHasGraded = clsScores10.length > 0;
    const clsAvg = clsHasGraded
      ? Number((clsScores10.reduce((a, b) => a + b, 0) / clsScores10.length).toFixed(1))
      : null;
    const clsPassRate = clsHasGraded
      ? Number(
          ((clsScores10.filter(v => v >= 5.0).length / clsScores10.length) * 100).toFixed(1)
        )
      : null;

    return {
      id: cls.id,
      name: cls.name,
      code: cls.code,
      grade: cls.grade,
      status: cls.status,
      studentCount: clsStudents.length,
      students: clsStudents,
      examCount: clsExams.length,
      assignmentCount: clsAssignments.length,
      totalAssignedCount: clsExams.length + clsAssignments.length,
      submissionCount: clsSubmissionCount,
      completedExamsCount: clsCompletedExams,
      pendingGradingCount: clsPendingGrading,
      averageScore: clsAvg,
      numericAverageScore: clsAvg ?? 0,
      passRate: clsPassRate,
      hasGradedScores: clsHasGraded,
    };
  });

  const classScoreChartData = classStats
    .filter(c => c.status === 'active')
    .slice(0, 8)
    .map(c => ({
      id: c.id,
      name: c.name,
      students: c.studentCount,
      avgScore: c.numericAverageScore,
      hasGradedScores: c.hasGradedScores,
      submissions: c.submissionCount,
    }));

  // Build real recent activities feed
  const activities: DashboardActivityItem[] = [];

  for (const att of dedupedExamAttempts) {
    const stu = resolveStudent(att.studentUid || att.studentId);
    const stuName = stu?.fullName || att.studentName || 'Học sinh';
    const exam = examById.get(att.examId);
    const examTitle = exam?.title || att.examTitle || 'Bài thi trực tuyến';
    const ts = att.submitTime || att.updatedAt || att.createdAt;
    const tsMs = new Date(ts).getTime() || 0;
    const hasScore = typeof att.score === 'number' && Number.isFinite(att.score);

    activities.push({
      id: `act_att_${att.id}`,
      type: 'exam_submission',
      title: `${stuName} đã nộp bài thi "${examTitle}"`,
      subtitle: hasScore
        ? `Điểm số: ${att.score}/${att.maxScore || exam?.totalPoints || 10}`
        : 'Đang chờ chấm tự luận',
      timestamp: ts,
      timestampMs: tsMs,
      badgeText: hasScore ? `${att.score} đ` : 'Chờ chấm',
      badgeColor: hasScore
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-amber-50 text-amber-700 border-amber-200',
    });
  }

  for (const sub of dedupedHomeworkSubs) {
    const stu = resolveStudent(sub.studentId);
    const stuName = stu?.fullName || sub.studentName || 'Học sinh';
    const asg = assignmentById.get(sub.assignmentId);
    const asgTitle = asg?.title || sub.assignmentTitle || 'Bài tập về nhà';
    const ts = sub.gradedAt || sub.submittedAt;
    const tsMs = new Date(ts).getTime() || 0;
    const isGraded = sub.status === 'graded' && typeof sub.grade === 'number';

    activities.push({
      id: `act_sub_${sub.id}`,
      type: 'homework_submission',
      title: `${stuName} đã nộp bài tập "${asgTitle}"`,
      subtitle: isGraded
        ? `Đã chấm điểm: ${sub.grade}/${asg?.totalPoints || 10}`
        : 'Chờ giáo viên chấm điểm',
      timestamp: ts,
      timestampMs: tsMs,
      badgeText: isGraded ? `${sub.grade} đ` : 'Chờ chấm',
      badgeColor: isGraded
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : 'bg-blue-50 text-blue-700 border-blue-200',
    });
  }

  for (const req of joinRequests) {
    if (req.status === 'approved') {
      const ts = req.approvedAt || req.requestedAt;
      const tsMs = new Date(ts).getTime() || 0;
      activities.push({
        id: `act_req_${req.id}`,
        type: 'student_joined',
        title: `${req.studentName || 'Học sinh'} đã tham gia lớp ${req.className || ''}`,
        subtitle: `Mã lớp: ${req.classCode || ''} • Đã phê duyệt`,
        timestamp: ts,
        timestampMs: tsMs,
        badgeText: 'Thành viên mới',
        badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      });
    }
  }

  activities.sort((a, b) => b.timestampMs - a.timestampMs);

  return {
    totalStudents: canonicalStudents.length,
    activeStudentsCount: canonicalStudents.length,
    canonicalStudents,
    totalClasses: activeClasses.length,
    activeClassesCount: activeClasses.length,
    archivedClassesCount: archivedClasses.length,
    totalSubjects: subjects.length,
    totalExams: validExams.length,
    publishedExamsCount: publishedExams.length,
    totalAssignments: validAssignments.length,
    publishedAssignmentsCount: publishedAssignments.length,
    totalSubmissions,
    completedExamsCount,
    completedHomeworkCount,
    pendingSubmissionsCount,
    gradedSubmissionsCount: gradedScores10Scale.length,
    averageScore,
    numericAverageScore,
    passRate,
    hasGradedScores,
    scoreDistribution,
    classStats,
    classScoreChartData,
    recentActivities: activities.slice(0, 8),
  };
}

export interface StudentDashboardMetricsResult {
  enrolledClasses: ClassRoom[];
  pendingJoinRequests: ClassJoinRequest[];
  classExams: Examination[];
  classAssignments: Assignment[];
  activeExams: Examination[];
  completedExamsCount: number;
  completedHomeworkCount: number;
  pendingHomeworkCount: number;
  totalSubmissionsCount: number;
  gradedCount: number;
  averageScore: number | null;
  numericAverageScore: number;
  hasGradedScores: boolean;
  myExamAttempts: ExamAttempt[];
  myHomeworkSubmissions: HomeworkSubmission[];
}

/**
 * Computes accurate Student Dashboard metrics strictly scoped to the logged-in student and their approved classes.
 */
export function computeStudentDashboardMetrics(params: {
  currentStudent?: Student | null;
  userUid: string;
  userEmail?: string;
  classes: ClassRoom[];
  examinations: Examination[];
  assignments: Assignment[];
  examAttempts: ExamAttempt[];
  homeworkSubmissions?: HomeworkSubmission[];
  joinRequests: ClassJoinRequest[];
}): StudentDashboardMetricsResult {
  const {
    currentStudent,
    userUid,
    userEmail = '',
    classes = [],
    examinations = [],
    assignments = [],
    examAttempts = [],
    homeworkSubmissions = [],
    joinRequests = [],
  } = params;

  const studentIdentityIds = new Set<string>(
    [
      userUid,
      currentStudent?.id,
      currentStudent?.userId,
    ]
      .map(v => String(v || '').trim())
      .filter(Boolean)
  );
  const normalizedEmail = (userEmail || currentStudent?.email || '').trim().toLowerCase();

  // Approved class IDs for this student
  const approvedClassIdSet = new Set<string>(currentStudent?.classIds || []);
  if (currentStudent?.classId) approvedClassIdSet.add(currentStudent.classId);

  for (const cls of classes) {
    if (!cls || cls.status === 'archived') continue;
    const hasStu = (cls.studentIds || []).some(id => studentIdentityIds.has(id));
    if (hasStu) approvedClassIdSet.add(cls.id);
  }

  const myJoinRequests = joinRequests.filter(req => {
    const reqUid = String(req.studentUid || req.studentId || '').trim();
    const reqEmail = String(req.studentEmail || '').trim().toLowerCase();
    return (
      (reqUid && studentIdentityIds.has(reqUid)) ||
      (normalizedEmail && reqEmail === normalizedEmail)
    );
  });

  for (const req of myJoinRequests) {
    if (req.status === 'approved' && req.classId) {
      approvedClassIdSet.add(req.classId);
    }
  }

  const enrolledClasses = classes.filter(
    c => c && c.status !== 'archived' && approvedClassIdSet.has(c.id)
  );
  const enrolledClassIds = new Set<string>(enrolledClasses.map(c => c.id));
  const pendingJoinRequests = myJoinRequests.filter(r => r.status === 'pending');

  // Exams & homework assigned to student's enrolled classes
  const classExams = examinations.filter(e => {
    if (!e || !['published', 'scheduled', 'active', 'completed'].includes(e.status)) {
      return false;
    }
    const inClass =
      (Array.isArray(e.classIds) && e.classIds.some(cid => enrolledClassIds.has(cid))) ||
      Boolean(e.classId && enrolledClassIds.has(e.classId));
    const isDirect =
      Array.isArray(e.studentIds) && e.studentIds.some(sid => studentIdentityIds.has(sid));
    return inClass || isDirect;
  });

  const classAssignments = assignments.filter(a => {
    if (!a || (a.status !== 'published' && a.status !== 'closed')) return false;
    const inClass =
      (Array.isArray(a.classIds) && a.classIds.some(cid => enrolledClassIds.has(cid))) ||
      Boolean(a.classId && enrolledClassIds.has(a.classId));
    const isDirect =
      Array.isArray(a.studentIds) && a.studentIds.some(sid => studentIdentityIds.has(sid));
    return inClass || isDirect;
  });

  // Group student's exam attempts by examId and pick official completed attempt (or in_progress if none completed)
  const examMapForStudent = new Map<string, Examination>(examinations.map(e => [e.id, e]));
  const studentAttemptsByExam = new Map<string, ExamAttempt[]>();
  for (const att of examAttempts) {
    if (!att) continue;
    const matchesStudent =
      studentIdentityIds.has(att.studentId) ||
      (att.studentUid && studentIdentityIds.has(att.studentUid));
    if (!matchesStudent) continue;

    const list = studentAttemptsByExam.get(att.examId);
    if (list) {
      list.push(att);
    } else {
      studentAttemptsByExam.set(att.examId, [att]);
    }
  }

  const latestAttemptByExam = new Map<string, ExamAttempt>();
  for (const [examId, list] of studentAttemptsByExam.entries()) {
    const completed = list.filter(a => isCompletedAttemptStatus(a.status));
    if (completed.length > 0) {
      const official = selectOfficialAttempt(examMapForStudent.get(examId), completed);
      if (official) {
        latestAttemptByExam.set(examId, official);
        continue;
      }
    }
    const newest = [...list].sort(
      (a, b) =>
        (new Date(b.updatedAt || b.createdAt).getTime() || 0) -
        (new Date(a.updatedAt || a.createdAt).getTime() || 0)
    )[0];
    if (newest) {
      latestAttemptByExam.set(examId, newest);
    }
  }

  // Deduplicate student's homework submissions by assignmentId
  const latestSubByAssignment = new Map<string, HomeworkSubmission>();
  for (const sub of homeworkSubmissions) {
    if (!sub) continue;
    if (!studentIdentityIds.has(sub.studentId)) continue;

    const existing = latestSubByAssignment.get(sub.assignmentId);
    if (!existing) {
      latestSubByAssignment.set(sub.assignmentId, sub);
    } else {
      const prevTime = new Date(existing.gradedAt || existing.submittedAt).getTime() || 0;
      const currTime = new Date(sub.gradedAt || sub.submittedAt).getTime() || 0;
      if (currTime >= prevTime) {
        latestSubByAssignment.set(sub.assignmentId, sub);
      }
    }
  }

  const myExamAttempts = Array.from(latestAttemptByExam.values());
  const myHomeworkSubmissions = Array.from(latestSubByAssignment.values());

  const completedAttemptExamIds = new Set<string>(
    myExamAttempts
      .filter(a => a.status === 'submitted' || a.status === 'graded' || a.status === 'timeout')
      .map(a => a.examId)
  );

  const activeExams = classExams.filter(
    e =>
      (e.status === 'active' || e.status === 'published' || e.status === 'scheduled') &&
      !completedAttemptExamIds.has(e.id)
  );

  const completedExamsCount = myExamAttempts.filter(
    a => a.status === 'submitted' || a.status === 'graded' || a.status === 'timeout'
  ).length;

  const submittedAssignmentIds = new Set<string>(
    myHomeworkSubmissions
      .filter(s => s.status === 'submitted' || s.status === 'graded' || s.status === 'late')
      .map(s => s.assignmentId)
  );

  const completedHomeworkCount = classAssignments.filter(a =>
    submittedAssignmentIds.has(a.id)
  ).length;
  const pendingHomeworkCount = classAssignments.filter(
    a => a.status === 'published' && !submittedAssignmentIds.has(a.id)
  ).length;

  // Calculate normalized 10-point average across graded exams and graded homework
  const gradedScores10: number[] = [];
  const examById = new Map<string, Examination>(examinations.map(e => [e.id, e]));
  const asgById = new Map<string, Assignment>(assignments.map(a => [a.id, a]));

  for (const att of myExamAttempts) {
    if (isValidLeaderboardAttempt(att)) {
      const exm = examById.get(att.examId);
      const rawScore = typeof att.score === 'number' ? att.score : att.totalScore || 0;
      const maxPts =
        att.maxScore && att.maxScore > 0
          ? att.maxScore
          : exm?.totalPoints && exm.totalPoints > 0
          ? exm.totalPoints
          : 10;
      gradedScores10.push(
        Math.min(10, Math.max(0, Number(((rawScore / maxPts) * 10).toFixed(2))))
      );
    }
  }

  for (const sub of myHomeworkSubmissions) {
    if (sub.status === 'graded' && typeof sub.grade === 'number' && Number.isFinite(sub.grade)) {
      const asg = asgById.get(sub.assignmentId);
      const maxPts = asg?.totalPoints && asg.totalPoints > 0 ? asg.totalPoints : 10;
      gradedScores10.push(
        Math.min(10, Math.max(0, Number(((sub.grade / maxPts) * 10).toFixed(2))))
      );
    }
  }

  const hasGradedScores = gradedScores10.length > 0;
  const averageScore = hasGradedScores
    ? Number((gradedScores10.reduce((a, b) => a + b, 0) / gradedScores10.length).toFixed(1))
    : null;

  return {
    enrolledClasses,
    pendingJoinRequests,
    classExams,
    classAssignments,
    activeExams,
    completedExamsCount,
    completedHomeworkCount,
    pendingHomeworkCount,
    totalSubmissionsCount: completedExamsCount + completedHomeworkCount,
    gradedCount: gradedScores10.length,
    averageScore,
    numericAverageScore: averageScore ?? 0,
    hasGradedScores,
    myExamAttempts,
    myHomeworkSubmissions,
  };
}
