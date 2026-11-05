import React, { useState, useEffect, useCallback } from 'react';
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
import {
  fetchStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  fetchClasses,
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
  deleteExamination,
  duplicateExamination,
  generateExamFromBank,
  fetchAssignments,
  fetchExamAttempts,
  seedSampleExamsAndAssignments,
  fetchStudentTopicStats,
  fetchStudentWeaknesses,
  fetchPracticeSets,
  assignPracticeSet,
  seedPhase4AnalyticsData,
  updateStudentTopicStatsAndWeaknesses,
  getDemoSampleData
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
  ExamGeneratorCriteria,
  StudentTopicStat,
  StudentWeakness,
  PersonalizedPracticeSet,
  GeminiLearningAnalysis
} from './types';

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
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [documents, setDocuments] = useState<UploadedDocument[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);

  // Phase 3 States
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [examAttempts, setExamAttempts] = useState<ExamAttempt[]>([]);
  const [takingExam, setTakingExam] = useState<Examination | null>(null);
  const [isGeneratingExam, setIsGeneratingExam] = useState(false);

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
  } | null>(null);

  const [loadingData, setLoadingData] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const teacherId = currentUser?.uid || profile?.uid || 'user_guest';

  // Load all data from Firestore
  const loadData = useCallback(async () => {
    // 1. Guard against unauthenticated clients: NEVER send queries to Firestore without Firebase Auth session
    if (!currentUser) {
      if (profile) {
        // Hydrate demo dataset in-memory without firing Firestore getDocs requests
        const demoData = getDemoSampleData(profile.role);
        setStudents(demoData.students);
        setClasses(demoData.classes);
        setSubjects(demoData.subjects);
        setTopics(demoData.topics);
        setSkills(demoData.skills);
        setDocuments(demoData.documents);
        setQuestions(demoData.questions);
        setExaminations(demoData.examinations);
        setAssignments(demoData.assignments);
        setExamAttempts(demoData.examAttempts);
        setTopicStats(demoData.topicStats);
        setWeaknesses(demoData.weaknesses);
        setPracticeSets(demoData.practiceSets);
      }
      setLoadingData(false);
      return;
    }

    // 2. Authenticated Firebase User: Fetch live data from Firestore with auth credentials
    setLoadingData(true);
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
        attRes,
        statRes,
        weakRes,
        pracRes
      ] = await Promise.all([
        fetchStudents(teacherId).catch(() => []),
        fetchClasses(teacherId).catch(() => []),
        fetchSubjects(teacherId).catch(() => []),
        fetchTopics(teacherId).catch(() => []),
        fetchSkills(teacherId).catch(() => []),
        isStudent ? Promise.resolve([]) : fetchDocuments(teacherId).catch(() => []),
        fetchQuestions(teacherId).catch(() => []),
        fetchExaminations(teacherId, isStudent).catch(() => []),
        fetchAssignments(teacherId, isStudent).catch(() => []),
        fetchExamAttempts().catch(() => []),
        fetchStudentTopicStats().catch(() => []),
        fetchStudentWeaknesses().catch(() => []),
        fetchPracticeSets().catch(() => [])
      ]);

      setStudents(stuRes);
      setClasses(clsRes);
      setSubjects(subRes);
      setTopics(topRes);
      setSkills(sklRes);
      setDocuments(docRes);
      setQuestions(qstRes);
      setExaminations(exmRes);
      setAssignments(asgRes);
      setExamAttempts(attRes);
      setTopicStats(statRes);
      setWeaknesses(weakRes);
      setPracticeSets(pracRes);
    } catch (err: any) {
      console.error('Error fetching data:', err);
    } finally {
      setLoadingData(false);
    }
  }, [currentUser, profile, teacherId, effectiveRole]);


  useEffect(() => {
    loadData();
  }, [loadData]);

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

  // Handle Gemini Learning Analysis Request
  const handleRequestGeminiAnalysis = async (studentTarget?: Student) => {
    const student = studentTarget || currentStudent;
    setLoadingGeminiModal(true);
    setActiveGeminiAnalysis(null);
    try {
      const studentTopicList = topicStats.filter(t => t.studentId === student.id);
      const studentWeaknessList = weaknesses.filter(w => w.studentId === student.id);
      const studentAttemptList = examAttempts.filter(a => a.studentId === student.id);

      const res = await fetch('/api/ai/learning-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: student.fullName,
          studentId: student.id,
          topicStats: studentTopicList.length > 0 ? studentTopicList : topicStats,
          weaknesses: studentWeaknessList.length > 0 ? studentWeaknessList : weaknesses,
          recentAttempts: studentAttemptList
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
      'dashboard',
      'students',
      'classes',
      'subjects',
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
      showToast('Đã xóa tài liệu.');
    } catch (err: any) {
      showToast('Lỗi khi xóa tài liệu.', 'error');
    }
  };

  const handleStartExtraction = async (docItem: UploadedDocument) => {
    setIsExtracting(true);
    try {
      showToast(`Đang phân tích cấu trúc đề thi "${docItem.fileName}" bằng Document AI...`);
      const response = await fetch('/api/ai/extract-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: docItem.id,
          fileUrl: docItem.fileUrl,
          fileType: docItem.fileType,
          fileName: docItem.fileName,
          subjectId: docItem.subjectId
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || errorData.details || 'Trích xuất thất bại');
      }

      const result = await response.json();
      const extractedCount = result.extractedCount || (result.questions ? result.questions.length : 0);

      await updateUploadedDocument(docItem.id, {
        status: 'extracted',
        extractedQuestionsCount: extractedCount
      });

      setDocuments(prev =>
        prev.map(d =>
          d.id === docItem.id ? { ...d, status: 'extracted', extractedQuestionsCount: extractedCount } : d
        )
      );

      const drafts: ExtractedQuestionDraft[] = (result.questions || []).map((q: any, idx: number) => ({
        tempId: `draft_${Date.now()}_${idx}`,
        questionText: q.questionText,
        questionType: q.questionType || 'single_choice',
        difficulty: q.difficulty || 'medium',
        options: Array.isArray(q.options) ? q.options : [],
        correctAnswer: q.correctAnswer || undefined,
        points: typeof q.points === 'number' ? q.points : 1,
        explanation: q.explanation || '',
        tags: q.tags || [],
        sourcePage: q.sourcePage || 1,
        approved: true,
        isUncertain: Boolean(q.isUncertain),
        uncertaintyReason: q.uncertaintyReason || '',
        confidenceScore: q.confidenceScore || 0.95
      }));

      setActiveExtraction({
        docTitle: docItem.fileName.replace(/\.[^/.]+$/, ''),
        sourceDocId: docItem.id,
        sourceFileName: docItem.fileName,
        drafts
      });

      setCurrentTab('extraction_review');
      showToast(`AI đã trích xuất thành công ${drafts.length} câu hỏi! Vui lòng kiểm duyệt.`);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Không thể trích xuất câu hỏi từ tài liệu.', 'error');
      await updateUploadedDocument(docItem.id, { status: 'error' });
      setDocuments(prev => prev.map(d => d.id === docItem.id ? { ...d, status: 'error' } : d));
    } finally {
      setIsExtracting(false);
    }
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
      showToast('Lỗi khi xóa câu hỏi.', 'error');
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
    setExaminations(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  };

  const handleDeleteExam = async (id: string) => {
    await deleteExamination(id);
    setExaminations(prev => prev.filter(e => e.id !== id));
    showToast('Đã xóa kỳ thi.');
  };

  const handleDuplicateExam = async (original: Examination) => {
    const dup = await duplicateExamination(teacherId, original);
    setExaminations(prev => [dup, ...prev]);
    showToast(`Đã nhân bản kỳ thi "${dup.title}"`);
  };

  const handleGenerateExam = async (criteria: ExamGeneratorCriteria) => {
    setIsGeneratingExam(true);
    try {
      const generated = await generateExamFromBank(teacherId, criteria, questions);
      setExaminations(prev => [generated, ...prev]);
      showToast(`Đã tạo thành công đề thi ma trận với ${generated.questions.length} câu hỏi chuẩn hóa!`);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Lỗi khi sinh đề tự động.', 'error');
    } finally {
      setIsGeneratingExam(false);
    }
  };

  // --- STUDENT & CLASS CRUD ---

  const handleAddStudent = async (data: any) => {
    const newStu = await createStudent(teacherId, data);
    setStudents(prev => [newStu, ...prev]);
    showToast(`Đã thêm học sinh ${newStu.fullName}`);
  };

  const handleUpdateStudent = async (id: string, updates: any) => {
    await updateStudent(id, updates);
    setStudents(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
    showToast('Đã cập nhật thông tin học sinh.');
  };

  const handleDeleteStudent = async (id: string) => {
    await deleteStudent(id);
    setStudents(prev => prev.filter(s => s.id !== id));
    showToast('Đã xóa học sinh.');
  };

  const handleToggleStudentStatus = async (id: string, currentStatus: 'active' | 'inactive') => {
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    await updateStudent(id, { status: nextStatus });
    setStudents(prev => prev.map(s => s.id === id ? { ...s, status: nextStatus } : s));
    showToast(`Đã đổi trạng thái sang "${nextStatus === 'active' ? 'Đang học' : 'Tạm dừng'}"`);
  };

  const handleAddClass = async (data: any) => {
    const newCls = await createClass(teacherId, data);
    setClasses(prev => [newCls, ...prev]);
    showToast(`Đã tạo lớp ${newCls.name}`);
  };

  const handleUpdateClass = async (id: string, updates: any) => {
    await updateClass(id, updates);
    setClasses(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    showToast('Đã cập nhật lớp học.');
  };

  const handleDeleteClass = async (id: string) => {
    await deleteClass(id);
    setClasses(prev => prev.filter(c => c.id !== id));
    showToast('Đã xóa lớp học.');
  };

  const handleToggleArchiveClass = async (id: string, currentStatus: 'active' | 'archived') => {
    const nextStatus = currentStatus === 'active' ? 'archived' : 'active';
    await updateClass(id, { status: nextStatus });
    setClasses(prev => prev.map(c => c.id === id ? { ...c, status: nextStatus } : c));
    showToast(`Đã chuyển lớp sang trạng thái "${nextStatus === 'active' ? 'Hoạt động' : 'Lưu trữ'}"`);
  };

  const handleAddStudentToClass = async (classId: string, studentId: string) => {
    const targetClass = classes.find(c => c.id === classId);
    if (!targetClass) return;
    const newStudentIds = [...(targetClass.studentIds || []), studentId];
    await updateClass(classId, { studentIds: newStudentIds });
    setClasses(prev => prev.map(c => c.id === classId ? { ...c, studentIds: newStudentIds } : c));
    showToast('Đã thêm học sinh vào lớp.');
  };

  const handleRemoveStudentFromClass = async (classId: string, studentId: string) => {
    const targetClass = classes.find(c => c.id === classId);
    if (!targetClass) return;
    const newStudentIds = (targetClass.studentIds || []).filter(id => id !== studentId);
    await updateClass(classId, { studentIds: newStudentIds });
    setClasses(prev => prev.map(c => c.id === classId ? { ...c, studentIds: newStudentIds } : c));
    showToast('Đã xóa học sinh khỏi lớp.');
  };

  // --- SUBJECT CRUD ---

  const handleAddSubject = async (data: any) => {
    const newSub = await createSubject(teacherId, data);
    setSubjects(prev => [newSub, ...prev]);
    showToast(`Đã tạo môn học ${newSub.name}`);
  };

  const handleUpdateSubject = async (id: string, updates: any) => {
    await updateSubject(id, updates);
    setSubjects(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
    showToast('Đã cập nhật môn học.');
  };

  const handleDeleteSubject = async (id: string) => {
    await deleteSubject(id);
    setSubjects(prev => prev.filter(s => s.id !== id));
    showToast('Đã xóa môn học.');
  };

  const handleAddTopic = async (data: any) => {
    const newTop = await createTopic(teacherId, data);
    setTopics(prev => [newTop, ...prev]);
    showToast(`Đã thêm chủ đề "${newTop.name}"`);
  };

  const handleDeleteTopic = async (id: string) => {
    await deleteTopic(id);
    setTopics(prev => prev.filter(t => t.id !== id));
    showToast('Đã xóa chủ đề.');
  };

  const handleAddSkill = async (data: any) => {
    const newSkl = await createSkill(teacherId, data);
    setSkills(prev => [newSkl, ...prev]);
    showToast(`Đã thêm kỹ năng "${newSkl.name}"`);
  };

  const handleDeleteSkill = async (id: string) => {
    await deleteSkill(id);
    setSkills(prev => prev.filter(s => s.id !== id));
    showToast('Đã xóa kỹ năng.');
  };

  // Current student object resolution
  const matchedStudent = students.find(s =>
    s.userId === profile?.uid ||
    (profile?.email && s.email && s.email.toLowerCase() === profile.email.toLowerCase())
  );

  const currentStudent: Student = matchedStudent || {
    id: profile?.uid || (students[0]?.id || 'stu_1001'),
    userId: profile?.uid,
    fullName: profile?.displayName || 'Học sinh SmartExam',
    studentCode: profile?.uid ? `HS-${profile.uid.substring(0, 6).toUpperCase()}` : 'HS2025-001',
    email: profile?.email || 'an.nguyen@student.smartexam.edu.vn',
    classIds: classes.length > 0 ? [classes[0].id] : ['cls_10A1'],
    classId: classes[0]?.id || 'cls_10A1',
    status: 'active' as const,
    createdAt: '',
    updatedAt: '',
    teacherId
  };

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
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center space-x-2 px-4 py-3 rounded-2xl shadow-xl text-sm font-medium animate-in fade-in slide-in-from-bottom-5 duration-200 ${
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
        {/* If taking an exam in student mode, hide sidebar for full-screen focus */}
        {!takingExam && (
          <Sidebar
            currentTab={currentTab}
            onSelectTab={setCurrentTab}
            studentsCount={students.length}
            classesCount={classes.length}
            subjectsCount={subjects.length}
            documentsCount={documents.length}
            questionsCount={questions.length}
            onSeedData={handleSeedData}
            isSeeding={isSeeding}
          />
        )}

        <main className={`flex-1 ${takingExam ? 'p-4 sm:p-6' : 'p-4 sm:p-6 md:p-8'} overflow-y-auto max-w-7xl mx-auto w-full`}>
          {/* Active Examination Taking Mode */}
          {takingExam ? (
            <OnlineExamEngine
              exam={takingExam}
              student={currentStudent}
              onFinishExam={attempt => {
                setExamAttempts(prev => [attempt, ...prev.filter(a => a.id !== attempt.id)]);
                showToast(`Đã nộp bài thi thành công! Điểm: ${attempt.score}/${attempt.maxScore || takingExam.totalPoints}`);
              }}
              onExit={() => {
                setTakingExam(null);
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
                  examinationsCount={examinations.length}
                  assignmentsCount={assignments.length}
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
                  onUploadDocument={handleUploadDocument}
                  onDeleteDocument={handleDeleteDocument}
                  onStartExtraction={handleStartExtraction}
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

              {currentTab === 'students' && (
                <StudentManagement
                  students={students}
                  classes={classes}
                  onAddStudent={handleAddStudent}
                  onUpdateStudent={handleUpdateStudent}
                  onDeleteStudent={handleDeleteStudent}
                  onToggleStatus={handleToggleStudentStatus}
                  onSeedData={handleSeedData}
                  isSeeding={isSeeding}
                />
              )}

              {currentTab === 'classes' && (
                <ClassManagement
                  classes={classes}
                  students={students}
                  subjects={subjects}
                  onAddClass={handleAddClass}
                  onUpdateClass={handleUpdateClass}
                  onDeleteClass={handleDeleteClass}
                  onToggleArchive={handleToggleArchiveClass}
                  onAddStudentToClass={handleAddStudentToClass}
                  onRemoveStudentFromClass={handleRemoveStudentFromClass}
                />
              )}

              {currentTab === 'subjects' && (
                <SubjectManagement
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
                />
              )}

              {/* Phase 3 & 5: Teacher Views */}
              {(currentTab === 'assignments_exams' || currentTab === 'examinations') && (
                <AssignmentsExamsView
                  teacherId={teacherId}
                  examinations={examinations}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  students={students}
                  bankQuestions={questions}
                  onCreateExam={handleCreateExam}
                  onUpdateExam={handleUpdateExam}
                  onDeleteExam={handleDeleteExam}
                  onDuplicateExam={handleDuplicateExam}
                  onGenerateExam={handleGenerateExam}
                  onSeedSampleData={handleSeedPhase3}
                  onStartDocToExamReview={(data: any) => {
                    setActiveExtraction(data);
                    setCurrentTab('extraction_review');
                  }}
                  isGenerating={isGeneratingExam}
                  isSeeding={isSeeding}
                  showToast={showToast}
                />
              )}

              {currentTab === 'homework' && (
                <AssignmentsExamsView
                  teacherId={teacherId}
                  examinations={examinations}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  students={students}
                  bankQuestions={questions}
                  onCreateExam={handleCreateExam}
                  onUpdateExam={handleUpdateExam}
                  onDeleteExam={handleDeleteExam}
                  onDuplicateExam={handleDuplicateExam}
                  onGenerateExam={handleGenerateExam}
                  onSeedSampleData={handleSeedPhase3}
                  onStartDocToExamReview={(data: any) => {
                    setActiveExtraction(data);
                    setCurrentTab('extraction_review');
                  }}
                  isGenerating={isGeneratingExam}
                  isSeeding={isSeeding}
                  showToast={showToast}
                />
              )}

              {currentTab === 'exam_generator' && (
                <AssignmentsExamsView
                  teacherId={teacherId}
                  examinations={examinations}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  students={students}
                  bankQuestions={questions}
                  onCreateExam={handleCreateExam}
                  onUpdateExam={handleUpdateExam}
                  onDeleteExam={handleDeleteExam}
                  onDuplicateExam={handleDuplicateExam}
                  onGenerateExam={handleGenerateExam}
                  onSeedSampleData={handleSeedPhase3}
                  isGenerating={isGeneratingExam}
                  isSeeding={isSeeding}
                  showToast={showToast}
                />
              )}

              {currentTab === 'exam_monitoring' && (
                <AssignmentsExamsView
                  teacherId={teacherId}
                  examinations={examinations}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  students={students}
                  bankQuestions={questions}
                  onCreateExam={handleCreateExam}
                  onUpdateExam={handleUpdateExam}
                  onDeleteExam={handleDeleteExam}
                  onDuplicateExam={handleDuplicateExam}
                  onGenerateExam={handleGenerateExam}
                  onSeedSampleData={handleSeedPhase3}
                  isGenerating={isGeneratingExam}
                  isSeeding={isSeeding}
                  showToast={showToast}
                />
              )}

              {currentTab === 'results' && (
                <AssignmentsExamsView
                  teacherId={teacherId}
                  examinations={examinations}
                  subjects={subjects}
                  topics={topics}
                  skills={skills}
                  classes={classes}
                  students={students}
                  bankQuestions={questions}
                  onCreateExam={handleCreateExam}
                  onUpdateExam={handleUpdateExam}
                  onDeleteExam={handleDeleteExam}
                  onDuplicateExam={handleDuplicateExam}
                  onGenerateExam={handleGenerateExam}
                  onSeedSampleData={handleSeedPhase3}
                  isGenerating={isGeneratingExam}
                  isSeeding={isSeeding}
                  showToast={showToast}
                />
              )}

              {(currentTab === 'settings' || currentTab === 'permissions') && (
                <SecurityPermissionsView />
              )}

              {/* Phase 5: Class Analytics & Learning Diagnostics */}
              {currentTab === 'analytics' && (
                <ClassAnalyticsDashboard
                  students={students}
                  classes={classes}
                  subjects={subjects}
                  topics={topics}
                  examinations={examinations}
                  topicStats={topicStats}
                  weaknesses={weaknesses}
                  practiceSets={practiceSets}
                  questionBank={questions}
                  onGeneratePractice={(w) => setActivePracticeModal(w)}
                  onAssignPractice={handleAssignPractice}
                  onRequestGeminiAnalysis={(stu) => handleRequestGeminiAnalysis(stu)}
                  onSeedAnalytics={handleSeedPhase4}
                  isSeeding={isSeeding}
                />
              )}

              {(currentTab === 'weakness_analysis' || currentTab === 'personalized_practice') && (
                <TeacherAnalyticsView
                  students={students}
                  classes={classes}
                  topicStats={topicStats}
                  weaknesses={weaknesses}
                  practiceSets={practiceSets}
                  questionBank={questions}
                  onGeneratePractice={(w) => setActivePracticeModal(w)}
                  onAssignPractice={handleAssignPractice}
                  onRequestGeminiAnalysis={(stu) => handleRequestGeminiAnalysis(stu)}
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
                  onNavigateTab={setCurrentTab}
                  onStartExam={exam => setTakingExam(exam)}
                  onViewHomework={() => setCurrentTab('my_assignments')}
                />
              )}

              {/* Phase 5: Student Learning Analytics, Progress & Knowledge Map */}
              {(currentTab === 'my_analytics' || currentTab === 'my_learning_progress' || currentTab === 'my_knowledge_map') && (
                <StudentAnalyticsDashboard
                  studentName={currentStudent.fullName}
                  topicStats={topicStats.filter(t => t.studentId === currentStudent.id).length > 0
                    ? topicStats.filter(t => t.studentId === currentStudent.id)
                    : topicStats}
                  weaknesses={weaknesses.filter(w => w.studentId === currentStudent.id).length > 0
                    ? weaknesses.filter(w => w.studentId === currentStudent.id)
                    : weaknesses}
                  examAttempts={examAttempts.filter(a => a.studentId === currentStudent.id)}
                  practiceSets={practiceSets.filter(p => p.studentId === currentStudent.id)}
                  onGeneratePractice={(w) => setActivePracticeModal(w)}
                  onRequestAiExplanation={() => handleRequestGeminiAnalysis(currentStudent)}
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
                    {practiceSets.filter(p => p.studentId === currentStudent.id || p.status === 'assigned' || p.status === 'completed').length === 0 ? (
                      <div className="col-span-2 text-center py-16 bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
                        Chưa có bộ đề luyện tập cá nhân hóa nào được giao cho bạn.
                      </div>
                    ) : (
                      practiceSets.filter(p => p.studentId === currentStudent.id || p.status === 'assigned' || p.status === 'completed').map((prac) => (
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
                      ))
                    )}
                  </div>
                </div>
              )}

              {(currentTab === 'my_assignments' || currentTab === 'my_homework') && (
                <StudentHomeworkView
                  student={currentStudent}
                  showToast={showToast}
                />
              )}

              {(currentTab === 'my_exams' || currentTab === 'my_results') && (
                <StudentExamsView
                  students={students}
                  examinations={examinations}
                  examAttempts={examAttempts}
                  onStartExam={exam => setTakingExam(exam)}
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
                  onRefresh={loadData}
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
