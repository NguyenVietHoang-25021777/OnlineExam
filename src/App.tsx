import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { TeacherDashboard } from './components/dashboard/TeacherDashboard';
import { StudentDashboard } from './components/dashboard/StudentDashboard';
import { StudentManagement } from './components/students/StudentManagement';
import { ClassManagement } from './components/classes/ClassManagement';
import { SubjectManagement } from './components/subjects/SubjectManagement';
import { DocumentUpload } from './components/documents/DocumentUpload';
import { ExtractionReview } from './components/documents/ExtractionReview';
import { QuestionBank } from './components/questions/QuestionBank';
import { AssignmentsExamsView } from './components/views/AssignmentsExamsView';
import { SecurityPermissionsView } from './components/views/SecurityPermissionsView';
import { StudentClassesView } from './components/views/StudentClassesView';
import { StudentExamsView } from './components/views/StudentExamsView';
import { StudentProfileView } from './components/views/StudentProfileView';
import { PublicLandingPage } from './components/views/PublicLandingPage';
import { AdminDashboard } from './components/views/AdminDashboard';
import { AuthModal } from './components/auth/AuthModal';
import { StudentHomeworkView } from './components/homework/StudentHomeworkView';
import { OnlineExamEngine } from './components/exams/OnlineExamEngine';
import { EssayManualGradingModal } from './components/exams/EssayManualGradingModal';
import { LearningAnalyticsOverview } from './components/analytics/LearningAnalyticsOverview';
import { TeacherAnalyticsView } from './components/analytics/TeacherAnalyticsView';
import { PracticeGeneratorModal } from './components/analytics/PracticeGeneratorModal';
import { GeminiAnalysisModal } from './components/analytics/GeminiAnalysisModal';
import { StudentPracticeSessionModal } from './components/analytics/StudentPracticeSessionModal';
import { StudentAnalyticsDashboard } from './components/analytics/StudentAnalyticsDashboard';
import { ClassAnalyticsDashboard } from './components/analytics/ClassAnalyticsDashboard';
import { FloatingClassChatWidget } from './components/classes/FloatingClassChatWidget';
import { VirtualPhysicsLabView } from './components/physicsLab/VirtualPhysicsLabView';
import { ExamCorrectionWorkspaceView } from './components/correction/ExamCorrectionWorkspaceView';
import { computeTeacherDashboardMetrics } from './utils/dashboardMetrics';
import { computeRealAnalytics, EMPTY_GRADED_RESULTS_MESSAGE } from './utils/analyticsEngine';
import {
  applyClassificationPatchToRecord,
  ClassificationClearableField,
  ClassificationPatch,
} from './utils/practiceClassification';
import {
  fetchStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  fetchClasses,
  fetchTeacherProfilesMap,
  createClass,
  updateClass,
  deleteClass,
  fetchSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  fetchTopics,
  createTopic,
  deleteTopic,
  fetchSkills,
  createSkill,
  deleteSkill,
  syncPhysicsLabCurriculumToFirestore,
  fetchDocuments,
  createUploadedDocument,
  updateUploadedDocument,
  deleteUploadedDocument,
  fetchQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  duplicateQuestion,
  createBulkQuestions,
  seedSampleQuestions,
  seedSampleData,
  fetchExaminations,
  createExamination,
  updateExamination,
  updateExaminationClassification,
  deleteExamination,
  duplicateExamination,
  generateExamFromBank,
  fetchAssignments,
  createAssignment,
  updateAssignment,
  updateAssignmentClassification,
  deleteAssignment,
  fetchHomeworkSubmissions,
  subscribeToHomeworkSubmissions,
  gradeHomework,
  gradeExamAttempt,
  fetchExamAttempts,
  seedSampleExamsAndAssignments,
  fetchStudentTopicStats,
  fetchStudentWeaknesses,
  fetchPracticeSets,
  assignPracticeSet,
  seedPhase4AnalyticsData,
  updateStudentTopicStatsAndWeaknesses,
  fetchClassJoinRequests,
  fetchStudentJoinRequests,
  approveClassJoinRequest,
  rejectClassJoinRequest,
  reconcileClassMemberships,
  removeStudentFromClassMembership,
  startExtractionJob,
  pollExtractionJob,
  retryExtractionJob,
  cancelExtractionJob,
  fetchExtractionJobs
} from './services/dbService';
import {
  Student,
  ClassRoom,
  Subject,
  Topic,
  Skill,
  UploadedDocument,
  Question,
  ExtractedQuestionDraft,
  Examination,
  ExamAttempt,
  Assignment,
  HomeworkSubmission,
  ExamGeneratorCriteria,
  StudentTopicStat,
  StudentWeakness,
  PersonalizedPracticeSet,
  GeminiLearningAnalysis,
  ClassJoinRequest,
  ExtractionJob,
  ExtractionJobMode,
  SharedStimulusGroup,
  UserProfile
} from './types';
import { syncQuestionsAndStimulusGroups } from './utils/sharedStimulus';

import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';

