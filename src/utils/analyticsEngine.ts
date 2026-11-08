import {
  Assignment,
  ClassJoinRequest,
  ClassRoom,
  DifficultyLevel,
  ExamAttempt,
  Examination,
  HomeworkSubmission,
  MasteryStatus,
  Question,
  QuestionGradingResult,
  Student,
  StudentTopicStat,
  StudentWeakness,
  Subject,
  Topic
} from '../types';
import {
  buildStudentIdentityResolver,
  deduplicateStudents,
  getCanonicalClassStudents,
  isSampleClassRecord,
  isSampleStudentRecord
} from './dashboardMetrics';

export const EMPTY_GRADED_RESULTS_MESSAGE =
  'Chưa có kết quả đã chấm điểm cho lớp và môn học này (No graded results are available for this class and subject yet)';

export const TOPIC_TAGS_UNAVAILABLE_MESSAGE =
  'Chưa có dữ liệu chẩn đoán theo chuyên đề vì các câu hỏi trong bài kiểm tra đã chấm chưa được gắn nhãn chuyên đề (Topic-level diagnosis is unavailable until questions are tagged with topics).';

export const UNAUTHORIZED_ANALYTICS_MESSAGE =
  'Bạn không có quyền truy cập dữ liệu phân tích của lớp học hoặc học sinh này (Unauthorized access to class/student analytics).';

export interface AnalyticsEngineInput {
  classes: ClassRoom[];
  students: Student[];
  subjects: Subject[];
  topics: Topic[];
  questions: Question[];
  examinations: Examination[];
  assignments?: Assignment[];
  examAttempts: ExamAttempt[];
  homeworkSubmissions?: HomeworkSubmission[];
  joinRequests?: ClassJoinRequest[];
  selectedClassId?: string; // 'all' or specific classId
  selectedSubjectId?: string; // 'all' or specific subjectId
  selectedTopicId?: string; // 'all' or specific topicId
  selectedExamId?: string; // 'all' or specific examId
  dateRange?: string; // 'all' | '7d' | '30d' | '90d'
  viewerRole?: 'teacher' | 'admin' | 'student';
  viewerUserId?: string;
  viewerStudentId?: string;
}

export interface ScoredAssessmentItem {
  assessmentId: string;
  assessmentType: 'exam' | 'homework';
  title: string;
  subjectId: string;
  subjectName: string;
  classIds: string[];
  studentId: string; // canonical student ID
  studentName: string;
  rawScore: number;
  maxScore: number;
  score10: number; // Normalized 0 - 10
  submittedAt: string;
  attempt?: ExamAttempt;
  submission?: HomeworkSubmission;
}

export interface StudentAnalyticsSummary {
  student: Student;
  classNames: string[];
  gradedExamCount: number;
  gradedHomeworkCount: number;
  totalGradedCount: number;
  ungradedSubmittedCount: number;
  averageScore: number | null; // null when totalGradedCount === 0
  minScore: number | null;
  maxScore: number | null;
  recentScores: Array<{
    assessmentId: string;
    title: string;
    score10: number;
    date: string;
    type: 'exam' | 'homework';
    subjectId: string;
    subjectName: string;
  }>;
  trend: 'improving' | 'declining' | 'stable' | 'insufficient_data';
  trendDelta: number | null;
  weakTopics: Array<{
    topicId: string;
    topicName: string;
    subjectName: string;
    correct: number;
    total: number;
    accuracy: number;
  }>;
  strongTopics: Array<{
    topicId: string;
    topicName: string;
    subjectName: string;
    correct: number;
    total: number;
    accuracy: number;
  }>;
  needsSupport: boolean;
  supportReasons: string[];
}

export interface TopicAnalyticsSummary {
  topicId: string;
  topicName: string;
  subjectId: string;
  subjectName: string;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number; // 0 - 100
  studentCount: number;
  status: MasteryStatus;
  trend: 'improving' | 'declining' | 'stable';
  easyAccuracy: number;
  mediumAccuracy: number;
  hardAccuracy: number;
}

export interface QuestionAnalyticsSummary {
  questionId: string;
  questionText: string;
  examId: string;
  examTitle: string;
  subjectId: string;
  subjectName: string;
  topicId?: string;
  topicName?: string;
  difficulty: DifficultyLevel;
  totalResponses: number;
  correctCount: number;
  incorrectCount: number;
  accuracyRate: number;
  errorRate: number;
  explanation?: string;
}

export interface AssessmentTrendPoint {
  assessmentId: string;
  title: string;
  type: 'exam' | 'homework';
  subjectName: string;
  date: string;
  formattedDate: string;
  averageScore10: number;
  minScore10: number;
  maxScore10: number;
  participantCount: number;
}

export interface EvidenceBackedDiagnosisItem {
  id: string;
  category: 'strength' | 'weakness' | 'decline' | 'support' | 'topic_notice';
  title: string;
  description: string;
  evidenceCitation: string;
  severity: 'high' | 'medium' | 'low' | 'info';
}

export interface AnalyticsScopeMetadata {
  selectedClassId: string;
  selectedClassName: string;
  selectedSubjectId: string;
  selectedSubjectName: string;
  selectedExamId: string;
  selectedExamTitle: string;
  dateRange: string;
  dateRangeLabel: string;
  enrolledStudentCount: number;
  scoredStudentCount: number;
  includedGradedExamsCount: number;
  includedGradedHomeworkCount: number;
  totalGradedSubmissionsCount: number;
  ungradedSubmissionsExcludedCount: number;
  duplicateSubmissionsDeduplicatedCount: number;
  dataSourcesUsed: string[];
  computedAt: string;
}

export interface RealAnalyticsResult {
  isUnauthorized: boolean;
  unauthorizedMessage?: string;
  hasGradedResults: boolean;
  canGenerateDiagnosis: boolean;
  emptyStateMessage: string | null;
  hasTopicTags: boolean;
  topicDiagnosisUnavailableReason: string | null;
  totalQuestionsEvaluated: number;
  taggedQuestionsEvaluated: number;
  scopeMetadata: AnalyticsScopeMetadata;
  enrolledStudents: Student[];
  studentPerformanceList: StudentAnalyticsSummary[];
  studentsNeedingSupport: StudentAnalyticsSummary[];
  classAverageScore: number | null; // Average of scored students on 10-point scale
  submissionAverageScore: number | null; // Average across all graded submissions on 10-point scale
  passRate: number | null; // % of scored students with averageScore >= 5.0
  scoreDistribution: Array<{
    grade: string;
    shortLabel: string;
    count: number;
    percentage: number;
    fill: string;
  }>;
  performanceTrends: AssessmentTrendPoint[];
  topicPerformanceList: TopicAnalyticsSummary[];
  mostDifficultTopics: TopicAnalyticsSummary[];
  strongestTopics: TopicAnalyticsSummary[];
  questionAccuracyList: QuestionAnalyticsSummary[];
  commonMistakesList: QuestionAnalyticsSummary[];
  computedTopicStats: StudentTopicStat[];
  computedWeaknesses: StudentWeakness[];
  dataBackedDiagnoses: EvidenceBackedDiagnosisItem[];
}

function getDateRangeCutoffMs(dateRange?: string): number | null {
  if (!dateRange || dateRange === 'all') return null;
  const now = Date.now();
  if (dateRange === '7d') return now - 7 * 24 * 60 * 60 * 1000;
  if (dateRange === '30d') return now - 30 * 24 * 60 * 60 * 1000;
  if (dateRange === '90d') return now - 90 * 24 * 60 * 60 * 1000;
  return null;
}

function getDateRangeLabel(dateRange?: string): string {
  switch (dateRange) {
    case '7d':
      return '7 ngày gần nhất';
    case '30d':
      return '30 ngày gần nhất';
    case '90d':
      return 'Học kỳ (90 ngày gần nhất)';
    default:
      return 'Toàn bộ thời gian';
  }
}

function normalizeAnswerString(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (Array.isArray(val)) return val.map(v => String(v).trim().toLowerCase()).sort().join('|');
  return String(val).trim().toLowerCase();
}

