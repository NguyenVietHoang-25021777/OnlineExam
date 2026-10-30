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
import { StudentHomeworkView } from './components/homework/StudentHomeworkView';
import { OnlineExamEngine } from './components/exams/OnlineExamEngine';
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
  seedSampleExamsAndAssignments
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
  ExamGeneratorCriteria
} from './types';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

const TEACHER_UID = 'teacher_demo_nguyenviethoang';

const MainApp: React.FC = () => {
  const { profile, effectiveRole } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');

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

  const teacherId = profile?.uid || TEACHER_UID;

  // Load all data from Firestore
  const loadData = useCallback(async () => {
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
        attRes
      ] = await Promise.all([
        fetchStudents(teacherId).catch(() => []),
        fetchClasses(teacherId).catch(() => []),
        fetchSubjects(teacherId).catch(() => []),
        fetchTopics(teacherId).catch(() => []),
        fetchSkills(teacherId).catch(() => []),
        fetchDocuments(teacherId).catch(() => []),
        fetchQuestions(teacherId).catch(() => []),
        fetchExaminations(teacherId, isStudent).catch(() => []),
        fetchAssignments(teacherId, isStudent).catch(() => []),
        fetchExamAttempts().catch(() => [])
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
    } catch (err: any) {
      console.error('Error fetching data:', err);
    } finally {
      setLoadingData(false);
    }
  }, [teacherId, effectiveRole]);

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

  // If role changes, ensure currentTab matches the role
  useEffect(() => {
    if (effectiveRole === 'student') {
      if (
        currentTab === 'dashboard' ||
        currentTab === 'documents' ||
        currentTab === 'extraction_review' ||
        currentTab === 'questions' ||
        currentTab === 'students' ||
        currentTab === 'classes' ||
        currentTab === 'subjects' ||
        currentTab === 'assignments_exams' ||
        currentTab === 'permissions'
      ) {
        setCurrentTab('student_dashboard');
      }
    } else {
      if (
        currentTab === 'student_dashboard' ||
        currentTab === 'my_classes' ||
        currentTab === 'my_exams' ||
        currentTab === 'my_homework' ||
        currentTab === 'my_profile'
      ) {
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
      const response = await fetch('/api/extract-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: docItem.id,
          fileUrl: docItem.fileUrl,
          fileType: docItem.fileType,
          subjectId: docItem.subjectId
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Trích xuất thất bại');
      }

      const result = await response.json();
      await updateUploadedDocument(docItem.id, {
        status: 'extracted',
        extractedQuestionsCount: result.extractedCount || 0
      });

      setDocuments(prev =>
        prev.map(d =>
          d.id === docItem.id ? { ...d, status: 'extracted', extractedQuestionsCount: result.extractedCount || 0 } : d
        )
      );

      setActiveExtraction({
        docTitle: docItem.fileName,
        sourceDocId: docItem.id,
        sourceFileName: docItem.fileName,
        drafts: result.questions
      });

      setCurrentTab('extraction_review');
      showToast(`AI đã trích xuất thành công ${result.extractedCount} câu hỏi! Vui lòng kiểm duyệt.`);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Không thể trích xuất câu hỏi từ tài liệu.', 'error');
      await updateUploadedDocument(docItem.id, { status: 'error' });
      setDocuments(prev => prev.map(d => d.id === docItem.id ? { ...d, status: 'error' } : d));
    } finally {
      setIsExtracting(false);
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
  const currentStudent =
    students.find(s => s.userId === profile?.uid || s.email === profile?.email) ||
    students[0] || {
      id: 'stu_1001',
      fullName: profile?.displayName || 'Nguyễn Văn An',
      studentCode: 'HS2025-001',
      email: profile?.email || 'an.nguyen@student.smartexam.edu.vn',
      classIds: classes.length > 0 ? [classes[0].id] : ['cls_10A1'],
      classId: classes[0]?.id || 'cls_10A1',
      status: 'active' as const,
      createdAt: '',
      updatedAt: '',
      teacherId
    };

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
                  onSaveToQuestionBank={handleSaveExtractedQuestions}
                  onBack={() => setCurrentTab('documents')}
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

              {/* Phase 3: Examinations & Homework View */}
              {currentTab === 'assignments_exams' && (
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

              {currentTab === 'permissions' && (
                <SecurityPermissionsView />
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
                  onViewHomework={() => setCurrentTab('my_homework')}
                />
              )}

              {currentTab === 'my_classes' && (
                <StudentClassesView
                  classes={classes}
                  students={students}
                  subjects={subjects}
                />
              )}

              {currentTab === 'my_homework' && (
                <StudentHomeworkView
                  student={currentStudent}
                  showToast={showToast}
                />
              )}

              {currentTab === 'my_exams' && (
                <StudentExamsView
                  students={students}
                  examinations={examinations}
                  examAttempts={examAttempts}
                  onStartExam={exam => setTakingExam(exam)}
                />
              )}

              {currentTab === 'my_profile' && (
                <StudentProfileView students={students} classes={classes} />
              )}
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