const MainApp: React.FC = () => {
  const {
    currentUser,
    profile,
    effectiveRole,
    isTeacherPendingApproval,
    loading,
    logout
  } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [authModalState, setAuthModalState] = useState<{ open: boolean; mode: 'login' | 'register' } | null>(null);

  // Sync initial tab for Admin
  useEffect(() => {
    if (effectiveRole === 'admin' && (currentTab === 'dashboard' || currentTab === 'student_dashboard')) {
      setCurrentTab('admin_management');
    }
  }, [effectiveRole]);

  // Application Data States
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [teacherProfiles, setTeacherProfiles] = useState<Record<string, UserProfile>>({});
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);

  // Phase 3 States
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [homeworkSubmissions, setHomeworkSubmissions] = useState<HomeworkSubmission[]>([]);
  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [takingExam, setTakingExam] = useState<Examination | null>(null);
  const [isCorrectionWorkspaceOpen, setIsCorrectionWorkspaceOpen] = useState(false);
  const [studentCorrectionExam, setStudentCorrectionExam] = useState<Examination | null>(null);
  const [examSessionOptions, setExamSessionOptions] = useState<{
    mode?: 'resume_or_start' | 'retake' | 'view_result';
    attemptId?: string;
  }>({});
  const [isGeneratingExam, setIsGeneratingExam] = useState(false);

  const handleLaunchExam = useCallback(
    (
      exam: Examination,
      options?: { mode?: 'resume_or_start' | 'retake' | 'view_result'; attemptId?: string }
    ) => {
      setExamSessionOptions(options || { mode: 'resume_or_start' });
      setTakingExam(exam);
    },
    []
  );
  const [assignmentsInitialClassFilter, setAssignmentsInitialClassFilter] = useState<string>('all');

  // Phase 4 States
  const [topicStats, setTopicStats] = useState<StudentTopicStat[]>([]);
  const [weaknesses, setWeaknesses] = useState<StudentWeakness[]>([]);
  const [practiceSets, setPracticeSets] = useState<PersonalizedPracticeSet[]>([]);
  const [activePracticeModal, setActivePracticeModal] = useState<StudentWeakness | null>(null);
  const [activePracticeSession, setActivePracticeSession] = useState<PersonalizedPracticeSet | null>(null);
  const [activeGeminiAnalysis, setActiveGeminiAnalysis] = useState<GeminiLearningAnalysis | null>(null);
  const [loadingGeminiModal, setLoadingGeminiModal] = useState(false);
  const [activeEssayGradingAttempt, setActiveEssayGradingAttempt] = useState<ExamAttempt | null>(null);

  // Extraction Review active session
  const [activeExtraction, setActiveExtraction] = useState<{
    docTitle: string;
    sourceDocId?: string;
    sourceFileName?: string;
    drafts: ExtractedQuestionDraft[];
    stimulusGroups?: SharedStimulusGroup[];
  } | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [joinRequests, setJoinRequests] = useState<ClassJoinRequest[]>([]);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const teacherId = currentUser?.uid || profile?.uid || 'user_guest';

  // Load all data from Firestore
  const loadData = useCallback(async () => {
    // 1. Guard against unauthenticated clients: clean empty state, no mock data injection
    if (!currentUser) {
      setStudents([]);
      setClasses([]);
      setTeacherProfiles({});
      setSubjects([]);
      setTopics([]);
      setSkills([]);
      setDocuments([]);
      setQuestions([]);
      setExaminations([]);
      setAssignments([]);
      setHomeworkSubmissions([]);
      setExamAttempts([]);
      setTopicStats([]);
      setWeaknesses([]);
      setPracticeSets([]);
      setJoinRequests([]);
      setTakingExam(null);
      setExamSessionOptions({});
      setActiveExtraction(null);
      setExtractionJobs({});
      setActivePracticeModal(null);
      setActivePracticeSession(null);
      setActiveGeminiAnalysis(null);
      setActiveEssayGradingAttempt(null);
      setDataError(null);
      setLoadingData(false);
      return;
    }

    // 2. Authenticated Firebase User: Fetch live data from Firestore with auth credentials
    setLoadingData(true);
    setDataError(null);
    let failedCollectionsCount = 0;
    const trackError = (err: any) => {
      failedCollectionsCount += 1;
      console.warn('[Firestore Sync Warning]', err);
      return [];
    };

    try {
      const isStudent = effectiveRole === 'student';
      const [
        stuRes,
        clsRes,
        subRes,
        topRes,
        sklRes,
        docRes,
        qstRes,
        exmRes,
        asgRes,
        hwSubRes,
        attRes,
        statRes,
        weakRes,
        pracRes,
        reqRes
      ] = await Promise.all([
        fetchStudents(teacherId, isStudent).catch(trackError),
        fetchClasses(teacherId, isStudent).catch(trackError),
        fetchSubjects(teacherId, isStudent).catch(trackError),
        fetchTopics(teacherId, undefined, isStudent).catch(() => []),
        fetchSkills(teacherId, undefined, isStudent).catch(() => []),
        isStudent ? Promise.resolve([]) : fetchDocuments(teacherId).catch(() => []),
        isStudent ? Promise.resolve([]) : fetchQuestions(teacherId).catch(() => []),
        fetchExaminations(teacherId, isStudent).catch(trackError),
        fetchAssignments(teacherId, isStudent).catch(trackError),
        (isStudent
          ? fetchHomeworkSubmissions(undefined, currentUser.uid)
          : fetchHomeworkSubmissions(undefined, undefined, teacherId)
        ).catch(() => []),
        (isStudent
          ? fetchExamAttempts(undefined, currentUser.uid)
          : fetchExamAttempts(undefined, undefined, teacherId)
        ).catch(() => []),
        fetchStudentTopicStats().catch(() => []),
        fetchStudentWeaknesses().catch(() => []),
        fetchPracticeSets().catch(() => []),
        (isStudent ? fetchStudentJoinRequests(currentUser.uid) : fetchClassJoinRequests(teacherId)).catch(() => [])
      ]);

      if (failedCollectionsCount >= 3) {
        setDataError(
          'Một số truy vấn dữ liệu gặp sự cố kết nối. Vui lòng nhấn "Thử tải lại dữ liệu" để đồng bộ lại.'
        );
      }

      // Reconcile class memberships between approved joinRequests, classes.studentIds, and students.classIds
      const { reconciledClasses, reconciledStudents } = await reconcileClassMemberships(
        clsRes,
        stuRes,
        reqRes
      );

      // Load creator teacher profiles for all classes so actual teacher display names are always accurate
      const creatorIds = Array.from(
        new Set(
          reconciledClasses
            .map(c => c.createdBy || c.teacherId)
            .filter((id): id is string => Boolean(id && id.trim()))
        )
      );
      const fetchedProfiles: Record<string, UserProfile> = await fetchTeacherProfilesMap(creatorIds).catch(
        () => ({} as Record<string, UserProfile>)
      );
      if (profile && profile.uid) {
        fetchedProfiles[profile.uid] = profile;
      }

      setTeacherProfiles(fetchedProfiles);
      setStudents(reconciledStudents);
      setClasses(reconciledClasses);
      setSubjects(subRes);
      setTopics(topRes);
      setSkills(sklRes);
      setDocuments(docRes);
      setQuestions(qstRes);
      setExaminations(exmRes);
      setAssignments(asgRes);
      setHomeworkSubmissions(hwSubRes);
      setExamAttempts(attRes);
      setTopicStats(statRes);
      setWeaknesses(weakRes);
      setPracticeSets(pracRes);
      setJoinRequests(reqRes);
    } catch (err: any) {
      console.error('Error fetching data:', err);
      setDataError(
        err?.message || 'Không thể tải dữ liệu từ cơ sở dữ liệu. Vui lòng kiểm tra kết nối mạng.'
      );
    } finally {
      setLoadingData(false);
    }
  }, [currentUser, profile, teacherId, effectiveRole]);

  const handleApproveJoinRequest = async (requestId: string) => {
    try {
      const res = await approveClassJoinRequest(requestId, teacherId);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Lỗi khi phê duyệt.', 'error');
    }
  };

  const handleRejectJoinRequest = async (requestId: string) => {
    try {
      const res = await rejectClassJoinRequest(requestId, teacherId);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Lỗi khi từ chối.', 'error');
    }
  };


  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (loading || !currentUser || !profile) return;
    const unsubscribe = subscribeToHomeworkSubmissions(
      liveSubs => {
        setHomeworkSubmissions(prev => {
          const merged = new Map<string, HomeworkSubmission>();
          for (const s of prev) {
            merged.set(s.id, s);
          }
          for (const s of liveSubs) {
            merged.set(s.id, s);
          }
          return Array.from(merged.values()).sort(
            (a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime()
          );
        });
      },
      {
        role: effectiveRole,
        uid: currentUser.uid,
        teacherId
      }
    );
    return () => unsubscribe();
  }, [loading, currentUser?.uid, profile?.uid, effectiveRole, teacherId]);

  // Handle Seeding ~50 students and classes
  const handleSeedData = async () => {
    setIsSeeding(true);
    try {
      const res = await seedSampleData(teacherId);
      await loadData();
      showToast(`Đã khởi tạo thành công ${res.studentsCount} học sinh và ${res.classesCount} lớp học!`);
    } catch (err: any) {
      console.error(err);
      showToast('Khởi tạo dữ liệu mẫu thất bại, vui lòng kiểm tra kết nối Firestore.', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  // Handle Seeding Question Bank
  const handleSeedQuestions = async () => {
    setIsSeeding(true);
    try {
      const count = await seedSampleQuestions(teacherId, subjects);
      const updated = await fetchQuestions(teacherId);
      setQuestions(updated);
      showToast(`Đã nạp ${count} câu hỏi chuẩn hóa mẫu (Toán & Tin) vào Ngân hàng câu hỏi!`);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi nạp câu hỏi mẫu.', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  // Handle Seeding Sample Exams and Homework
  const handleSeedPhase3 = async () => {
    setIsSeeding(true);
    try {
      const res = await seedSampleExamsAndAssignments(teacherId, subjects, classes, questions);
      const [newExams, newAsgs] = await Promise.all([
        fetchExaminations(teacherId),
        fetchAssignments(teacherId)
      ]);
      setExaminations(newExams);
      setAssignments(newAsgs);
      showToast(`Đã nạp ${res.examsCount} đề kiểm tra trực tuyến và ${res.assignmentsCount} bài tập về nhà mẫu!`);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi nạp kỳ thi mẫu.', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  // Handle Seeding Phase 4 Analytics, Weaknesses, and Practice sets
  const handleSeedPhase4 = async () => {
    setIsSeeding(true);
    try {
      const res = await seedPhase4AnalyticsData(
        teacherId,
        students,
        subjects,
        topics,
        skills,
        questions
      );
      const [stats, weaks, practices] = await Promise.all([
        fetchStudentTopicStats(),
        fetchStudentWeaknesses(),
        fetchPracticeSets()
      ]);
      setTopicStats(stats);
      setWeaknesses(weaks);
      setPracticeSets(practices);
      showToast(`Đã nạp thành công ${res.statsCount} chuyên đề năng lực, ${res.weaknessesCount} lỗ hổng kiến thức và ${res.practicesCount} bài luyện tập cá nhân hóa!`);
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi khi nạp dữ liệu thống kê Phase 4.', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  // Handle Gemini Learning Analysis Request (strictly from real graded student data)
  const handleRequestGeminiAnalysis = async (
    studentTarget?: Student,
    scopedContext?: { classId?: string; subjectId?: string }
  ) => {
    const student = studentTarget || currentStudent;
    if (!student) return;

    const stuAnalytics = computeRealAnalytics({
      classes,
      students: [student],
      subjects,
      topics,
      questions,
      examinations,
      assignments,
      examAttempts,
      homeworkSubmissions,
      joinRequests,
      selectedClassId: scopedContext?.classId || 'all',
      selectedSubjectId: scopedContext?.subjectId || 'all',
      viewerRole: effectiveRole,
      viewerUserId: currentUser?.uid,
      viewerStudentId: student.id
    });

    if (!stuAnalytics.hasGradedResults) {
      showToast(EMPTY_GRADED_RESULTS_MESSAGE, 'info');
      return;
    }

    setLoadingGeminiModal(true);
    setActiveGeminiAnalysis(null);
    try {
      const stuSummary = stuAnalytics.studentPerformanceList[0];
      const authToken = await currentUser?.getIdToken().catch(() => null);

      const res = await fetch('/api/ai/learning-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({
          studentName: student.fullName,
          studentId: student.id,
          scopeMetadata: stuAnalytics.scopeMetadata,
          hasTopicTags: stuAnalytics.hasTopicTags,
          averageScore: stuSummary?.averageScore ?? null,
          trend: stuSummary?.trend ?? 'insufficient_data',
          trendDelta: stuSummary?.trendDelta ?? null,
          supportReasons: stuSummary?.supportReasons ?? [],
          topicStats: stuAnalytics.computedTopicStats,
          weaknesses: stuAnalytics.computedWeaknesses,
          recentAttempts: (stuSummary?.recentScores || []).map(rs => ({
            examTitle: rs.title,
            score: rs.score10,
            maxScore: 10,
            percentage: Math.round(rs.score10 * 10),
            date: rs.date,
            subjectName: rs.subjectName,
            type: rs.type
          })),
          questionMistakes: stuAnalytics.commonMistakesList.slice(0, 8)
        })
      });

      const data = await res.json();
      if (data.success) {
        setActiveGeminiAnalysis(data);
      } else {
        showToast(data.error || 'Không thể tạo phân tích học tập Gemini.', 'error');
      }
    } catch (err: any) {
      console.error(err);
      showToast('Lỗi mạng khi kết nối Gemini AI.', 'error');
    } finally {
      setLoadingGeminiModal(false);
    }
  };

  // Handle Assigning Practice Set
  const handleAssignPractice = async (practiceId: string) => {
    try {
      await assignPracticeSet(practiceId);
      const updated = await fetchPracticeSets();
      setPracticeSets(updated);
      showToast('Đã phê duyệt và giao bài luyện tập cá nhân hóa cho học sinh!');
    } catch (err) {
      showToast('Lỗi khi giao bài luyện tập.', 'error');
    }
  };


  // If role changes, ensure currentTab matches the role
  useEffect(() => {
    const teacherOnlyTabs: NavTab[] = [
      'admin_management',
      'dashboard',
      'students',
      'classes',
      'subjects',
      'assignments_exams',
      'homework',
      'examinations',
      'questions',
      'exam_generator',
      'exam_monitoring',
      'results',
      'analytics',
      'weakness_analysis',
      'personalized_practice',
      'documents',
      'extraction_review',
      'settings',
      'permissions'
    ];

    const studentOnlyTabs: NavTab[] = [
      'student_dashboard',
      'my_assignments',
      'my_exams',
      'my_results',
      'my_learning_progress',
      'my_knowledge_map',
      'my_recommended_practice',
      'my_practice_history',
      'my_settings',
      'my_classes',
      'my_homework',
      'my_practice',
      'my_analytics',
      'my_profile'
    ];

    if (currentTab !== 'exam_correction') {
      setIsCorrectionWorkspaceOpen(false);
    }

    if (effectiveRole === 'student') {
      if (teacherOnlyTabs.includes(currentTab)) {
        setCurrentTab('student_dashboard');
      }
    } else {
      if (studentOnlyTabs.includes(currentTab)) {
        setCurrentTab('dashboard');
      }
    }
  }, [effectiveRole, currentTab]);

  // --- DOCUMENT & AI EXTRACTION HANDLERS ---
  const [extractionJobs, setExtractionJobs] = useState<Record<string, ExtractionJob>>({});

  const openReviewFromJob = useCallback((docItem: UploadedDocument, job: ExtractionJob) => {
    const sub = subjects.find(s => s.id === (docItem.subjectId || job.subjectId)) || subjects[0];
    const seed = Date.now();
    const rawDrafts: ExtractedQuestionDraft[] = (job.questions || []).map((q: any, idx: number) => ({
      tempId: q.tempId || `draft_${seed}_${idx}`,
      questionText: q.questionText,
      subjectId: sub?.id || docItem.subjectId || 'sub_default',
      subjectName: sub?.name || 'Môn học chung',
      questionType: q.questionType || 'single_choice',
      difficulty: q.difficulty || 'medium',
      options: Array.isArray(q.options) ? q.options : [],
      correctAnswer: q.correctAnswer || undefined,
      points: typeof q.points === 'number' ? q.points : 1,
      explanation: q.explanation || '',
      tags: q.tags || [],
      diagrams: q.diagrams,
      images: q.images || [],
      sourcePage: q.sourcePage || 1,
      sourcePages: q.sourcePages,
      sourceQuestionNumber: q.sourceQuestionNumber,
      stimulusGroupId: q.stimulusGroupId,
      hasSharedStimulus: q.hasSharedStimulus,
      stimulusQuestionIndex: q.stimulusQuestionIndex,
      hasIndividualMedia: q.hasIndividualMedia,
      referencedFigureLabel: q.referencedFigureLabel,
      status: 'draft',
      approved: true,
      isUncertain: Boolean(q.isUncertain),
      uncertaintyReason: q.uncertaintyReason || '',
      confidenceScore: q.confidenceScore || 0.95
    }));

    const synced = syncQuestionsAndStimulusGroups(job.stimulusGroups || [], rawDrafts);

    setActiveExtraction({
      docTitle: docItem.fileName.replace(/\.[^/.]+$/, ''),
      sourceDocId: docItem.id,
      sourceFileName: docItem.fileName,
      drafts: synced.questions,
      stimulusGroups: synced.stimulusGroups
    });
    setCurrentTab('extraction_review');
  }, [subjects]);

  // Recover extraction jobs from backend when documents load
  useEffect(() => {
    if (!currentUser || effectiveRole === 'student' || documents.length === 0) return;
    let cancelled = false;
    fetchExtractionJobs()
      .then((jobs) => {
        if (cancelled || !Array.isArray(jobs)) return;
        const jobMap: Record<string, ExtractionJob> = {};
        for (const job of jobs) {
          if (job.documentId) {
            // Keep latest job per documentId
            if (!jobMap[job.documentId] || job.updatedAt > jobMap[job.documentId].updatedAt) {
              jobMap[job.documentId] = job;
            }
          }
        }
        setExtractionJobs(prev => ({ ...jobMap, ...prev }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser, effectiveRole, documents.length]);

  const monitorExtractionJob = useCallback(
    async (docItem: UploadedDocument, initialJob: ExtractionJob, autoOpenReview = true) => {
      let currentJob = initialJob;
      setExtractionJobs(prev => ({ ...prev, [docItem.id]: currentJob }));
      setIsExtracting(true);

      try {
        while (currentJob.status === 'queued' || currentJob.status === 'processing') {
          await new Promise(r => setTimeout(r, 1400));
          currentJob = await pollExtractionJob(currentJob.id);
          setExtractionJobs(prev => ({ ...prev, [docItem.id]: currentJob }));
          setDocuments(prev =>
            prev.map(d =>
              d.id === docItem.id
                ? {
                    ...d,
                    status: 'processing',
                    extractionJobId: currentJob.id,
                    extractionProgress: currentJob.progressPercent,
                    extractionProcessedChunks: currentJob.processedChunks,
                    extractionTotalChunks: currentJob.totalChunks,
                    extractedQuestionsCount: currentJob.extractedQuestionsCount
                  }
                : d
            )
          );
        }

        const extractedCount = currentJob.extractedQuestionsCount || (currentJob.questions ? currentJob.questions.length : 0);

        if (currentJob.status === 'completed' || (currentJob.status === 'partial' && extractedCount > 0)) {
          const finalDocStatus = currentJob.status === 'partial' ? 'partial' : 'extracted';
          await updateUploadedDocument(docItem.id, {
            status: finalDocStatus,
            extractionJobId: currentJob.id,
            extractionProgress: currentJob.progressPercent,
            extractionProcessedChunks: currentJob.processedChunks,
            extractionTotalChunks: currentJob.totalChunks,
            extractedQuestionsCount: extractedCount,
            errorMessage: currentJob.errorMessage || ''
          });

          setDocuments(prev =>
            prev.map(d =>
              d.id === docItem.id
                ? {
                    ...d,
                    status: finalDocStatus,
                    extractionJobId: currentJob.id,
                    extractionProgress: currentJob.progressPercent,
                    extractionProcessedChunks: currentJob.processedChunks,
                    extractionTotalChunks: currentJob.totalChunks,
                    extractedQuestionsCount: extractedCount,
                    errorMessage: currentJob.errorMessage || ''
                  }
                : d
            )
          );

          if (currentJob.status === 'partial') {
            showToast(
              `Đã trích xuất ${extractedCount} câu hỏi (${currentJob.processedChunks}/${currentJob.totalChunks} phần). Bạn có thể duyệt ngay hoặc bấm "Thử lại phần lỗi".`,
              'info'
            );
          } else {
            showToast(`AI đã trích xuất thành công ${extractedCount} câu hỏi! Vui lòng kiểm duyệt.`);
          }

          if (autoOpenReview && extractedCount > 0) {
            openReviewFromJob(docItem, currentJob);
          }
        } else if (currentJob.status === 'cancelled') {
          await updateUploadedDocument(docItem.id, {
            status: extractedCount > 0 ? 'partial' : 'uploaded',
            extractionJobId: currentJob.id,
            extractedQuestionsCount: extractedCount
          });
          setDocuments(prev =>
            prev.map(d =>
              d.id === docItem.id
                ? {
                    ...d,
                    status: extractedCount > 0 ? 'partial' : 'uploaded',
                    extractionJobId: currentJob.id,
                    extractedQuestionsCount: extractedCount
                  }
                : d
            )
          );
          showToast('Đã hủy tiến trình trích xuất tài liệu.', 'info');
        } else {
          const errMsg = currentJob.errorMessage || 'Không thể trích xuất câu hỏi từ tài liệu.';
          await updateUploadedDocument(docItem.id, {
            status: 'error',
            extractionJobId: currentJob.id,
            errorMessage: errMsg
          });
          setDocuments(prev =>
            prev.map(d => (d.id === docItem.id ? { ...d, status: 'error', extractionJobId: currentJob.id, errorMessage: errMsg } : d))
          );
          showToast(errMsg, 'error');
        }
      } catch (err: any) {
        console.error(err);
        showToast(err.message || 'Lỗi kết nối khi theo dõi tiến trình trích xuất.', 'error');
      } finally {
        setIsExtracting(false);
      }
    },
    [openReviewFromJob]
  );

  const handleUploadDocument = async (data: Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => {
    try {
      const newDoc = await createUploadedDocument(teacherId, data);
      setDocuments(prev => [newDoc, ...prev]);
      showToast(`Đã tải lên tệp ${newDoc.fileName}`);
      return newDoc;
    } catch (err: any) {
      showToast('Lỗi khi lưu thông tin tài liệu.', 'error');
      throw err;
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      await deleteUploadedDocument(id);
      setDocuments(prev => prev.filter(d => d.id !== id));
      setExtractionJobs(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      showToast('Đã xóa tài liệu và tệp đính kèm.');
    } catch (err: any) {
      console.error('Delete document error:', err);
      showToast(err.message || 'Lỗi khi xóa tài liệu.', 'error');
      throw err;
    }
  };

  const handleStartExtraction = async (docItem: UploadedDocument, mode: ExtractionJobMode = 'quality') => {
    setIsExtracting(true);
    try {
      showToast(
        `Đang khởi chạy bóc tách câu hỏi "${docItem.fileName}" (${mode === 'fast' ? 'Chế độ Nhanh' : 'Chế độ Chất lượng cao'})...`
      );
      await updateUploadedDocument(docItem.id, {
        status: 'processing',
        extractionMode: mode,
        extractionProgress: 5,
        errorMessage: ''
      });
      setDocuments(prev =>
        prev.map(d =>
          d.id === docItem.id ? { ...d, status: 'processing', extractionMode: mode, extractionProgress: 5, errorMessage: '' } : d
        )
      );

      const job = await startExtractionJob({
        documentId: docItem.id,
        fileId: docItem.fileId,
        storagePath: docItem.storagePath,
        fileUrl: docItem.fileUrl,
        fileType: docItem.fileType,
        fileName: docItem.fileName,
        subjectId: docItem.subjectId,
        mode
      });

      await monitorExtractionJob(docItem, job, true);
    } catch (err: any) {
      console.error(err);
      const errMsg = err.message || 'Không thể trích xuất câu hỏi từ tài liệu.';
      showToast(errMsg, 'error');
      await updateUploadedDocument(docItem.id, { status: 'error', errorMessage: errMsg });
      setDocuments(prev => prev.map(d => (d.id === docItem.id ? { ...d, status: 'error', errorMessage: errMsg } : d)));
      setIsExtracting(false);
    }
  };

  const handleRetryExtraction = async (docItem: UploadedDocument, mode?: ExtractionJobMode) => {
    const existingJob = extractionJobs[docItem.id];
    const jobId = existingJob?.id || docItem.extractionJobId;
    if (!jobId) {
      await handleStartExtraction(docItem, mode || docItem.extractionMode || 'quality');
      return;
    }
    try {
      showToast(`Đang thử lại các phần chưa hoàn tất của "${docItem.fileName}"...`);
      const updatedJob = await retryExtractionJob(jobId, mode || docItem.extractionMode);
      await monitorExtractionJob(docItem, updatedJob, true);
    } catch (err: any) {
      // Fallback to starting a fresh job if jobId is no longer in memory/registry
      await handleStartExtraction(docItem, mode || docItem.extractionMode || 'quality');
    }
  };

  const handleCancelExtraction = async (docItem: UploadedDocument) => {
    const existingJob = extractionJobs[docItem.id];
    const jobId = existingJob?.id || docItem.extractionJobId;
    if (!jobId) return;
    try {
      const cancelledJob = await cancelExtractionJob(jobId);
      setExtractionJobs(prev => ({ ...prev, [docItem.id]: cancelledJob }));
      setDocuments(prev =>
        prev.map(d =>
          d.id === docItem.id
            ? { ...d, status: cancelledJob.extractedQuestionsCount > 0 ? 'partial' : 'uploaded' }
            : d
        )
      );
      setIsExtracting(false);
      showToast('Đã dừng quá trình trích xuất tài liệu.', 'info');
    } catch (err: any) {
      showToast(err.message || 'Không thể hủy tiến trình trích xuất.', 'error');
    }
  };

  const handleOpenExtractionReview = async (docItem: UploadedDocument) => {
    const existingJob = extractionJobs[docItem.id];
    if (existingJob && existingJob.questions && existingJob.questions.length > 0) {
      openReviewFromJob(docItem, existingJob);
      return;
    }
    if (docItem.extractionJobId) {
      try {
        const fetchedJob = await pollExtractionJob(docItem.extractionJobId);
        setExtractionJobs(prev => ({ ...prev, [docItem.id]: fetchedJob }));
        if (fetchedJob.questions && fetchedJob.questions.length > 0) {
          openReviewFromJob(docItem, fetchedJob);
          return;
        }
      } catch (_e) {
        // Ignore and fallback
      }
    }
    await handleStartExtraction(docItem, docItem.extractionMode || 'quality');
  };

  const handleCreateExamFromExtractedQuestions = async (examData: any) => {
    try {
      const created = await createExamination(teacherId, examData);
      setExaminations(prev => [created, ...prev]);
      setCurrentTab('examinations');
      showToast(`Đã xuất bản thành công kỳ thi trực tuyến "${created.title}" với ${created.totalQuestions} câu hỏi!`);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Lỗi khi tạo kỳ thi từ tài liệu.', 'error');
    }
  };

  const handleSaveExtractedQuestions = async (approvedQuestions: any[]) => {
    try {
      const savedCount = await createBulkQuestions(teacherId, approvedQuestions);
      const updatedList = await fetchQuestions(teacherId);
      setQuestions(updatedList);
      showToast(`Đã thêm thành công ${savedCount} câu hỏi vào Ngân hàng câu hỏi!`);
      setActiveExtraction(null);
      setCurrentTab('questions');
    } catch (err: any) {
      showToast('Lỗi khi lưu câu hỏi vào ngân hàng.', 'error');
    }
  };

  // --- QUESTION BANK CRUD ---

  const handleAddQuestion = async (data: any) => {
    try {
      const newQ = await createQuestion(teacherId, data);
      setQuestions(prev => [newQ, ...prev]);
      showToast('Đã thêm câu hỏi vào ngân hàng.');
    } catch (err: any) {
      showToast('Lỗi khi tạo câu hỏi.', 'error');
    }
  };

  const handleUpdateQuestion = async (id: string, updates: any) => {
    try {
      await updateQuestion(id, updates);
      setQuestions(prev => prev.map(q => q.id === id ? { ...q, ...updates } : q));
      showToast('Đã cập nhật câu hỏi.');
    } catch (err: any) {
      showToast('Lỗi khi cập nhật câu hỏi.', 'error');
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await deleteQuestion(id);
      setQuestions(prev => prev.filter(q => q.id !== id));
      showToast('Đã xóa câu hỏi khỏi ngân hàng.');
    } catch (err: any) {
      console.error('Delete question error:', err);
      showToast(err.message || 'Lỗi khi xóa câu hỏi.', 'error');
      throw err;
    }
  };

  const handleDuplicateQuestion = async (original: Question) => {
    try {
      const duplicated = await duplicateQuestion(teacherId, original);
      setQuestions(prev => [duplicated, ...prev]);
      showToast('Đã nhân bản câu hỏi.');
    } catch (err: any) {
      showToast('Lỗi khi nhân bản câu hỏi.', 'error');
    }
  };

  // --- EXAMINATION MANAGEMENT HANDLERS (Phase 3) ---

  const handleCreateExam = async (data: any) => {
    const newEx = await createExamination(teacherId, data);
    setExaminations(prev => [newEx, ...prev]);
  };

  const handleUpdateExam = async (id: string, updates: any) => {
    await updateExamination(id, updates);
    const clearedFields: ClassificationClearableField[] = [];
    if (updates?.practiceCategory === 'thptqg') {
      clearedFields.push(
        'curriculumChapterId',
        'curriculumChapterName',
        'curriculumLessonId',
        'curriculumLessonName'
      );
      if (!updates.gradeLevel) clearedFields.push('gradeLevel');
    } else if (updates?.practiceCategory === 'classroom_topic') {
      if (!updates.curriculumChapterId) {
        clearedFields.push('curriculumChapterId', 'curriculumChapterName');
      }
      if (!updates.curriculumLessonId) {
        clearedFields.push('curriculumLessonId', 'curriculumLessonName');
      }
      if (!updates.gradeLevel) {
        clearedFields.push('gradeLevel');
      }
    }
    if (updates?.practiceCategory && clearedFields.length > 0 && updates?.subjectId) {
      const patch: ClassificationPatch = {
        practiceCategory: updates.practiceCategory,
        subjectId: updates.subjectId,
        subjectName: updates.subjectName,
        gradeLevel: updates.gradeLevel,
        curriculumChapterId: updates.curriculumChapterId,
        curriculumChapterName: updates.curriculumChapterName,
        curriculumLessonId: updates.curriculumLessonId,
        curriculumLessonName: updates.curriculumLessonName,
      };
      const updatedAt = await updateExaminationClassification(id, patch, clearedFields);
      setExaminations(prev =>
        prev.map(e =>
          e.id === id
            ? applyClassificationPatchToRecord({ ...e, ...updates }, patch, updatedAt)
            : e
        )
      );
      return;
    }
    setExaminations(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  };

  const handleUpdateExamClassification = async (
    id: string,
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => {
    const updatedAt = await updateExaminationClassification(id, patch, clearedFields);
    setExaminations(prev =>
      prev.map(e => (e.id === id ? applyClassificationPatchToRecord(e, patch, updatedAt) : e))
    );
    showToast('Đã cập nhật phân loại và chương học cho bài thi!');
  };

  const handleUpdateAssignmentClassification = async (
    id: string,
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => {
    const updatedAt = await updateAssignmentClassification(id, patch, clearedFields);
    setAssignments(prev =>
      prev.map(a => (a.id === id ? applyClassificationPatchToRecord(a, patch, updatedAt) : a))
    );
    showToast('Đã cập nhật phân loại và chương học cho bài tập!');
  };

  const handleDeleteExam = async (id: string) => {
    try {
      await deleteExamination(id);
      setExaminations(prev => prev.filter(e => e.id !== id));
      setExamAttempts(prev => prev.filter(a => a.examId !== id));
      showToast('Đã xóa kỳ thi và dữ liệu bài làm liên quan.');
    } catch (err: any) {
      console.error('Delete exam error:', err);
      showToast(err.message || 'Lỗi khi xóa kỳ thi.', 'error');
      throw err;
    }
  };

  const handleDuplicateExam = async (original: Examination) => {
    const dup = await duplicateExamination(teacherId, original);
    setExaminations(prev => [dup, ...prev]);
    showToast(`Đã nhân bản kỳ thi "${dup.title}"`);
  };

  const handleGenerateExam = async (criteria: ExamGeneratorCriteria): Promise<Examination> => {
    setIsGeneratingExam(true);
    try {
      const generated = await generateExamFromBank(teacherId, criteria, questions);
      setExaminations(prev => [generated, ...prev]);
      showToast(`Đã tạo thành công đề thi ma trận với ${generated.questions.length} câu hỏi chuẩn hóa!`);
      return generated;
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Lỗi khi sinh đề tự động.', 'error');
      throw err;
    } finally {
      setIsGeneratingExam(false);
    }
  };

  // --- HOMEWORK ASSIGNMENT & GRADING HANDLERS ---

  const handleCreateAssignment = async (
    data: Omit<Assignment, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'submissionsCount'>
  ) => {
    const created = await createAssignment(teacherId, data);
    setAssignments(prev => [created, ...prev]);
    showToast(`Đã giao bài tập "${created.title}" thành công!`);
  };

  const handleUpdateAssignment = async (id: string, updates: Partial<Assignment>) => {
    await updateAssignment(id, updates);
    setAssignments(prev => prev.map(a => (a.id === id ? { ...a, ...updates } : a)));
    showToast('Đã cập nhật bài tập.');
  };

  const handleDeleteAssignment = async (id: string) => {
    try {
      await deleteAssignment(id);
      setAssignments(prev => prev.filter(a => a.id !== id));
      setHomeworkSubmissions(prev => prev.filter(s => s.assignmentId !== id));
      showToast('Đã xóa bài tập và các bài nộp liên quan.');
    } catch (err: any) {
      console.error('Delete assignment error:', err);
      showToast(err.message || 'Lỗi khi xóa bài tập.', 'error');
      throw err;
    }
  };

  const handleGradeHomework = async (submissionId: string, grade: number, feedback: string) => {
    await gradeHomework(submissionId, grade, feedback);
    setHomeworkSubmissions(prev =>
      prev.map(s =>
        s.id === submissionId
          ? { ...s, grade, feedback, status: 'graded', gradedAt: new Date().toISOString() }
          : s
      )
    );
    showToast('Đã lưu điểm và nhận xét bài tập!');
  };

  const handleGradeExamAttempt = async (attemptId: string, score: number, feedback: string) => {
    await gradeExamAttempt(attemptId, score, feedback);
    setExamAttempts(prev =>
      prev.map(a =>
        a.id === attemptId
          ? {
              ...a,
              score,
              feedback,
              gradedAt: new Date().toISOString()
            }
          : a
      )
    );
    showToast('Đã cập nhật điểm và nhận xét bài thi!');
  };

  const handleUploadProcessed = async (
    docMeta: Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>,
    questionsToSave: Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>[]
  ) => {
    const newDoc = await createUploadedDocument(teacherId, docMeta);
    setDocuments(prev => [newDoc, ...prev]);
    if (questionsToSave.length > 0) {
      await createBulkQuestions(teacherId, questionsToSave);
      const updatedQs = await fetchQuestions(teacherId);
      setQuestions(updatedQs);
    }
    showToast(`Đã lưu tài liệu "${newDoc.fileName}" và ${questionsToSave.length} câu hỏi!`);
  };

  // --- STUDENT & CLASS CRUD ---

  const handleAddStudent = async (data: any) => {
    const newStu = await createStudent(teacherId, data);
    setStudents(prev => [newStu, ...prev]);
    // Also add student to any selected classes
    if (Array.isArray(data.classIds)) {
      for (const cid of data.classIds) {
        const cls = classes.find(c => c.id === cid);
        if (cls && !cls.studentIds?.includes(newStu.id)) {
          const updatedIds = [...(cls.studentIds || []), newStu.id];
          await updateClass(cid, { studentIds: updatedIds });
          setClasses(prev => prev.map(c => (c.id === cid ? { ...c, studentIds: updatedIds } : c)));
        }
      }
    }
    showToast(`Đã thêm học sinh ${newStu.fullName}`);
  };

  const handleUpdateStudent = async (id: string, updates: any) => {
    await updateStudent(id, updates);
    setStudents(prev => prev.map(s => (s.id === id ? { ...s, ...updates } : s)));
    showToast('Đã cập nhật thông tin học sinh.');
  };

  const handleDeleteStudent = async (id: string) => {
    try {
      await deleteStudent(id);
      setStudents(prev => prev.filter(s => s.id !== id));
      setClasses(prev =>
        prev.map(c => ({
          ...c,
          studentIds: (c.studentIds || []).filter(sid => sid !== id)
        }))
      );
      setJoinRequests(prev => prev.filter(r => r.studentId !== id && r.studentUid !== id));
      showToast('Đã xóa hồ sơ học sinh và cập nhật danh sách lớp.');
    } catch (err: any) {
      console.error('Delete student error:', err);
      showToast(err.message || 'Lỗi khi xóa học sinh.', 'error');
      throw err;
    }
  };

  const handleToggleStudentStatus = async (id: string, currentStatus: 'active' | 'inactive') => {
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    await updateStudent(id, { status: nextStatus });
    setStudents(prev => prev.map(s => (s.id === id ? { ...s, status: nextStatus } : s)));
    showToast(`Đã đổi trạng thái sang "${nextStatus === 'active' ? 'Đang học' : 'Tạm dừng'}"`);
  };

  const handleAddClass = async (data: any) => {
    const newCls = await createClass(teacherId, data);
    setClasses(prev => [newCls, ...prev]);
    showToast(`Đã tạo lớp ${newCls.name}`);
  };

  const handleUpdateClass = async (id: string, updates: any) => {
    await updateClass(id, updates);
    setClasses(prev => prev.map(c => (c.id === id ? { ...c, ...updates } : c)));
    showToast('Đã cập nhật lớp học.');
  };

  const handleDeleteClass = async (id: string) => {
    try {
      await deleteClass(id);
      setClasses(prev => prev.filter(c => c.id !== id));
      setStudents(prev =>
        prev.map(s => ({
          ...s,
          classIds: (s.classIds || []).filter(cid => cid !== id),
          classId: s.classId === id ? '' : s.classId
        }))
      );
      setJoinRequests(prev => prev.filter(r => r.classId !== id));
      setAssignments(prev => prev.filter(a => a.classId !== id));
      setExaminations(prev => prev.filter(e => e.classId !== id));
      showToast('Đã xóa lớp học và dọn dẹp dữ liệu liên kết.');
    } catch (err: any) {
      console.error('Delete class error:', err);
      showToast(err.message || 'Lỗi khi xóa lớp học.', 'error');
      throw err;
    }
  };

  const handleToggleArchiveClass = async (id: string) => {
    const target = classes.find(c => c.id === id);
    const nextStatus = target?.status === 'active' ? 'archived' : 'active';
    await updateClass(id, { status: nextStatus });
    setClasses(prev => prev.map(c => (c.id === id ? { ...c, status: nextStatus } : c)));
    showToast(`Đã chuyển lớp sang trạng thái "${nextStatus === 'active' ? 'Hoạt động' : 'Lưu trữ'}"`);
  };

  const handleAddStudentToClass = async (classId: string, studentId: string) => {
    const targetClass = classes.find(c => c.id === classId);
    if (!targetClass) return;
    const newStudentIds = Array.from(new Set([...(targetClass.studentIds || []), studentId]));
    await updateClass(classId, { studentIds: newStudentIds });
    setClasses(prev => prev.map(c => (c.id === classId ? { ...c, studentIds: newStudentIds } : c)));

    const targetStu = students.find(s => s.id === studentId);
    if (targetStu) {
      const updatedClassIds = Array.from(new Set([...(targetStu.classIds || []), classId]));
      await updateStudent(studentId, { classIds: updatedClassIds, classId });
      setStudents(prev => prev.map(s => (s.id === studentId ? { ...s, classIds: updatedClassIds, classId } : s)));
    }
    showToast('Đã thêm học sinh vào lớp.');
  };

  const handleRemoveStudentFromClass = async (classId: string, studentId: string) => {
    try {
      const targetStu = students.find(s => s.id === studentId || s.userId === studentId);
      const candidateIds = new Set<string>([studentId]);
      if (targetStu?.id) candidateIds.add(targetStu.id);
      if (targetStu?.userId) candidateIds.add(targetStu.userId);

      await removeStudentFromClassMembership(classId, studentId);

      setClasses(prev =>
        prev.map(c =>
          c.id === classId
            ? { ...c, studentIds: (c.studentIds || []).filter(id => !candidateIds.has(id)) }
            : c
        )
      );

      setStudents(prev =>
        prev.map(s =>
          candidateIds.has(s.id) || (s.userId && candidateIds.has(s.userId))
            ? {
                ...s,
                classIds: (s.classIds || []).filter(cid => cid !== classId),
                classId: s.classId === classId ? '' : s.classId
              }
            : s
        )
      );

      setJoinRequests(prev =>
        prev.filter(
          r => !(r.classId === classId && (candidateIds.has(r.studentId) || (r.studentUid && candidateIds.has(r.studentUid))))
        )
      );

      showToast('Đã xóa học sinh khỏi lớp học.');
    } catch (err: any) {
      console.error('Remove student from class error:', err);
      showToast(err.message || 'Lỗi khi xóa học sinh khỏi lớp.', 'error');
      throw err;
    }
  };

  // --- SUBJECT CRUD ---

  const handleAddSubject = async (data: any) => {
    const newSub = await createSubject(teacherId, data);
    setSubjects(prev => [newSub, ...prev]);
    showToast(`Đã tạo môn học ${newSub.name}`);
  };

  const handleUpdateSubject = async (id: string, updates: any) => {
    await updateSubject(id, updates);
    setSubjects(prev => prev.map(s => (s.id === id ? { ...s, ...updates } : s)));
    showToast('Đã cập nhật môn học.');
  };

  const handleDeleteSubject = async (id: string) => {
    try {
      await deleteSubject(id);
      setSubjects(prev => prev.filter(s => s.id !== id));
      setTopics(prev => prev.filter(t => t.subjectId !== id));
      setSkills(prev => prev.filter(sk => sk.subjectId !== id));
      showToast('Đã xóa môn học cùng các chủ đề và kỹ năng thuộc môn.');
    } catch (err: any) {
      console.error('Delete subject error:', err);
      showToast(err.message || 'Lỗi khi xóa môn học.', 'error');
      throw err;
    }
  };

  const handleAddTopic = async (data: any) => {
    const newTop = await createTopic(teacherId, data);
    setTopics(prev => [newTop, ...prev]);
    showToast(`Đã thêm chủ đề "${newTop.name}"`);
  };

  const handleDeleteTopic = async (id: string) => {
    try {
      await deleteTopic(id);
      setTopics(prev => prev.filter(t => t.id !== id));
      setSkills(prev => prev.filter(sk => sk.topicId !== id));
      showToast('Đã xóa chủ đề và các kỹ năng thuộc chủ đề.');
    } catch (err: any) {
      console.error('Delete topic error:', err);
      showToast(err.message || 'Lỗi khi xóa chủ đề.', 'error');
      throw err;
    }
  };

  const handleAddSkill = async (data: any) => {
    const newSkl = await createSkill(teacherId, data);
    setSkills(prev => [newSkl, ...prev]);
    showToast(`Đã thêm kỹ năng "${newSkl.name}"`);
  };

  const handleDeleteSkill = async (id: string) => {
    try {
      await deleteSkill(id);
      setSkills(prev => prev.filter(s => s.id !== id));
      showToast('Đã xóa kỹ năng.');
    } catch (err: any) {
      console.error('Delete skill error:', err);
      showToast(err.message || 'Lỗi khi xóa kỹ năng.', 'error');
      throw err;
    }
  };

  const handleSyncPhysicsLabCurriculum = async (options?: {
    grades?: readonly (10 | 11 | 12)[];
    includeSpecialized?: boolean;
    includeLessons?: boolean;
    mode?: 'per_grade' | 'single_subject';
    targetSubjectId?: string;
  }) => {
    try {
      const result = await syncPhysicsLabCurriculumToFirestore(
        teacherId,
        subjects,
        topics,
        skills,
        options
      );
      setSubjects(result.subjects);
      setTopics(result.topics);
      setSkills(result.skills);

      if (result.totalWrites === 0) {
        showToast('Chương trình Vật lý đã được đồng bộ đầy đủ với Phòng thí nghiệm Vật lý.', 'info');
      } else {
        const parts: string[] = [];
        if (result.createdSubjects > 0) parts.push(`${result.createdSubjects} môn học`);
        const touchedTopics = result.createdTopics + result.updatedTopics;
        if (touchedTopics > 0) parts.push(`${touchedTopics} chương/chuyên đề`);
        const touchedSkills = result.createdSkills + result.updatedSkills;
        if (touchedSkills > 0) parts.push(`${touchedSkills} bài học`);
        showToast(`Đã đồng bộ ${parts.join(', ')} từ Phòng thí nghiệm Vật lý!`);
      }
      return result;
    } catch (err: any) {
      console.error('Physics curriculum sync error:', err);
      showToast(err?.message || 'Lỗi khi đồng bộ chương trình từ Phòng thí nghiệm Vật lý.', 'error');
      throw err;
    }
  };

  // Current student object resolution with canonical approved classIds
  const studentUid = profile?.uid || currentUser?.uid || '';
  const matchedStudent = students.find(
    s =>
      s.id === studentUid ||
      s.userId === studentUid ||
      (profile?.email && s.email && s.email.toLowerCase() === profile.email.toLowerCase())
  );

  const approvedClassIds = Array.from(
    new Set([
      ...(matchedStudent?.classIds || []),
      ...(matchedStudent?.classId ? [matchedStudent.classId] : []),
      ...classes
        .filter(c => c.studentIds?.includes(studentUid) || (matchedStudent && c.studentIds?.includes(matchedStudent.id)))
        .map(c => c.id),
      ...joinRequests
        .filter(
          r =>
            r.status === 'approved' &&
            (r.studentUid === studentUid || r.studentId === studentUid || (matchedStudent && r.studentId === matchedStudent.id))
        )
        .map(r => r.classId)
    ])
  );

  const currentStudent: Student = matchedStudent
    ? {
        ...matchedStudent,
        classIds: approvedClassIds
      }
    : {
        id: studentUid || 'stu_guest',
        userId: studentUid,
        fullName: profile?.displayName || currentUser?.displayName || 'Học sinh',
        studentCode: studentUid ? `HS-${studentUid.substring(0, 6).toUpperCase()}` : 'HS-000000',
        email: profile?.email || currentUser?.email || '',
        phone: '',
        dateOfBirth: '2010-01-01',
        gender: 'other',
        classIds: approvedClassIds,
        classId: approvedClassIds[0],
        status: 'active' as const,
        notes: '',
        averageScore: 0,
        examHistory: [],
        createdAt: '',
        updatedAt: '',
        teacherId
      };

  const teacherDashboardMetrics = React.useMemo(
    () =>
      computeTeacherDashboardMetrics({
        classes,
        students,
        subjects,
        examinations,
        assignments,
        homeworkSubmissions,
        examAttempts,
        joinRequests,
        teacherId,
        teacherEmail: profile?.email || currentUser?.email || '',
      }),
    [
      classes,
      students,
      subjects,
      examinations,
      assignments,
      homeworkSubmissions,
      examAttempts,
      joinRequests,
      teacherId,
      profile?.email,
      currentUser?.email,
    ]
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!profile) {
    return (
      <>
        <PublicLandingPage
          onOpenAuth={(mode = 'login') => setAuthModalState({ open: true, mode })}
        />
        {authModalState?.open && (
          <AuthModal
            initialMode={authModalState.mode}
            onClose={() => setAuthModalState(null)}
          />
        )}
      </>
    );
  }

  if (profile.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-rose-200 p-8 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-rose-100 flex items-center justify-center text-rose-600 mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Tài khoản đã bị tạm khóa</h2>
          <p className="text-sm text-slate-600 mb-6">
            Tài khoản ({profile.email}) hiện đang bị tạm khóa hoặc đình chỉ bởi Quản trị viên hệ thống. Vui lòng liên hệ với nhà trường hoặc ban quản trị SmartExam để được hỗ trợ.
          </p>
          <button
            onClick={() => logout()}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            Đăng xuất
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans antialiased">
      {/* Toast Notification (Top-Right so it never covers the Floating Chat button) */}
      {toastMessage && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center space-x-2 px-4 py-3 rounded-2xl shadow-xl text-sm font-medium animate-in fade-in slide-in-from-top-5 duration-200 ${
            toastMessage.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertCircle className="w-5 h-5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <Navbar />

      {/* Main Container */}
      <div className="flex-1 flex flex-col md:flex-row">
        {/* If taking an exam or inside an active Chữa đề paper workspace, hide sidebar for full-viewport focus */}
        {!takingExam &&
          !(currentTab === 'exam_correction' && isCorrectionWorkspaceOpen) && (
            <Sidebar
              currentTab={currentTab}
              onSelectTab={setCurrentTab}
              studentsCount={teacherDashboardMetrics.totalStudents}
              classesCount={teacherDashboardMetrics.totalClasses}
              subjectsCount={subjects.length}
              documentsCount={documents.length}
              questionsCount={questions.length}
              onSeedData={handleSeedData}
              isSeeding={isSeeding}
            />
          )}

        <main
          className={`flex-1 ${
            currentTab === 'exam_correction' && isCorrectionWorkspaceOpen
              ? 'p-0 overflow-hidden w-full max-w-none'
              : `${takingExam ? 'p-4 sm:p-6' : 'p-4 sm:p-6 md:p-8'} overflow-y-auto max-w-7xl mx-auto w-full`
          }`}
        >
          {/* Active Examination Taking Mode */}
          {takingExam ? (
            <OnlineExamEngine
              exam={takingExam}
              student={currentStudent}
              launchMode={examSessionOptions.mode}
              initialAttemptId={examSessionOptions.attemptId}
              existingStudentAttempts={examAttempts.filter(
                a =>
                  a.examId === takingExam.id &&
                  (a.studentId === currentStudent.id ||
                    a.studentUid === currentStudent.id ||
                    (currentStudent.userId &&
                      (a.studentId === currentStudent.userId ||
                        a.studentUid === currentStudent.userId)))
              )}
              onAttemptCreated={newAttempt => {
                setExamAttempts(prev => [newAttempt, ...prev.filter(a => a.id !== newAttempt.id)]);
              }}
              onFinishExam={attempt => {
                setExamAttempts(prev => [attempt, ...prev.filter(a => a.id !== attempt.id)]);
                showToast(
                  `Đã nộp bài thi lượt #${attempt.attemptNumber || 1} thành công! Điểm: ${attempt.score}/${attempt.maxScore || takingExam.totalPoints}`
                );
              }}
              onExit={() => {
                setTakingExam(null);
                setExamSessionOptions({});
                setCurrentTab('student_dashboard');
              }}
            />
          ) : (
            <>
              {/* Teacher pending approval notification banner */}
              {isTeacherPendingApproval && (
                <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start space-x-3 shadow-xs">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-amber-900">Hồ sơ Giáo viên đang chờ duyệt</h4>
                    <p className="mt-1 leading-relaxed">
                      Hệ thống đã ghi nhận hồ sơ đăng ký tài khoản Giáo viên của bạn. Quản trị viên (Admin) đang xem xét và xét duyệt phân quyền. Trong thời gian này, bạn có thể tham gia lớp học và trải nghiệm toàn bộ tính năng ở vai trò Học sinh.
                    </p>
                  </div>
                </div>
              )}

              {/* Admin Dashboard */}
              {currentTab === 'admin_management' && (
                <AdminDashboard />
              )}

              {/* Teacher Views */}
              {currentTab === 'dashboard' && (
                <TeacherDashboard
                  students={students}
                  classes={classes}
                  subjects={subjects}
                  examinations={examinations}
                  assignments={assignments}
                  homeworkSubmissions={homeworkSubmissions}
                  examAttempts={examAttempts}
                  joinRequests={joinRequests}
                  teacherId={teacherId}
                  teacherEmail={profile?.email || currentUser?.email || ''}
                  loadingData={loadingData}
                  dataError={dataError}
                  onRefreshData={loadData}
                  onNavigateTab={setCurrentTab}
                  onSeedData={handleSeedData}
                  isSeeding={isSeeding}
                />
              )}

              {/* Phase 2: Document Upload Page */}
              {currentTab === 'documents' && (
                <DocumentUpload
                  documents={documents}
                  subjects={subjects}
                  extractionJobs={extractionJobs}
                  onUploadDocument={handleUploadDocument}
                  onDeleteDocument={handleDeleteDocument}
                  onStartExtraction={handleStartExtraction}
                  onRetryExtraction={handleRetryExtraction}
                  onCancelExtraction={handleCancelExtraction}
                  onOpenExtractionReview={handleOpenExtractionReview}
                  isExtracting={isExtracting}
                />
              )}

              {/* Phase 2: Extraction Review Page */}
              {currentTab === 'extraction_review' && activeExtraction && (
                <ExtractionReview
                  documentTitle={activeExtraction.docTitle}
                  sourceDocId={activeExtraction.sourceDocId}
                  sourceFileName={activeExtraction.sourceFileName}
                  initialQuestions={activeExtraction.drafts}
                  initialStimulusGroups={activeExtraction.stimulusGroups}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  onSaveToQuestionBank={handleSaveExtractedQuestions}
                  onCreateExamFromQuestions={handleCreateExamFromExtractedQuestions}
                  onBack={() => setCurrentTab('examinations')}
                />
              )}

              {/* Phase 2: Canonical Question Bank Page */}
              {currentTab === 'questions' && (
                <QuestionBank
                  questions={questions}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  onAddQuestion={handleAddQuestion}
                  onUpdateQuestion={handleUpdateQuestion}
                  onDeleteQuestion={handleDeleteQuestion}
                  onDuplicateQuestion={handleDuplicateQuestion}
                  onNavigateToUpload={() => setCurrentTab('documents')}
                  onSeedQuestions={handleSeedQuestions}
                  isSeeding={isSeeding}
                />
              )}

              {/* Consolidated Class & Student Management (Requirement 4) */}
              {(currentTab === 'classes' || currentTab === 'students') && (
                <ClassManagement
                  classes={classes}
                  students={students}
                  subjects={subjects}
                  assignments={assignments}
                  examinations={examinations}
                  homeworkSubmissions={homeworkSubmissions}
                  examAttempts={examAttempts}
                  joinRequests={joinRequests}
                  onApproveJoinRequest={handleApproveJoinRequest}
                  onRejectJoinRequest={handleRejectJoinRequest}
                  onAddClass={handleAddClass}
                  onUpdateClass={handleUpdateClass}
                  onDeleteClass={handleDeleteClass}
                  onToggleArchive={handleToggleArchiveClass}
                  onAddStudentToClass={handleAddStudentToClass}
                  onRemoveStudentFromClass={handleRemoveStudentFromClass}
                  onAddStudent={handleAddStudent}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onGradeHomework={handleGradeHomework}
                  onGradeExamAttempt={handleGradeExamAttempt}
                  onNavigateToAssignments={(classId?: string) => {
                    if (classId) setAssignmentsInitialClassFilter(classId);
                    setCurrentTab('assignments_exams');
                  }}
                  showToast={showToast}
                  teacherProfiles={teacherProfiles}
                  creatorTeacherName={profile?.displayName || currentUser?.displayName || null}
                />
              )}

              {currentTab === 'subjects' && (
                <SubjectManagement
                  teacherId={teacherId}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  onAddSubject={handleAddSubject}
                  onUpdateSubject={handleUpdateSubject}
                  onDeleteSubject={handleDeleteSubject}
                  onAddTopic={handleAddTopic}
                  onDeleteTopic={handleDeleteTopic}
                  onAddSkill={handleAddSkill}
                  onDeleteSkill={handleDeleteSkill}
                  onSyncPhysicsLabCurriculum={handleSyncPhysicsLabCurriculum}
                />
              )}

              {/* Unified Homework & Examinations Module (Requirement 5) */}
              {(currentTab === 'assignments_exams' ||
                currentTab === 'examinations' ||
                currentTab === 'homework' ||
                currentTab === 'exam_generator' ||
                currentTab === 'exam_monitoring' ||
                currentTab === 'results') && (
                <AssignmentsExamsView
                  teacherId={teacherId}
                  examinations={examinations}
                  assignments={assignments}
                  questions={questions}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  students={students}
                  documents={documents}
                  initialSubTab={
                    currentTab === 'homework'
                      ? 'homework'
                      : currentTab === 'examinations'
                      ? 'exams'
                      : currentTab === 'exam_generator'
                      ? 'generator'
                      : currentTab === 'exam_monitoring'
                      ? 'monitoring'
                      : 'unified'
                  }
                  initialClassFilter={assignmentsInitialClassFilter}
                  onCreateExam={handleCreateExam}
                  onUpdateExam={handleUpdateExam}
                  onUpdateExamClassification={handleUpdateExamClassification}
                  onDeleteExam={handleDeleteExam}
                  onDuplicateExam={handleDuplicateExam}
                  onGenerateExam={handleGenerateExam}
                  onCreateAssignment={handleCreateAssignment}
                  onUpdateAssignment={handleUpdateAssignment}
                  onUpdateAssignmentClassification={handleUpdateAssignmentClassification}
                  onDeleteAssignment={handleDeleteAssignment}
                  onUploadProcessed={handleUploadProcessed}
                  onDeleteDocument={handleDeleteDocument}
                  onRefreshData={loadData}
                  showToast={showToast}
                />
              )}

              {(currentTab === 'settings' || currentTab === 'permissions') && (
                <SecurityPermissionsView />
              )}

              {/* Phase 1: Virtual Physics Laboratory Module (Accessible to Students, Teachers, Admins) */}
              {currentTab === 'physics_lab' && (
                <VirtualPhysicsLabView />
              )}

              {/* Exam Correction Workspace ("Chữa đề"): Teacher/Admin edit mode + Student read-only mode */}
              {currentTab === 'exam_correction' && (
                <ExamCorrectionWorkspaceView
                  subjects={subjects}
                  onWorkspaceActiveChange={setIsCorrectionWorkspaceOpen}
                  showToast={showToast}
                  readOnly={effectiveRole === 'student'}
                  studentExams={
                    effectiveRole === 'student'
                      ? examinations.filter((e) => {
                          if (!['published', 'scheduled', 'active', 'completed'].includes(e.status)) {
                            return false;
                          }
                          const classSet = new Set<string>(approvedClassIds);
                          (currentStudent.classIds || []).forEach((cid) => classSet.add(cid));
                          if (currentStudent.classId) classSet.add(currentStudent.classId);
                          const cIds = e.classIds || (e.classId ? [e.classId] : []);
                          return cIds.some((cid) => classSet.has(cid));
                        })
                      : []
                  }
                  initialExam={effectiveRole === 'student' ? studentCorrectionExam : null}
                  onExitStudentView={() => setStudentCorrectionExam(null)}
                />
              )}

              {currentTab === 'analytics' && (
                <ClassAnalyticsDashboard
                  students={students}
                  classes={classes}
                  subjects={subjects}
                  topics={topics}
                  examinations={examinations}
                  assignments={assignments}
                  examAttempts={examAttempts}
                  homeworkSubmissions={homeworkSubmissions}
                  joinRequests={joinRequests}
                  topicStats={topicStats}
                  weaknesses={weaknesses}
                  practiceSets={practiceSets}
                  questionBank={questions}
                  viewerRole={effectiveRole}
                  viewerUserId={currentUser?.uid}
                  onRefreshData={loadData}
                  onGeneratePractice={(w) => setActivePracticeModal(w)}
                  onAssignPractice={handleAssignPractice}
                  onRequestGeminiAnalysis={(stu, ctx) => handleRequestGeminiAnalysis(stu, ctx)}
                  onSeedAnalytics={handleSeedPhase4}
                  isSeeding={isSeeding}
                />
              )}

              {(currentTab === 'weakness_analysis' || currentTab === 'personalized_practice') && (
                <TeacherAnalyticsView
                  students={students}
                  classes={classes}
                  subjects={subjects}
                  topics={topics}
                  examinations={examinations}
                  assignments={assignments}
                  examAttempts={examAttempts}
                  homeworkSubmissions={homeworkSubmissions}
                  joinRequests={joinRequests}
                  topicStats={topicStats}
                  weaknesses={weaknesses}
                  practiceSets={practiceSets}
                  questionBank={questions}
                  viewerRole={effectiveRole}
                  viewerUserId={currentUser?.uid}
                  onRefreshData={loadData}
                  onGeneratePractice={(w) => setActivePracticeModal(w)}
                  onAssignPractice={handleAssignPractice}
                  onRequestGeminiAnalysis={(stu, ctx) => handleRequestGeminiAnalysis(stu, ctx)}
                  onSeedAnalytics={handleSeedPhase4}
                  isSeeding={isSeeding}
                />
              )}

              {/* Student Portal Views */}
              {currentTab === 'student_dashboard' && (
                <StudentDashboard
                  students={students}
                  classes={classes}
                  examinations={examinations}
                  assignments={assignments}
                  examAttempts={examAttempts}
                  homeworkSubmissions={homeworkSubmissions}
                  joinRequests={joinRequests}
                  loadingData={loadingData}
                  dataError={dataError}
                  onRefreshData={loadData}
                  onNavigateTab={setCurrentTab}
                  onStartExam={handleLaunchExam}
                  onViewHomework={() => setCurrentTab('my_assignments')}
                  onOpenJoinClass={() => setCurrentTab('my_classes')}
                />
              )}

              {/* Phase 5: Student Learning Analytics, Progress & Knowledge Map */}
              {(currentTab === 'my_analytics' || currentTab === 'my_learning_progress' || currentTab === 'my_knowledge_map') && (
                <StudentAnalyticsDashboard
                  student={currentStudent}
                  studentName={currentStudent.fullName}
                  classes={classes}
                  subjects={subjects}
                  topics={topics}
                  questions={questions}
                  examinations={examinations}
                  assignments={assignments}
                  homeworkSubmissions={homeworkSubmissions}
                  joinRequests={joinRequests}
                  topicStats={topicStats.filter(
                    t =>
                      (t.studentId === currentStudent.id ||
                        (currentStudent.userId && t.studentId === currentStudent.userId)) &&
                      !t.id.startsWith('stat_demo_')
                  )}
                  weaknesses={weaknesses.filter(
                    w =>
                      (w.studentId === currentStudent.id ||
                        (currentStudent.userId && w.studentId === currentStudent.userId)) &&
                      !w.id.startsWith('wk_demo_')
                  )}
                  examAttempts={examAttempts.filter(
                    a =>
                      a.studentId === currentStudent.id ||
                      (currentStudent.userId && a.studentId === currentStudent.userId)
                  )}
                  practiceSets={practiceSets.filter(
                    p =>
                      p.studentId === currentStudent.id ||
                      (currentStudent.userId && p.studentId === currentStudent.userId)
                  )}
                  onGeneratePractice={(w) => setActivePracticeModal(w)}
                  onRequestAiExplanation={(ctx) => handleRequestGeminiAnalysis(currentStudent, ctx)}
                  onStartPractice={(prac) => setActivePracticeSession(prac)}
                  isAiLoading={loadingGeminiModal}
                />
              )}

              {/* Phase 5: Recommended Practice & Practice History */}
              {(currentTab === 'my_practice' || currentTab === 'my_recommended_practice' || currentTab === 'my_practice_history') && (
                <div className="space-y-6">
                  <div className="p-6 rounded-3xl bg-slate-900 text-white flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold">Bộ Đề Luyện Tập Thích Ứng Của Tôi</h2>
                      <p className="text-xs text-slate-400 mt-1">
                        Hệ thống tự động sinh bài luyện tập dựa trên lỗ hổng kiến thức để nâng cao năng lực học tập.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(() => {
                      const myPracticeSets = practiceSets.filter(
                        p =>
                          (p.studentId === currentStudent.id ||
                            (currentStudent.userId && p.studentId === currentStudent.userId)) &&
                          (p.status === 'assigned' || p.status === 'completed')
                      );
                      if (myPracticeSets.length === 0) {
                        return (
                          <div className="col-span-2 text-center py-16 bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
                            Chưa có bộ đề luyện tập cá nhân hóa nào được giao cho bạn.
                          </div>
                        );
                      }
                      return myPracticeSets.map((prac) => (
                        <div key={prac.id} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                                {prac.subjectName}
                              </span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                prac.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                              }`}>
                                {prac.status === 'completed' ? '✓ Đã hoàn thành' : 'Đang mở luyện tập'}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-900">{prac.title}</h3>
                            <p className="text-xs text-slate-500 mt-1">
                              Chuyên đề: <strong>{prac.targetTopicName}</strong> &bull; {prac.questions?.length || 0} câu hỏi (Dễ → Vừa → Khó)
                            </p>
                          </div>

                          {prac.status === 'completed' ? (
                            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 flex items-center justify-between text-xs">
                              <span className="text-emerald-800 font-medium">Kết quả:</span>
                              <strong className="text-sm text-emerald-700 font-bold">{prac.score}/{prac.maxScore} ({prac.percentage}%)</strong>
                            </div>
                          ) : (
                            <button
                              onClick={() => setActivePracticeSession(prac)}
                              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition"
                            >
                              Bắt đầu luyện tập ngay
                            </button>
                          )}
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              )}

              {(currentTab === 'my_assignments' || currentTab === 'my_homework') && (
                <StudentHomeworkView
                  assignments={assignments}
                  examinations={examinations}
                  examAttempts={examAttempts}
                  homeworkSubmissions={homeworkSubmissions}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  student={currentStudent}
                  approvedClassIds={approvedClassIds}
                  onStartExam={handleLaunchExam}
                  onRefresh={loadData}
                  showToast={showToast}
                />
              )}

              {(currentTab === 'my_exams' || currentTab === 'my_results') && (
                <StudentExamsView
                  examinations={examinations}
                  attempts={examAttempts}
                  assignments={assignments}
                  homeworkSubmissions={homeworkSubmissions}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  approvedClassIds={approvedClassIds}
                  student={currentStudent}
                  onStartExam={handleLaunchExam}
                  onOpenCorrection={(exam) => {
                    setStudentCorrectionExam(exam);
                    setCurrentTab('exam_correction');
                  }}
                />
              )}

              {(currentTab === 'my_profile' || currentTab === 'my_settings') && (
                <StudentProfileView students={students} classes={classes} />
              )}

              {currentTab === 'my_classes' && (
                <StudentClassesView
                  classes={classes}
                  students={students}
                  subjects={subjects}
                  joinRequests={joinRequests}
                  approvedClassIds={approvedClassIds}
                  assignments={assignments}
                  examinations={examinations}
                  homeworkSubmissions={homeworkSubmissions}
                  examAttempts={examAttempts}
                  currentStudent={currentStudent}
                  onStartExam={handleLaunchExam}
                  onRefresh={loadData}
                  showToast={showToast}
                  teacherProfiles={teacherProfiles}
                />
              )}

              {/* Phase 4 Modals */}
              {activePracticeModal && (
                <PracticeGeneratorModal
                  isOpen={true}
                  onClose={() => setActivePracticeModal(null)}
                  weakness={activePracticeModal}
                  teacherId={teacherId}
                  studentId={activePracticeModal.studentId}
                  studentName={activePracticeModal.studentName || 'Học sinh'}
                  questionBank={questions}
                  onCreated={(newPrac) => {
                    setPracticeSets(prev => [newPrac, ...prev]);
                    showToast('Đã sinh bộ đề luyện tập cá nhân hóa thành công!');
                  }}
                />
              )}

              {activePracticeSession && (
                <StudentPracticeSessionModal
                  isOpen={true}
                  onClose={() => setActivePracticeSession(null)}
                  practiceSet={activePracticeSession}
                  onPracticeFinished={async (updatedPrac) => {
                    setPracticeSets(prev => prev.map(p => p.id === updatedPrac.id ? updatedPrac : p));
                    const [updatedStats, updatedWeaknesses] = await Promise.all([
                      fetchStudentTopicStats(),
                      fetchStudentWeaknesses()
                    ]);
                    setTopicStats(updatedStats);
                    setWeaknesses(updatedWeaknesses);
                    showToast('Đã hoàn thành luyện tập và cập nhật độ tinh thông năng lực!');
                  }}
                />
              )}

              <GeminiAnalysisModal
                isOpen={loadingGeminiModal || !!activeGeminiAnalysis}
                onClose={() => {
                  setActiveGeminiAnalysis(null);
                  setLoadingGeminiModal(false);
                }}
                analysis={activeGeminiAnalysis}
                loading={loadingGeminiModal}
              />

            </>
          )}
        </main>
      </div>

      {/* Persistent Floating Class Chat Widget (auto-hidden during active Chữa đề workspace; locked during exams) */}
      {!(currentTab === 'exam_correction' && isCorrectionWorkspaceOpen) && (
        <FloatingClassChatWidget
          classes={classes}
          students={students}
          currentStudent={effectiveRole === 'student' ? currentStudent : null}
          enrolledClassIds={approvedClassIds}
          joinRequests={joinRequests}
          isTakingExam={Boolean(takingExam)}
          onNavigateToClasses={() =>
            setCurrentTab(effectiveRole === 'student' ? 'my_classes' : 'classes')
          }
          showToast={showToast}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