function evaluateFallbackQuestionCorrectness(question: Question, rawAnswer: any): boolean {
  if (rawAnswer === undefined || rawAnswer === null || rawAnswer === '') return false;
  if (typeof rawAnswer === 'object' && !Array.isArray(rawAnswer)) {
    if (typeof rawAnswer.isCorrect === 'boolean') return rawAnswer.isCorrect;
    if (question.statementAnswers && typeof question.statementAnswers === 'object') {
      const keys = Object.keys(question.statementAnswers);
      if (keys.length === 0) return false;
      return keys.every(k => Boolean(rawAnswer[k]) === Boolean(question.statementAnswers?.[k]));
    }
  }
  const studentNorm = normalizeAnswerString(
    typeof rawAnswer === 'object' && rawAnswer?.selectedAnswer !== undefined
      ? rawAnswer.selectedAnswer
      : rawAnswer
  );
  if (!studentNorm) return false;

  if (question.correctAnswer !== undefined && question.correctAnswer !== null) {
    const correctNorm = normalizeAnswerString(question.correctAnswer);
    if (studentNorm === correctNorm) return true;
  }
  if (Array.isArray(question.acceptedAnswers) && question.acceptedAnswers.length > 0) {
    if (question.acceptedAnswers.some(acc => normalizeAnswerString(acc) === studentNorm)) {
      return true;
    }
  }
  if (Array.isArray(question.options) && question.options.length > 0) {
    const correctOpt = question.options.find(o => o.isCorrect);
    if (correctOpt) {
      if (
        normalizeAnswerString(correctOpt.id) === studentNorm ||
        normalizeAnswerString(correctOpt.label) === studentNorm ||
        normalizeAnswerString(correctOpt.text) === studentNorm ||
        normalizeAnswerString(correctOpt.content) === studentNorm
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Pure, deterministic real-data analytics & diagnostic engine.
 * Computes all class, subject, student, question, and topic analytics strictly from confirmed
 * graded database records scoped to the selected class and subject.
 */
export function computeRealAnalytics(input: AnalyticsEngineInput): RealAnalyticsResult {
  const {
    classes = [],
    students = [],
    subjects = [],
    topics = [],
    questions = [],
    examinations = [],
    assignments = [],
    examAttempts = [],
    homeworkSubmissions = [],
    joinRequests = [],
    selectedClassId = 'all',
    selectedSubjectId = 'all',
    selectedTopicId = 'all',
    selectedExamId = 'all',
    dateRange = 'all',
    viewerRole,
    viewerUserId,
    viewerStudentId
  } = input;

  const computedAt = new Date().toISOString();
  const subjectById = new Map<string, Subject>();
  subjects.forEach(s => subjectById.set(s.id, s));

  const topicById = new Map<string, Topic>();
  const topicByNameLower = new Map<string, Topic>();
  topics.forEach(t => {
    topicById.set(t.id, t);
    if (t.name) topicByNameLower.set(t.name.trim().toLowerCase(), t);
  });

  const questionById = new Map<string, Question>();
  questions.forEach(q => questionById.set(q.id, q));

  // 1. Permission & Class Ownership Check
  let authorizedClasses = classes.filter(c => c.status !== 'archived');
  if (viewerRole === 'teacher' && viewerUserId) {
    authorizedClasses = authorizedClasses.filter(c => {
      const ownerId = c.createdBy || c.teacherId;
      const coTeachers = Array.isArray(c.teacherIds) ? c.teacherIds : [];
      return ownerId === viewerUserId || c.teacherId === viewerUserId || coTeachers.includes(viewerUserId);
    });
  }

  if (selectedClassId !== 'all') {
    const requestedClass = classes.find(c => c.id === selectedClassId);
    if (!requestedClass) {
      return createEmptyAnalyticsResult({
        selectedClassId,
        selectedClassName: 'Lớp không tồn tại',
        selectedSubjectId,
        selectedSubjectName:
          selectedSubjectId === 'all'
            ? 'Tất cả môn học'
            : subjectById.get(selectedSubjectId)?.name || selectedSubjectId,
        selectedExamId,
        selectedExamTitle: 'Tất cả bài kiểm tra',
        dateRange,
        computedAt
      });
    }

    if (viewerRole === 'teacher' && viewerUserId) {
      const ownerId = requestedClass.createdBy || requestedClass.teacherId;
      const coTeachers = Array.isArray(requestedClass.teacherIds) ? requestedClass.teacherIds : [];
      const isAllowed =
        ownerId === viewerUserId ||
        requestedClass.teacherId === viewerUserId ||
        coTeachers.includes(viewerUserId);
      if (!isAllowed) {
        const emptyRes = createEmptyAnalyticsResult({
          selectedClassId,
          selectedClassName: requestedClass.name,
          selectedSubjectId,
          selectedSubjectName:
            selectedSubjectId === 'all'
              ? 'Tất cả môn học'
              : subjectById.get(selectedSubjectId)?.name || selectedSubjectId,
          selectedExamId,
          selectedExamTitle: 'Tất cả bài kiểm tra',
          dateRange,
          computedAt
        });
        return {
          ...emptyRes,
          isUnauthorized: true,
          unauthorizedMessage: UNAUTHORIZED_ANALYTICS_MESSAGE,
          emptyStateMessage: UNAUTHORIZED_ANALYTICS_MESSAGE
        };
      }
    }
  }

  const targetClasses =
    selectedClassId !== 'all'
      ? authorizedClasses.filter(c => c.id === selectedClassId)
      : authorizedClasses;

  const targetClassIdSet = new Set(targetClasses.map(c => c.id));
  const hasRealClasses = targetClasses.some(c => !isSampleClassRecord(c));

  // 2. Canonical Enrolled Students strictly within the selected class(es)
  let enrolledStudents: Student[] = [];
  if (selectedClassId !== 'all') {
    const targetCls = targetClasses[0] || classes.find(c => c.id === selectedClassId);
    if (targetCls) {
      enrolledStudents = getCanonicalClassStudents(targetCls, students, joinRequests);
    }
  } else if (targetClasses.length > 0) {
    const allInTargetClasses = targetClasses.flatMap(cls =>
      getCanonicalClassStudents(cls, students, joinRequests)
    );
    enrolledStudents = deduplicateStudents(allInTargetClasses, {
      onlyActive: true,
      excludeSample: hasRealClasses
    });
  } else {
    const hasRealStudents = students.some(s => !isSampleStudentRecord(s));
    enrolledStudents = deduplicateStudents(students, {
      onlyActive: true,
      excludeSample: hasRealStudents
    });
  }

  // If viewer is a student, strictly isolate to that student only
  if (viewerRole === 'student' && (viewerStudentId || viewerUserId)) {
    enrolledStudents = enrolledStudents.filter(
      s =>
        (viewerStudentId && (s.id === viewerStudentId || s.userId === viewerStudentId)) ||
        (viewerUserId && (s.id === viewerUserId || s.userId === viewerUserId))
    );
    if (enrolledStudents.length === 0) {
      const selfStudent = students.find(
        s =>
          (viewerStudentId && (s.id === viewerStudentId || s.userId === viewerStudentId)) ||
          (viewerUserId && (s.id === viewerUserId || s.userId === viewerUserId))
      );
      if (selfStudent) {
        enrolledStudents = [selfStudent];
      } else {
        const emptyRes = createEmptyAnalyticsResult({
          selectedClassId,
          selectedClassName:
            selectedClassId === 'all'
              ? 'Lớp học của tôi'
              : classes.find(c => c.id === selectedClassId)?.name || selectedClassId,
          selectedSubjectId,
          selectedSubjectName:
            selectedSubjectId === 'all'
              ? 'Tất cả môn học'
              : subjectById.get(selectedSubjectId)?.name || selectedSubjectId,
          selectedExamId,
          selectedExamTitle: 'Tất cả bài kiểm tra',
          dateRange,
          computedAt
        });
        return {
          ...emptyRes,
          isUnauthorized: true,
          unauthorizedMessage: UNAUTHORIZED_ANALYTICS_MESSAGE,
          emptyStateMessage: UNAUTHORIZED_ANALYTICS_MESSAGE
        };
      }
    }
  }

  const { resolveCanonicalId: resolveToCanonicalId } = buildStudentIdentityResolver(enrolledStudents);
  const enrolledStudentById = new Map<string, Student>();
  enrolledStudents.forEach(s => enrolledStudentById.set(s.id, s));

  // Map each student to their class names within targetClasses
  const studentClassNamesMap = new Map<string, string[]>();
  enrolledStudents.forEach(stu => {
    const cNames: string[] = [];
    for (const cls of targetClasses) {
      const inCls =
        cls.studentIds?.includes(stu.id) ||
        (stu.userId && cls.studentIds?.includes(stu.userId)) ||
        stu.classId === cls.id ||
        stu.classIds?.includes(cls.id) ||
        joinRequests.some(
          r =>
            r.status === 'approved' &&
            r.classId === cls.id &&
            (r.studentId === stu.id || r.studentUid === stu.id || (stu.userId && (r.studentId === stu.userId || r.studentUid === stu.userId)))
        );
      if (inCls) cNames.push(cls.name);
    }
    studentClassNamesMap.set(stu.id, cNames);
  });

  // 3. Scoped Examinations & Assignments for the selected class(es) and subject
  const doesAssessmentMatchClassScope = (item: { classId?: string; classIds?: string[] }): boolean => {
    const itemClassIds = new Set<string>([
      ...(item.classId ? [item.classId] : []),
      ...(Array.isArray(item.classIds) ? item.classIds : [])
    ].filter(Boolean));

    if (selectedClassId !== 'all') {
      // When a specific class is selected, the exam/assignment MUST be assigned to that class
      return itemClassIds.has(selectedClassId);
    }

    // When 'all' classes are selected: if targetClasses exist and item specifies classIds, must intersect
    if (itemClassIds.size > 0 && targetClassIdSet.size > 0) {
      for (const cid of itemClassIds) {
        if (targetClassIdSet.has(cid)) return true;
      }
      return false;
    }
    return true;
  };

  const doesAssessmentMatchSubjectScope = (subjectId?: string, subjectName?: string): boolean => {
    if (selectedSubjectId === 'all') {
      // Also if a specific class is selected and has assigned subjectIds, ensure compatibility when subjectId is present
      return true;
    }
    if (subjectId === selectedSubjectId) return true;
    const targetSub = subjectById.get(selectedSubjectId);
    if (targetSub && subjectName && targetSub.name.trim().toLowerCase() === subjectName.trim().toLowerCase()) {
      return true;
    }
    return false;
  };

  const scopedExams = examinations.filter(ex => {
    if (ex.status === 'draft') return false;
    if (selectedExamId !== 'all' && ex.id !== selectedExamId) return false;
    if (!doesAssessmentMatchClassScope(ex)) return false;
    if (!doesAssessmentMatchSubjectScope(ex.subjectId, ex.subjectName)) return false;
    return true;
  });
  const scopedExamById = new Map<string, Examination>();
  scopedExams.forEach(ex => scopedExamById.set(ex.id, ex));

  const scopedAssignments = assignments.filter(asg => {
    if (asg.status === 'draft' || asg.status === 'archived') return false;
    if (selectedExamId !== 'all') return false; // When filtering by a specific exam, exclude homework
    if (!doesAssessmentMatchClassScope(asg)) return false;
    if (!doesAssessmentMatchSubjectScope(asg.subjectId, asg.subjectName)) return false;
    return true;
  });
  const scopedAssignmentById = new Map<string, Assignment>();
  scopedAssignments.forEach(asg => scopedAssignmentById.set(asg.id, asg));

  // 4. Filter, Validate, and Deduplicate Confirmed Graded Exam Attempts & Homework Submissions
  const cutoffMs = getDateRangeCutoffMs(dateRange);
  let ungradedSubmissionsExcludedCount = 0;
  let duplicateSubmissionsDeduplicatedCount = 0;

  // Map key: `${canonicalStudentId}__exam__${exam.id}`
  const latestGradedExamAttemptMap = new Map<string, { attempt: ExamAttempt; exam: Examination; canonicalStudentId: string; timestampMs: number }>();
  // Track ungraded submitted count per student
  const ungradedCountByStudent = new Map<string, number>();

  for (const att of examAttempts) {
    const canonicalStudentId = resolveToCanonicalId(att.studentId);
    if (!canonicalStudentId || !enrolledStudentById.has(canonicalStudentId)) {
      continue; // Exclude attempts from students not enrolled in the selected class(es)
    }

    const exam = scopedExamById.get(att.examId);
    if (!exam) {
      continue; // Exclude attempts for exams outside the selected class/subject/exam scope
    }

    // If attempt explicitly records a classId and a specific class is selected, verify it matches
    if (selectedClassId !== 'all' && att.classId && att.classId !== selectedClassId) {
      const examAssignedToSelected =
        exam.classId === selectedClassId || exam.classIds?.includes(selectedClassId);
      if (!examAssignedToSelected) continue;
    }

    const timeStr = att.submitTime || att.updatedAt || att.createdAt;
    const timestampMs = timeStr ? new Date(timeStr).getTime() : 0;
    if (cutoffMs !== null && timestampMs > 0 && timestampMs < cutoffMs) {
      continue;
    }

    // Check if confirmed graded
    const hasNumericScore = typeof att.score === 'number' && !Number.isNaN(att.score);
    const attGradingStatus = (att as ExamAttempt & { gradingStatus?: string }).gradingStatus;
    const isSubmittedOrGraded =
      att.status === 'graded' ||
      att.status === 'submitted' ||
      attGradingStatus === 'auto_graded' ||
      attGradingStatus === 'graded';
    const isPendingManual = attGradingStatus === 'pending_manual' && att.status !== 'graded';

    if (!isSubmittedOrGraded || !hasNumericScore || isPendingManual) {
      if (att.status === 'submitted' || att.status === 'in_progress') {
        ungradedSubmissionsExcludedCount++;
        ungradedCountByStudent.set(
          canonicalStudentId,
          (ungradedCountByStudent.get(canonicalStudentId) || 0) + 1
        );
      }
      continue;
    }

    const dedupKey = `${canonicalStudentId}__exam__${exam.id}`;
    const existing = latestGradedExamAttemptMap.get(dedupKey);
    if (existing) {
      duplicateSubmissionsDeduplicatedCount++;
      if (timestampMs >= existing.timestampMs) {
        latestGradedExamAttemptMap.set(dedupKey, {
          attempt: att,
          exam,
          canonicalStudentId,
          timestampMs
        });
      }
    } else {
      latestGradedExamAttemptMap.set(dedupKey, {
        attempt: att,
        exam,
        canonicalStudentId,
        timestampMs
      });
    }
  }

  // Map key: `${canonicalStudentId}__hw__${asg.id}`
  const latestGradedHomeworkMap = new Map<string, { submission: HomeworkSubmission; assignment: Assignment; canonicalStudentId: string; timestampMs: number }>();

  for (const sub of homeworkSubmissions) {
    const canonicalStudentId = resolveToCanonicalId(sub.studentId);
    if (!canonicalStudentId || !enrolledStudentById.has(canonicalStudentId)) {
      continue;
    }

    const asg = scopedAssignmentById.get(sub.assignmentId);
    if (!asg) {
      continue;
    }

    const timeStr = sub.gradedAt || sub.submittedAt;
    const timestampMs = timeStr ? new Date(timeStr).getTime() : 0;
    if (cutoffMs !== null && timestampMs > 0 && timestampMs < cutoffMs) {
      continue;
    }

    const isGraded =
      sub.status === 'graded' && typeof sub.grade === 'number' && !Number.isNaN(sub.grade);
    if (!isGraded) {
      ungradedSubmissionsExcludedCount++;
      ungradedCountByStudent.set(
        canonicalStudentId,
        (ungradedCountByStudent.get(canonicalStudentId) || 0) + 1
      );
      continue;
    }

    const dedupKey = `${canonicalStudentId}__hw__${asg.id}`;
    const existing = latestGradedHomeworkMap.get(dedupKey);
    if (existing) {
      duplicateSubmissionsDeduplicatedCount++;
      if (timestampMs >= existing.timestampMs) {
        latestGradedHomeworkMap.set(dedupKey, {
          submission: sub,
          assignment: asg,
          canonicalStudentId,
          timestampMs
        });
      }
    } else {
      latestGradedHomeworkMap.set(dedupKey, {
        submission: sub,
        assignment: asg,
        canonicalStudentId,
        timestampMs
      });
    }
  }

  // Convert deduplicated graded attempts & homework into unified ScoredAssessmentItems
  const scoredItems: ScoredAssessmentItem[] = [];
  const includedExamIds = new Set<string>();
  const includedHomeworkIds = new Set<string>();

  for (const { attempt, exam, canonicalStudentId } of latestGradedExamAttemptMap.values()) {
    const stu = enrolledStudentById.get(canonicalStudentId)!;
    const maxScore =
      typeof attempt.maxScore === 'number' && attempt.maxScore > 0
        ? attempt.maxScore
        : typeof exam.totalPoints === 'number' && exam.totalPoints > 0
        ? exam.totalPoints
        : 10;
    const rawScore = Math.max(0, Number(attempt.score || 0));
    const score10 = Number(Math.min(10, (rawScore / maxScore) * 10).toFixed(2));
    const subObj = subjectById.get(exam.subjectId);
    includedExamIds.add(exam.id);

    scoredItems.push({
      assessmentId: exam.id,
      assessmentType: 'exam',
      title: exam.title || attempt.examTitle || 'Bài kiểm tra',
      subjectId: exam.subjectId,
      subjectName: subObj?.name || exam.subjectName || 'Môn học',
      classIds: Array.from(
        new Set([...(exam.classId ? [exam.classId] : []), ...(exam.classIds || [])])
      ),
      studentId: canonicalStudentId,
      studentName: stu.fullName,
      rawScore,
      maxScore,
      score10,
      submittedAt: attempt.submitTime || attempt.updatedAt || attempt.createdAt,
      attempt
    });
  }

  for (const { submission, assignment, canonicalStudentId } of latestGradedHomeworkMap.values()) {
    const stu = enrolledStudentById.get(canonicalStudentId)!;
    const maxScore =
      typeof assignment.totalPoints === 'number' && assignment.totalPoints > 0
        ? assignment.totalPoints
        : 10;
    const rawScore = Math.max(0, Number(submission.grade || 0));
    const score10 = Number(Math.min(10, (rawScore / maxScore) * 10).toFixed(2));
    const subObj = subjectById.get(assignment.subjectId);
    includedHomeworkIds.add(assignment.id);

    scoredItems.push({
      assessmentId: assignment.id,
      assessmentType: 'homework',
      title: assignment.title || 'Bài tập về nhà',
      subjectId: assignment.subjectId,
      subjectName: subObj?.name || assignment.subjectName || 'Môn học',
      classIds: Array.from(
        new Set([...(assignment.classId ? [assignment.classId] : []), ...(assignment.classIds || [])])
      ),
      studentId: canonicalStudentId,
      studentName: stu.fullName,
      rawScore,
      maxScore,
      score10,
      submittedAt: submission.gradedAt || submission.submittedAt,
      submission
    });
  }

  // 5. Evaluate Question-Level & Topic-Level Performance from Real Graded Exam Attempts
  let totalQuestionsEvaluated = 0;
  let taggedQuestionsEvaluated = 0;

  interface RawQuestionEval {
    studentId: string;
    studentName: string;
    examId: string;
    examTitle: string;
    subjectId: string;
    subjectName: string;
    questionId: string;
    questionText: string;
    topicId?: string;
    topicName?: string;
    difficulty: DifficultyLevel;
    isCorrect: boolean;
    score10Equivalent: number;
    explanation?: string;
    submittedAt: string;
  }

  const questionEvaluations: RawQuestionEval[] = [];

  for (const { attempt, exam, canonicalStudentId } of latestGradedExamAttemptMap.values()) {
    const stu = enrolledStudentById.get(canonicalStudentId)!;
    const rawQuestionIds = (exam as Examination & { questionIds?: string[] }).questionIds;
    const examQuestions: Question[] = Array.isArray(exam.questions) && exam.questions.length > 0
      ? exam.questions
      : (Array.isArray(rawQuestionIds) ? rawQuestionIds : [])
          .map((qid: string) => questionById.get(qid))
          .filter((q): q is Question => Boolean(q));

    const examQuestionById = new Map<string, Question>();
    examQuestions.forEach(q => examQuestionById.set(q.id, q));

    const subName =
      subjectById.get(exam.subjectId)?.name || exam.subjectName || 'Môn học';

    const gradingResultsMap = new Map<string, QuestionGradingResult>();
    if (Array.isArray(attempt.gradingResults)) {
      for (const gr of attempt.gradingResults) {
        if (gr && gr.questionId) {
          gradingResultsMap.set(gr.questionId, gr);
        }
      }
    }

    // Iterate over exam questions (or gradingResults if examQuestions wasn't embedded)
    const questionIdsToProcess =
      examQuestions.length > 0
        ? examQuestions.map(q => q.id)
        : Array.from(gradingResultsMap.keys());

    for (const qId of questionIdsToProcess) {
      const qObj = examQuestionById.get(qId) || questionById.get(qId);
      const gr = gradingResultsMap.get(qId);

      // Resolve topic tag ONLY if genuinely tagged on the question or gradingResult
      let resolvedTopicId: string | undefined;
      let resolvedTopicName: string | undefined;

      const rawTopicId = qObj?.topicId || gr?.topicId;
      const rawTopicName = qObj?.topicName || qObj?.topic || gr?.topicName;

      if (rawTopicId && topicById.has(rawTopicId)) {
        const t = topicById.get(rawTopicId)!;
        resolvedTopicId = t.id;
        resolvedTopicName = t.name;
      } else if (rawTopicName && rawTopicName.trim()) {
        const matchedTopic = topicByNameLower.get(rawTopicName.trim().toLowerCase());
        if (matchedTopic) {
          resolvedTopicId = matchedTopic.id;
          resolvedTopicName = matchedTopic.name;
        } else {
          resolvedTopicId = rawTopicId || `topic_${rawTopicName.trim().toLowerCase().replace(/\s+/g, '_')}`;
          resolvedTopicName = rawTopicName.trim();
        }
      }

      // If filtering by a specific topicId, skip questions not in that topic
      if (selectedTopicId !== 'all' && resolvedTopicId !== selectedTopicId) {
        continue;
      }

      let isCorrect = false;
      let score10Equivalent = 0;

      if (gr) {
        isCorrect = Boolean(gr.isCorrect);
        const maxPts = (gr.maxScore ?? gr.maxPoints ?? qObj?.points ?? 1) || 1;
        const earnedPts = gr.score ?? gr.earnedPoints ?? (isCorrect ? maxPts : 0);
        score10Equivalent = Math.min(10, Math.max(0, (earnedPts / maxPts) * 10));
      } else if (qObj && attempt.answers && qId in attempt.answers) {
        isCorrect = evaluateFallbackQuestionCorrectness(qObj, attempt.answers[qId]);
        score10Equivalent = isCorrect ? 10 : 0;
      } else if (qObj && attempt.answers) {
        isCorrect = false;
        score10Equivalent = 0;
      } else {
        continue;
      }

      totalQuestionsEvaluated++;
      if (resolvedTopicId && resolvedTopicName) {
        taggedQuestionsEvaluated++;
      }

      questionEvaluations.push({
        studentId: canonicalStudentId,
        studentName: stu.fullName,
        examId: exam.id,
        examTitle: exam.title || attempt.examTitle || 'Bài kiểm tra',
        subjectId: exam.subjectId,
        subjectName: subName,
        questionId: qId,
        questionText: qObj?.questionText || qObj?.content || `Câu hỏi #${qId}`,
        topicId: resolvedTopicId,
        topicName: resolvedTopicName,
        difficulty: qObj?.difficulty || gr?.difficulty || 'medium',
        isCorrect,
        score10Equivalent,
        explanation: qObj?.explanation || gr?.explanation,
        submittedAt: attempt.submitTime || attempt.updatedAt || attempt.createdAt
      });
    }
  }

  // 6. Aggregate Question-Level Accuracy & Common Mistakes
  const questionStatsMap = new Map<string, QuestionAnalyticsSummary>();
  for (const qe of questionEvaluations) {
    const existing = questionStatsMap.get(qe.questionId);
    if (!existing) {
      questionStatsMap.set(qe.questionId, {
        questionId: qe.questionId,
        questionText: qe.questionText,
        examId: qe.examId,
        examTitle: qe.examTitle,
        subjectId: qe.subjectId,
        subjectName: qe.subjectName,
        topicId: qe.topicId,
        topicName: qe.topicName,
        difficulty: qe.difficulty,
        totalResponses: 1,
        correctCount: qe.isCorrect ? 1 : 0,
        incorrectCount: qe.isCorrect ? 0 : 1,
        accuracyRate: qe.isCorrect ? 100 : 0,
        errorRate: qe.isCorrect ? 0 : 100,
        explanation: qe.explanation
      });
    } else {
      existing.totalResponses += 1;
      if (qe.isCorrect) existing.correctCount += 1;
      else existing.incorrectCount += 1;
      existing.accuracyRate = Math.round((existing.correctCount / existing.totalResponses) * 100);
      existing.errorRate = 100 - existing.accuracyRate;
    }
  }

  const questionAccuracyList = Array.from(questionStatsMap.values()).sort(
    (a, b) => a.accuracyRate - b.accuracyRate || b.incorrectCount - a.incorrectCount
  );
  const commonMistakesList = questionAccuracyList.filter(q => q.incorrectCount > 0);

  // 7. Aggregate Topic-Level Performance (ONLY from genuinely topic-tagged questions)
  const hasTopicTags = taggedQuestionsEvaluated > 0;
  const hasGradedResults = scoredItems.length > 0;

  let topicDiagnosisUnavailableReason: string | null = null;
  if (hasGradedResults && !hasTopicTags) {
    topicDiagnosisUnavailableReason = TOPIC_TAGS_UNAVAILABLE_MESSAGE;
  }

  // Per-(student, topic) aggregation to produce real StudentTopicStat and StudentWeakness records
  const studentTopicAggMap = new Map<
    string,
    {
      studentId: string;
      studentName: string;
      subjectId: string;
      subjectName: string;
      topicId: string;
      topicName: string;
      total: number;
      correct: number;
      easyTotal: number;
      easyCorrect: number;
      medTotal: number;
      medCorrect: number;
      hardTotal: number;
      hardCorrect: number;
      scores10: Array<{ score: number; timeMs: number }>;
      lastEvaluatedAt: string;
    }
  >();

  // Class-wide topic aggregation
  const classTopicAggMap = new Map<
    string,
    {
      topicId: string;
      topicName: string;
      subjectId: string;
      subjectName: string;
      totalQuestions: number;
      correctAnswers: number;
      easyTotal: number;
      easyCorrect: number;
      medTotal: number;
      medCorrect: number;
      hardTotal: number;
      hardCorrect: number;
      studentIds: Set<string>;
      chronologicalCorrectness: Array<{ isCorrect: boolean; timeMs: number }>;
    }
  >();

  for (const qe of questionEvaluations) {
    if (!qe.topicId || !qe.topicName) continue; // Never fabricate topics for untagged questions!

    const timeMs = qe.submittedAt ? new Date(qe.submittedAt).getTime() : 0;
    const stuTopicKey = `${qe.studentId}__${qe.topicId}`;
    let stEntry = studentTopicAggMap.get(stuTopicKey);
    if (!stEntry) {
      stEntry = {
        studentId: qe.studentId,
        studentName: qe.studentName,
        subjectId: qe.subjectId,
        subjectName: qe.subjectName,
        topicId: qe.topicId,
        topicName: qe.topicName,
        total: 0,
        correct: 0,
        easyTotal: 0,
        easyCorrect: 0,
        medTotal: 0,
        medCorrect: 0,
        hardTotal: 0,
        hardCorrect: 0,
        scores10: [],
        lastEvaluatedAt: qe.submittedAt
      };
      studentTopicAggMap.set(stuTopicKey, stEntry);
    }

    stEntry.total += 1;
    if (qe.isCorrect) stEntry.correct += 1;
    if (qe.difficulty === 'easy') {
      stEntry.easyTotal += 1;
      if (qe.isCorrect) stEntry.easyCorrect += 1;
    } else if (qe.difficulty === 'hard') {
      stEntry.hardTotal += 1;
      if (qe.isCorrect) stEntry.hardCorrect += 1;
    } else {
      stEntry.medTotal += 1;
      if (qe.isCorrect) stEntry.medCorrect += 1;
    }
    stEntry.scores10.push({ score: qe.score10Equivalent, timeMs });
    if (qe.submittedAt > stEntry.lastEvaluatedAt) {
      stEntry.lastEvaluatedAt = qe.submittedAt;
    }

    let clsTopic = classTopicAggMap.get(qe.topicId);
    if (!clsTopic) {
      clsTopic = {
        topicId: qe.topicId,
        topicName: qe.topicName,
        subjectId: qe.subjectId,
        subjectName: qe.subjectName,
        totalQuestions: 0,
        correctAnswers: 0,
        easyTotal: 0,
        easyCorrect: 0,
        medTotal: 0,
        medCorrect: 0,
        hardTotal: 0,
        hardCorrect: 0,
        studentIds: new Set<string>(),
        chronologicalCorrectness: []
      };
      classTopicAggMap.set(qe.topicId, clsTopic);
    }

    clsTopic.totalQuestions += 1;
    if (qe.isCorrect) clsTopic.correctAnswers += 1;
    if (qe.difficulty === 'easy') {
      clsTopic.easyTotal += 1;
      if (qe.isCorrect) clsTopic.easyCorrect += 1;
    } else if (qe.difficulty === 'hard') {
      clsTopic.hardTotal += 1;
      if (qe.isCorrect) clsTopic.hardCorrect += 1;
    } else {
      clsTopic.medTotal += 1;
      if (qe.isCorrect) clsTopic.medCorrect += 1;
    }
    clsTopic.studentIds.add(qe.studentId);
    clsTopic.chronologicalCorrectness.push({ isCorrect: qe.isCorrect, timeMs });
  }

  const classifyMastery = (total: number, accuracy: number): MasteryStatus => {
    if (total < 2) return 'Insufficient data';
    if (accuracy >= 75) return 'Strong';
    if (accuracy >= 50) return 'Developing';
    return 'Needs improvement';
  };

  const computedTopicStats: StudentTopicStat[] = [];
  const computedWeaknesses: StudentWeakness[] = [];

  for (const st of studentTopicAggMap.values()) {
    const accuracyRate = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
    const averageScore = Number((accuracyRate / 10).toFixed(1));
    const status = classifyMastery(st.total, accuracyRate);

    const sortedScores = [...st.scores10].sort((a, b) => a.timeMs - b.timeMs).map(x => x.score);
    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    if (sortedScores.length >= 2) {
      const mid = Math.floor(sortedScores.length / 2);
      const firstHalfAvg =
        sortedScores.slice(0, mid).reduce((s, v) => s + v, 0) / mid;
      const secondHalfAvg =
        sortedScores.slice(mid).reduce((s, v) => s + v, 0) / (sortedScores.length - mid);
      if (secondHalfAvg - firstHalfAvg >= 1.5) trend = 'improving';
      else if (firstHalfAvg - secondHalfAvg >= 1.5) trend = 'declining';
    }

    const easyAccuracy = st.easyTotal > 0 ? Math.round((st.easyCorrect / st.easyTotal) * 100) : 0;
    const medAccuracy = st.medTotal > 0 ? Math.round((st.medCorrect / st.medTotal) * 100) : 0;
    const hardAccuracy = st.hardTotal > 0 ? Math.round((st.hardCorrect / st.hardTotal) * 100) : 0;

    computedTopicStats.push({
      id: `${st.studentId}_${st.topicId}`,
      studentId: st.studentId,
      studentName: st.studentName,
      subjectId: st.subjectId,
      subjectName: st.subjectName,
      topicId: st.topicId,
      topicName: st.topicName,
      totalQuestions: st.total,
      correctAnswers: st.correct,
      incorrectAnswers: st.total - st.correct,
      accuracyRate,
      averageScore,
      easyQuestions: { total: st.easyTotal, correct: st.easyCorrect, accuracy: easyAccuracy },
      mediumQuestions: { total: st.medTotal, correct: st.medCorrect, accuracy: medAccuracy },
      hardQuestions: { total: st.hardTotal, correct: st.hardCorrect, accuracy: hardAccuracy },
      recentScores: sortedScores.slice(-5),
      trend,
      status,
      evidenceCount: st.total,
      lastEvaluatedAt: st.lastEvaluatedAt,
      updatedAt: computedAt
    });

    if (accuracyRate < 50 && st.total >= 1) {
      let struggledDifficulty: DifficultyLevel = 'medium';
      if (st.easyTotal > 0 && easyAccuracy < 50) struggledDifficulty = 'easy';
      else if (st.hardTotal > 0 && hardAccuracy < 50 && medAccuracy >= 50) struggledDifficulty = 'hard';

      computedWeaknesses.push({
        id: `wk_${st.studentId}_${st.topicId}`,
        studentId: st.studentId,
        studentName: st.studentName,
        subjectId: st.subjectId,
        subjectName: st.subjectName,
        topicId: st.topicId,
        topicName: st.topicName,
        struggledDifficulty,
        status: 'Needs improvement',
        trend,
        evidenceCount: st.total,
        errorPatternDescription: `Đạt ${accuracyRate}% (${st.correct}/${st.total} câu đúng) ở chuyên đề "${st.topicName}"`,
        recommendedAction: `Ôn tập kiến thức trọng tâm chuyên đề "${st.topicName}" và làm bộ câu hỏi củng cố.`,
        detectedAt: st.lastEvaluatedAt,
        updatedAt: computedAt
      });
    }
  }

  const topicPerformanceList: TopicAnalyticsSummary[] = Array.from(classTopicAggMap.values())
    .map(ct => {
      const accuracy =
        ct.totalQuestions > 0 ? Math.round((ct.correctAnswers / ct.totalQuestions) * 100) : 0;
      const status = classifyMastery(ct.totalQuestions, accuracy);
      const sorted = [...ct.chronologicalCorrectness].sort((a, b) => a.timeMs - b.timeMs);
      let trend: 'improving' | 'declining' | 'stable' = 'stable';
      if (sorted.length >= 4) {
        const mid = Math.floor(sorted.length / 2);
        const firstAcc =
          sorted.slice(0, mid).filter(x => x.isCorrect).length / mid;
        const secondAcc =
          sorted.slice(mid).filter(x => x.isCorrect).length / (sorted.length - mid);
        if (secondAcc - firstAcc >= 0.15) trend = 'improving';
        else if (firstAcc - secondAcc >= 0.15) trend = 'declining';
      }

      return {
        topicId: ct.topicId,
        topicName: ct.topicName,
        subjectId: ct.subjectId,
        subjectName: ct.subjectName,
        totalQuestions: ct.totalQuestions,
        correctAnswers: ct.correctAnswers,
        incorrectAnswers: ct.totalQuestions - ct.correctAnswers,
        accuracy,
        studentCount: ct.studentIds.size,
        status,
        trend,
        easyAccuracy:
          ct.easyTotal > 0 ? Math.round((ct.easyCorrect / ct.easyTotal) * 100) : 0,
        mediumAccuracy:
          ct.medTotal > 0 ? Math.round((ct.medCorrect / ct.medTotal) * 100) : 0,
        hardAccuracy:
          ct.hardTotal > 0 ? Math.round((ct.hardCorrect / ct.hardTotal) * 100) : 0
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy);

  const mostDifficultTopics = topicPerformanceList.filter(t => t.accuracy < 60);
  const strongestTopics = [...topicPerformanceList]
    .filter(t => t.accuracy >= 70)
    .sort((a, b) => b.accuracy - a.accuracy);

  // 8. Compute Per-Student Performance Summaries & Class Average Score
  const itemsByStudent = new Map<string, ScoredAssessmentItem[]>();
  for (const item of scoredItems) {
    const list = itemsByStudent.get(item.studentId) || [];
    list.push(item);
    itemsByStudent.set(item.studentId, list);
  }

  // First pass: calculate each student's exact average score from their graded items in scope
  const rawStudentAverages: number[] = [];
  for (const stu of enrolledStudents) {
    const stuItems = itemsByStudent.get(stu.id) || [];
    if (stuItems.length > 0) {
      const avg = Number(
        (stuItems.reduce((sum, x) => sum + x.score10, 0) / stuItems.length).toFixed(2)
      );
      rawStudentAverages.push(avg);
    }
  }

  const classAverageScore =
    rawStudentAverages.length > 0
      ? Number(
          (
            rawStudentAverages.reduce((sum, v) => sum + v, 0) / rawStudentAverages.length
          ).toFixed(2)
        )
      : null;

  const submissionAverageScore =
    scoredItems.length > 0
      ? Number(
          (
            scoredItems.reduce((sum, item) => sum + item.score10, 0) / scoredItems.length
          ).toFixed(2)
        )
      : null;

  const passRate =
    rawStudentAverages.length > 0
      ? Math.round(
          (rawStudentAverages.filter(avg => avg >= 5.0).length / rawStudentAverages.length) * 100
        )
      : null;

  const studentPerformanceList: StudentAnalyticsSummary[] = enrolledStudents.map(stu => {
    const stuItems = (itemsByStudent.get(stu.id) || []).sort(
      (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
    );
    const gradedExamCount = stuItems.filter(i => i.assessmentType === 'exam').length;
    const gradedHomeworkCount = stuItems.filter(i => i.assessmentType === 'homework').length;
    const totalGradedCount = stuItems.length;
    const ungradedSubmittedCount = ungradedCountByStudent.get(stu.id) || 0;

    const averageScore =
      totalGradedCount > 0
        ? Number((stuItems.reduce((sum, i) => sum + i.score10, 0) / totalGradedCount).toFixed(2))
        : null;

    const scores = stuItems.map(i => i.score10);
    const minScore = scores.length > 0 ? Math.min(...scores) : null;
    const maxScore = scores.length > 0 ? Math.max(...scores) : null;

    let trend: 'improving' | 'declining' | 'stable' | 'insufficient_data' = 'insufficient_data';
    let trendDelta: number | null = null;

    if (scores.length >= 2) {
      const prevScore = scores[scores.length - 2];
      const latestScore = scores[scores.length - 1];
      trendDelta = Number((latestScore - prevScore).toFixed(2));
      if (trendDelta >= 0.5) trend = 'improving';
      else if (trendDelta <= -0.5) trend = 'declining';
      else trend = 'stable';
    }

    const stuTopics = computedTopicStats.filter(t => t.studentId === stu.id);
    const weakTopics = stuTopics
      .filter(t => t.accuracyRate < 50)
      .map(t => ({
        topicId: t.topicId,
        topicName: t.topicName,
        subjectName: t.subjectName || 'Môn học',
        correct: t.correctAnswers,
        total: t.totalQuestions,
        accuracy: t.accuracyRate
      }))
      .sort((a, b) => a.accuracy - b.accuracy);

    const strongTopics = stuTopics
      .filter(t => t.accuracyRate >= 75)
      .map(t => ({
        topicId: t.topicId,
        topicName: t.topicName,
        subjectName: t.subjectName || 'Môn học',
        correct: t.correctAnswers,
        total: t.totalQuestions,
        accuracy: t.accuracyRate
      }))
      .sort((a, b) => b.accuracy - a.accuracy);

    const supportReasons: string[] = [];
    if (averageScore !== null && averageScore < 5.0) {
      supportReasons.push(
        `Điểm trung bình đạt ${averageScore.toFixed(1)}/10 (dưới ngưỡng đạt 5.0 qua ${totalGradedCount} bài đã chấm)`
      );
    } else if (
      averageScore !== null &&
      classAverageScore !== null &&
      averageScore < 6.5 &&
      classAverageScore - averageScore >= 1.0
    ) {
      supportReasons.push(
        `Điểm trung bình (${averageScore.toFixed(1)}/10) thấp hơn trung bình lớp (${classAverageScore.toFixed(1)}/10) là ${(classAverageScore - averageScore).toFixed(1)} điểm`
      );
    }

    if (trend === 'declining' && trendDelta !== null && stuItems.length >= 2) {
      const prevItem = stuItems[stuItems.length - 2];
      const latestItem = stuItems[stuItems.length - 1];
      supportReasons.push(
        `Điểm giảm ${Math.abs(trendDelta).toFixed(1)} điểm giữa 2 bài gần nhất: từ ${prevItem.score10.toFixed(1)} (${prevItem.title}) xuống ${latestItem.score10.toFixed(1)} (${latestItem.title})`
      );
    }

    for (const wt of weakTopics.slice(0, 2)) {
      supportReasons.push(
        `Chuyên đề "${wt.topicName}" đạt ${wt.accuracy}% (${wt.correct}/${wt.total} câu đúng)`
      );
    }

    // Also ensure students with <50% accuracy on untagged exam questions are flagged with evidence
    if (supportReasons.length === 0 && totalGradedCount > 0 && averageScore !== null && averageScore < 6.0) {
      supportReasons.push(
        `Điểm trung bình ở mức trung bình yếu (${averageScore.toFixed(1)}/10 qua ${totalGradedCount} bài đã chấm)`
      );
    }

    const needsSupport = totalGradedCount > 0 && supportReasons.length > 0;

    return {
      student: stu,
      classNames: studentClassNamesMap.get(stu.id) || [],
      gradedExamCount,
      gradedHomeworkCount,
      totalGradedCount,
      ungradedSubmittedCount,
      averageScore,
      minScore,
      maxScore,
      recentScores: stuItems.map(i => ({
        assessmentId: i.assessmentId,
        title: i.title,
        score10: i.score10,
        date: i.submittedAt,
        type: i.assessmentType,
        subjectId: i.subjectId,
        subjectName: i.subjectName
      })),
      trend,
      trendDelta,
      weakTopics,
      strongTopics,
      needsSupport,
      supportReasons
    };
  });

  const studentsNeedingSupport = studentPerformanceList
    .filter(s => s.needsSupport)
    .sort((a, b) => (a.averageScore ?? 10) - (b.averageScore ?? 10));

  // 9. Score Distribution (only among students who actually have graded scores!)
  const scoredStudentsCount = rawStudentAverages.length;
  const distBuckets = [
    { grade: 'Giỏi (8.0 - 10)', shortLabel: 'Giỏi', count: 0, percentage: 0, fill: '#10b981' },
    { grade: 'Khá (6.5 - 7.9)', shortLabel: 'Khá', count: 0, percentage: 0, fill: '#3b82f6' },
    { grade: 'Trung bình (5.0 - 6.4)', shortLabel: 'Trung bình', count: 0, percentage: 0, fill: '#f59e0b' },
    { grade: 'Yếu / Cần cố gắng (< 5.0)', shortLabel: 'Cần cố gắng', count: 0, percentage: 0, fill: '#ef4444' }
  ];

  for (const avg of rawStudentAverages) {
    if (avg >= 8.0) distBuckets[0].count++;
    else if (avg >= 6.5) distBuckets[1].count++;
    else if (avg >= 5.0) distBuckets[2].count++;
    else distBuckets[3].count++;
  }
  if (scoredStudentsCount > 0) {
    distBuckets.forEach(b => {
      b.percentage = Math.round((b.count / scoredStudentsCount) * 100);
    });
  }

  // 10. Performance Trends Over Time (grouped by assessment in chronological order)
  const assessmentGroupMap = new Map<
    string,
    {
      assessmentId: string;
      title: string;
      type: 'exam' | 'homework';
      subjectName: string;
      latestDate: string;
      scores10: number[];
    }
  >();

  for (const item of scoredItems) {
    const key = `${item.assessmentType}__${item.assessmentId}`;
    const existing = assessmentGroupMap.get(key);
    if (!existing) {
      assessmentGroupMap.set(key, {
        assessmentId: item.assessmentId,
        title: item.title,
        type: item.assessmentType,
        subjectName: item.subjectName,
        latestDate: item.submittedAt,
        scores10: [item.score10]
      });
    } else {
      existing.scores10.push(item.score10);
      if (item.submittedAt > existing.latestDate) {
        existing.latestDate = item.submittedAt;
      }
    }
  }

  const performanceTrends: AssessmentTrendPoint[] = Array.from(assessmentGroupMap.values())
    .sort((a, b) => new Date(a.latestDate).getTime() - new Date(b.latestDate).getTime())
    .map(g => {
      const avg = Number(
        (g.scores10.reduce((sum, v) => sum + v, 0) / g.scores10.length).toFixed(2)
      );
      const d = g.latestDate ? new Date(g.latestDate) : new Date();
      return {
        assessmentId: g.assessmentId,
        title: g.title,
        type: g.type,
        subjectName: g.subjectName,
        date: g.latestDate,
        formattedDate: Number.isNaN(d.getTime())
          ? 'N/A'
          : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
        averageScore10: avg,
        minScore10: Number(Math.min(...g.scores10).toFixed(2)),
        maxScore10: Number(Math.max(...g.scores10).toFixed(2)),
        participantCount: g.scores10.length
      };
    });

  // 11. Build Deterministic, Evidence-Backed Diagnoses (ONLY when hasGradedResults === true)
  const dataBackedDiagnoses: EvidenceBackedDiagnosisItem[] = [];
  if (hasGradedResults) {
    if (classAverageScore !== null) {
      const belowPassCount = distBuckets[3].count;
      const highCount = distBuckets[0].count;
      dataBackedDiagnoses.push({
        id: 'diag_class_overview',
        category: classAverageScore >= 6.5 ? 'strength' : 'weakness',
        title: `Điểm trung bình thực tế: ${classAverageScore.toFixed(2)}/10 (Tỉ lệ đạt: ${passRate}%)`,
        description:
          classAverageScore >= 6.5
            ? `Năng lực chung của học sinh trong phạm vi lọc đạt mức Khá/Giỏi.`
            : `Điểm trung bình của lớp đang ở mức cần củng cố thêm kiến thức nền tảng.`,
        evidenceCitation: `Tính trên ${scoredStudentsCount}/${enrolledStudents.length} học sinh có kết quả chấm điểm (${includedExamIds.size} đề kiểm tra, ${includedHomeworkIds.size} bài tập; ${highCount} HS Giỏi >=8.0, ${belowPassCount} HS dưới 5.0).`,
        severity: classAverageScore < 5.0 ? 'high' : classAverageScore < 6.5 ? 'medium' : 'info'
      });
    }

    if (performanceTrends.length >= 2) {
      const firstAss = performanceTrends[0];
      const lastAss = performanceTrends[performanceTrends.length - 1];
      const delta = Number((lastAss.averageScore10 - firstAss.averageScore10).toFixed(2));
      if (Math.abs(delta) >= 0.3) {
        dataBackedDiagnoses.push({
          id: 'diag_trend',
          category: delta > 0 ? 'strength' : 'decline',
          title:
            delta > 0
              ? `Xu hướng điểm trung bình tăng +${delta.toFixed(2)} điểm`
              : `Xu hướng điểm trung bình giảm ${delta.toFixed(2)} điểm qua các đợt đánh giá`,
          description:
            delta > 0
              ? `Kết quả làm bài của học sinh có sự cải thiện tích cực giữa các bài đánh giá.`
              : `Kết quả bài đánh giá gần nhất giảm so với đợt đầu, cần rà soát các câu hỏi học sinh mất điểm nhiều.`,
          evidenceCitation: `Điểm TB thay đổi từ ${firstAss.averageScore10}/10 ("${firstAss.title}", ${firstAss.participantCount} HS) sang ${lastAss.averageScore10}/10 ("${lastAss.title}", ${lastAss.participantCount} HS).`,
          severity: delta < -0.5 ? 'high' : 'low'
        });
      }
    }

    if (!hasTopicTags) {
      dataBackedDiagnoses.push({
        id: 'diag_no_topic_tags',
        category: 'topic_notice',
        title: 'Chẩn đoán theo chuyên đề chưa khả dụng',
        description: TOPIC_TAGS_UNAVAILABLE_MESSAGE,
        evidenceCitation: `Đã chấm ${totalQuestionsEvaluated} lượt câu hỏi nhưng có 0 câu hỏi được gắn nhãn chuyên đề (topicId / topicName).`,
        severity: 'info'
      });
    } else {
      for (const weakTop of mostDifficultTopics.slice(0, 2)) {
        dataBackedDiagnoses.push({
          id: `diag_weak_topic_${weakTop.topicId}`,
          category: 'weakness',
          title: `Chuyên đề cần củng cố: ${weakTop.topicName} (Độ chính xác ${weakTop.accuracy}%)`,
          description: `Học sinh trả lời sai ${weakTop.incorrectAnswers}/${weakTop.totalQuestions} lượt câu hỏi thuộc chuyên đề này.`,
          evidenceCitation: `Dữ liệu thực tế từ ${weakTop.studentCount} học sinh: ${weakTop.correctAnswers}/${weakTop.totalQuestions} câu đúng (${weakTop.accuracy}%) ở môn ${weakTop.subjectName}.`,
          severity: weakTop.accuracy < 50 ? 'high' : 'medium'
        });
      }
      for (const strongTop of strongestTopics.slice(0, 1)) {
        dataBackedDiagnoses.push({
          id: `diag_strong_topic_${strongTop.topicId}`,
          category: 'strength',
          title: `Chuyên đề nắm vững: ${strongTop.topicName} (Độ chính xác ${strongTop.accuracy}%)`,
          description: `Đa số học sinh hoàn thành tốt các câu hỏi thuộc chuyên đề "${strongTop.topicName}".`,
          evidenceCitation: `Đạt ${strongTop.correctAnswers}/${strongTop.totalQuestions} câu đúng (${strongTop.accuracy}%) trên ${strongTop.studentCount} học sinh tham gia.`,
          severity: 'info'
        });
      }
    }

    if (studentsNeedingSupport.length > 0) {
      const topSupportNames = studentsNeedingSupport
        .slice(0, 3)
        .map(s => `${s.student.fullName} (${s.averageScore !== null ? `${s.averageScore.toFixed(1)}/10` : 'N/A'})`)
        .join(', ');
      dataBackedDiagnoses.push({
        id: 'diag_students_support',
        category: 'support',
        title: `Phát hiện ${studentsNeedingSupport.length} học sinh cần hỗ trợ kịp thời`,
        description: `Các học sinh này có điểm trung bình dưới ngưỡng đạt, giảm điểm qua các bài thi, hoặc đạt tỉ lệ đúng dưới 50% ở chuyên đề đã kiểm tra.`,
        evidenceCitation: `Học sinh cần lưu ý: ${topSupportNames}${studentsNeedingSupport.length > 3 ? ` và ${studentsNeedingSupport.length - 3} HS khác` : ''}.`,
        severity: 'high'
      });
    }
  }

  const selectedClassName =
    selectedClassId === 'all'
      ? `Tất cả lớp phụ trách (${targetClasses.length} lớp)`
      : classes.find(c => c.id === selectedClassId)?.name || selectedClassId;

  const selectedSubjectName =
    selectedSubjectId === 'all'
      ? 'Tất cả môn học'
      : subjectById.get(selectedSubjectId)?.name || selectedSubjectId;

  const selectedExamTitle =
    selectedExamId === 'all'
      ? 'Tất cả bài kiểm tra & bài tập'
      : examinations.find(e => e.id === selectedExamId)?.title || selectedExamId;

  const scopeMetadata: AnalyticsScopeMetadata = {
    selectedClassId,
    selectedClassName,
    selectedSubjectId,
    selectedSubjectName,
    selectedExamId,
    selectedExamTitle,
    dateRange,
    dateRangeLabel: getDateRangeLabel(dateRange),
    enrolledStudentCount: enrolledStudents.length,
    scoredStudentCount: scoredStudentsCount,
    includedGradedExamsCount: includedExamIds.size,
    includedGradedHomeworkCount: includedHomeworkIds.size,
    totalGradedSubmissionsCount: scoredItems.length,
    ungradedSubmissionsExcludedCount,
    duplicateSubmissionsDeduplicatedCount,
    dataSourcesUsed: [
      'Bài kiểm tra đã chấm điểm (exam_attempts)',
      'Bài tập về nhà đã chấm điểm (homework_submissions)',
      'Danh sách học sinh chính thức của lớp (classes & students)'
    ],
    computedAt
  };

  return {
    isUnauthorized: false,
    hasGradedResults,
    canGenerateDiagnosis: hasGradedResults,
    emptyStateMessage: hasGradedResults ? null : EMPTY_GRADED_RESULTS_MESSAGE,
    hasTopicTags,
    topicDiagnosisUnavailableReason,
    totalQuestionsEvaluated,
    taggedQuestionsEvaluated,
    scopeMetadata,
    enrolledStudents,
    studentPerformanceList,
    studentsNeedingSupport,
    classAverageScore,
    submissionAverageScore,
    passRate,
    scoreDistribution: distBuckets,
    performanceTrends,
    topicPerformanceList,
    mostDifficultTopics,
    strongestTopics,
    questionAccuracyList,
    commonMistakesList,
    computedTopicStats,
    computedWeaknesses,
    dataBackedDiagnoses
  };
}

function createEmptyAnalyticsResult(meta: {
  selectedClassId: string;
  selectedClassName: string;
  selectedSubjectId: string;
  selectedSubjectName: string;
  selectedExamId: string;
  selectedExamTitle: string;
  dateRange: string;
  computedAt: string;
}): RealAnalyticsResult {
  return {
    isUnauthorized: false,
    hasGradedResults: false,
    canGenerateDiagnosis: false,
    emptyStateMessage: EMPTY_GRADED_RESULTS_MESSAGE,
    hasTopicTags: false,
    topicDiagnosisUnavailableReason: null,
    totalQuestionsEvaluated: 0,
    taggedQuestionsEvaluated: 0,
    scopeMetadata: {
      selectedClassId: meta.selectedClassId,
      selectedClassName: meta.selectedClassName,
      selectedSubjectId: meta.selectedSubjectId,
      selectedSubjectName: meta.selectedSubjectName,
      selectedExamId: meta.selectedExamId,
      selectedExamTitle: meta.selectedExamTitle,
      dateRange: meta.dateRange,
      dateRangeLabel: getDateRangeLabel(meta.dateRange),
      enrolledStudentCount: 0,
      scoredStudentCount: 0,
      includedGradedExamsCount: 0,
      includedGradedHomeworkCount: 0,
      totalGradedSubmissionsCount: 0,
      ungradedSubmissionsExcludedCount: 0,
      duplicateSubmissionsDeduplicatedCount: 0,
      dataSourcesUsed: [
        'Bài kiểm tra đã chấm điểm (exam_attempts)',
        'Bài tập về nhà đã chấm điểm (homework_submissions)'
      ],
      computedAt: meta.computedAt
    },
    enrolledStudents: [],
    studentPerformanceList: [],
    studentsNeedingSupport: [],
    classAverageScore: null,
    submissionAverageScore: null,
    passRate: null,
    scoreDistribution: [
      { grade: 'Giỏi (8.0 - 10)', shortLabel: 'Giỏi', count: 0, percentage: 0, fill: '#10b981' },
      { grade: 'Khá (6.5 - 7.9)', shortLabel: 'Khá', count: 0, percentage: 0, fill: '#3b82f6' },
      { grade: 'Trung bình (5.0 - 6.4)', shortLabel: 'Trung bình', count: 0, percentage: 0, fill: '#f59e0b' },
      { grade: 'Yếu / Cần cố gắng (< 5.0)', shortLabel: 'Cần cố gắng', count: 0, percentage: 0, fill: '#ef4444' }
    ],
    performanceTrends: [],
    topicPerformanceList: [],
    mostDifficultTopics: [],
    strongestTopics: [],
    questionAccuracyList: [],
    commonMistakesList: [],
    computedTopicStats: [],
    computedWeaknesses: [],
    dataBackedDiagnoses: []
  };
}
