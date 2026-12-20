import React, { useState, useMemo, useEffect } from 'react';
import {
  School,
  Users,
  BookOpen,
  Calendar,
  MapPin,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  KeyRound,
  AlertCircle,
  Loader2,
  GraduationCap,
  ArrowLeft,
  FileText,
  ClipboardList,
  Download,
  Upload,
  Send,
  Play,
  Award,
  MessageSquare,
  Filter,
  Trophy,
  RefreshCw,
  Eye
} from 'lucide-react';
import {
  ClassRoom,
  Subject,
  ClassJoinRequest,
  Assignment,
  Examination,
  HomeworkSubmission,
  ExamAttempt,
  ExamLaunchMode,
  Student,
  StudentLearningItemStatus,
  UserProfile
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  createClassJoinRequest,
  submitHomework,
  uploadFileToSupabaseStorage,
  downloadFileWithAuth,
  validateUploadFile
} from '../../services/dbService';
import { ClassChatPanel } from '../classes/ClassChatPanel';
import { ClassAnnouncementsBoard } from '../classes/ClassAnnouncementsBoard';
import { openFloatingClassChat } from '../classes/FloatingClassChatWidget';
import { ExamLeaderboardModal } from '../exams/ExamLeaderboardModal';
import { getCanonicalClassStudents } from '../../utils/dashboardMetrics';
import { resolveClassTeacherDisplayName } from '../../utils/teacherResolver';
import { summarizeStudentExamAttempts } from '../../utils/examAttempts';

interface StudentClassesViewProps {
  classes: ClassRoom[];
  students?: Student[];
  subjects: Subject[];
  joinRequests: ClassJoinRequest[];
  approvedClassIds?: string[];
  assignments?: Assignment[];
  examinations?: Examination[];
  homeworkSubmissions?: HomeworkSubmission[];
  examAttempts?: ExamAttempt[];
  currentStudent?: Student;
  onStartExam?: (exam: Examination, options?: { mode?: ExamLaunchMode; attemptId?: string }) => void;
  onRefresh: () => Promise<void>;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
  teacherProfiles?: Record<string, UserProfile>;
}

const STATUS_META: Record<
  StudentLearningItemStatus,
  { label: string; enLabel: string; badgeClass: string }
> = {
  not_started: {
    label: 'Chưa làm',
    enLabel: 'Not started',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200'
  },
  in_progress: {
    label: 'Đang làm',
    enLabel: 'In progress',
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200'
  },
  submitted: {
    label: 'Đã nộp',
    enLabel: 'Submitted',
    badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200'
  },
  graded: {
    label: 'Đã chấm điểm',
    enLabel: 'Graded',
    badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200'
  },
  overdue: {
    label: 'Quá hạn',
    enLabel: 'Overdue',
    badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200'
  }
};

const StudentClassesView: React.FC<StudentClassesViewProps> = ({
  classes,
  students = [],
  subjects,
  joinRequests,
  approvedClassIds = [],
  assignments = [],
  examinations = [],
  homeworkSubmissions = [],
  examAttempts = [],
  currentStudent,
  onStartExam,
  onRefresh,
  showToast,
  teacherProfiles
}) => {
  const { currentUser: user } = useAuth();
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [classCodeInput, setClassCodeInput] = useState('');
  const [isSubmittingJoin, setIsSubmittingJoin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected class for the Central Class Learning Workspace
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<'items' | 'chat' | 'classmates' | 'info'>('items');
  const [itemTypeFilter, setItemTypeFilter] = useState<'all' | 'homework' | 'examination'>('all');
  const [leaderboardExam, setLeaderboardExam] = useState<Examination | null>(null);

  // Homework submission modal state inside class view
  const [activeHomework, setActiveHomework] = useState<Assignment | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isSubmittingHomework, setIsSubmittingHomework] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const studentUid = currentStudent?.id || user?.uid || '';
  const studentName = currentStudent?.fullName || user?.displayName || 'Học sinh';

  // Canonical set of approved class IDs for this student
  const effectiveApprovedClassIds = useMemo(() => {
    const set = new Set<string>(approvedClassIds);
    const stuIds = new Set<string>(
      [studentUid, user?.uid || '', currentStudent?.id || '', currentStudent?.userId || ''].filter(Boolean)
    );
    classes.forEach(cls => {
      if (cls.studentIds?.some(id => stuIds.has(id))) {
        set.add(cls.id);
      }
    });
    joinRequests.forEach(req => {
      if (
        (stuIds.has(req.studentUid || '') || stuIds.has(req.studentId || '')) &&
        req.status === 'approved'
      ) {
        set.add(req.classId);
      }
    });
    if (currentStudent?.classIds) {
      currentStudent.classIds.forEach(cid => set.add(cid));
    }
    return set;
  }, [approvedClassIds, classes, joinRequests, studentUid, user?.uid, currentStudent]);

  // Classes the student is officially enrolled & approved in
  const myClasses = useMemo(
    () => classes.filter(c => effectiveApprovedClassIds.has(c.id)),
    [classes, effectiveApprovedClassIds]
  );

  const selectedClass = useMemo(
    () => myClasses.find(c => c.id === selectedClassId) || null,
    [myClasses, selectedClassId]
  );

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);

    const cleanCode = classCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setErrorMsg('Vui lòng nhập mã lớp học do giáo viên cung cấp.');
      return;
    }

    setIsSubmittingJoin(true);
    try {
      const result = await createClassJoinRequest(
        cleanCode,
        user.uid,
        studentName,
        user.email || ''
      );
      showToast?.(result.message, 'success');
      setClassCodeInput('');
      setIsJoinModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể gửi yêu cầu tham gia lớp.');
    } finally {
      setIsSubmittingJoin(false);
    }
  };

  const handleOpenHomeworkModal = (asg: Assignment, existingSub?: HomeworkSubmission) => {
    setActiveHomework(asg);
    setSubmissionText(existingSub?.content || '');
    setSelectedFile(null);
    setUploadProgress(0);
  };

  const handleSubmitHomeworkInClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHomework || !studentUid) return;

    if (!submissionText.trim() && !selectedFile) {
      showToast?.('Vui lòng nhập nội dung bài làm hoặc đính kèm tệp bài làm.', 'error');
      return;
    }

    setIsSubmittingHomework(true);
    try {
      const uploadedAttachments: {
        id: string;
        name: string;
        url: string;
        type: string;
        size: number;
        fileId?: string;
        storagePath?: string;
      }[] = [];

      if (selectedFile) {
        validateUploadFile(selectedFile);
        const uploaded = await uploadFileToSupabaseStorage(selectedFile, {
          purpose: 'submissions',
          uploaderId: studentUid,
          uploaderRole: 'student',
          assignmentId: activeHomework.id,
          classId: selectedClass?.id || activeHomework.classIds?.[0],
          onProgress: pct => setUploadProgress(pct)
        });
        uploadedAttachments.push({
          id: uploaded.fileId || `att_${Date.now()}`,
          name: uploaded.name,
          url: uploaded.fileUrl,
          type: uploaded.type,
          size: uploaded.size,
          fileId: uploaded.fileId,
          storagePath: uploaded.storagePath
        });
      }

      await submitHomework({
        assignmentId: activeHomework.id,
        assignmentTitle: activeHomework.title,
        studentId: currentStudent?.id || studentUid,
        studentUid,
        studentEmail: currentStudent?.email || user?.email || '',
        studentName,
        classId: selectedClass?.id || activeHomework.classId || activeHomework.classIds?.[0] || '',
        teacherId: activeHomework.teacherId,
        content: submissionText.trim() || (selectedFile ? `Nộp tệp đính kèm: ${selectedFile.name}` : ''),
        attachments: uploadedAttachments,
        submittedAt: new Date().toISOString()
      });

      showToast?.(`Đã nộp bài tập "${activeHomework.title}" thành công!`, 'success');
      setActiveHomework(null);
      setSubmissionText('');
      setSelectedFile(null);
      await onRefresh();
    } catch (err: any) {
      showToast?.(err.message || 'Lỗi khi nộp bài tập.', 'error');
    } finally {
      setIsSubmittingHomework(false);
    }
  };

  // Compute learning items (Homework + Examinations) strictly for the selected approved class
  const selectedClassWorkspace = useMemo(() => {
    if (!selectedClass) return null;

    const myIdSet = new Set<string>(
      [studentUid, currentStudent?.id || '', currentStudent?.userId || ''].filter(Boolean)
    );

    // Only items assigned to this approved class (and to this student if studentIds is specified)
    const classHomework = assignments.filter(a => {
      if (a.status !== 'published' && a.status !== 'closed') return false;
      const inClass = a.classIds?.includes(selectedClass.id) || a.classId === selectedClass.id;
      if (!inClass) return false;
      if (Array.isArray(a.studentIds) && a.studentIds.length > 0) {
        return a.studentIds.some(tid => myIdSet.has(tid));
      }
      return true;
    });

    const classExaminations = examinations.filter(
      e =>
        ['published', 'scheduled', 'active', 'completed'].includes(e.status) &&
        (e.classIds?.includes(selectedClass.id) || e.classId === selectedClass.id)
    );

    const unifiedItems = [
      ...classHomework.map(asg => {
        const matchingSubs = homeworkSubmissions
          .filter(
            s =>
              s.assignmentId === asg.id &&
              (myIdSet.has(s.studentId) ||
                (s.userId && myIdSet.has(s.userId)) ||
                (s.studentUid && myIdSet.has(s.studentUid)))
          )
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
        const submission = matchingSubs[0];
        const dueStr = asg.deadline || asg.dueDate;
        const dueMs = dueStr ? new Date(dueStr).getTime() : Infinity;

        let itemStatus: StudentLearningItemStatus = 'not_started';
        if (submission) {
          if (submission.status === 'graded' && typeof submission.grade === 'number') {
            itemStatus = 'graded';
          } else {
            itemStatus = 'submitted';
          }
        } else if (nowMs > dueMs || asg.status === 'closed') {
          itemStatus = 'overdue';
        }

        return {
          id: asg.id,
          type: 'homework' as const,
          title: asg.title,
          description: asg.description,
          subjectName:
            subjects.find(s => s.id === asg.subjectId)?.name || 'Môn học',
          assignedDate: asg.createdAt,
          deadline: asg.deadline || asg.dueDate || asg.createdAt,
          durationMinutes: undefined as number | undefined,
          totalPoints: asg.totalPoints || 10,
          attachments: asg.attachments || [],
          status: itemStatus,
          grade: submission?.status === 'graded' ? submission.grade : undefined,
          feedback: submission?.feedback,
          rawAssignment: asg,
          rawSubmission: submission,
          rawExam: undefined as Examination | undefined,
          rawAttempt: undefined as ExamAttempt | undefined
        };
      }),
      ...classExaminations.map(exm => {
        const stuIds = new Set([studentUid, currentStudent?.id, currentStudent?.userId].filter(Boolean));
        const matchingAttempts = examAttempts.filter(
          att =>
            att.examId === exm.id &&
            (stuIds.has(att.studentId) || (att.studentUid && stuIds.has(att.studentUid)))
        );
        const attemptSummary = summarizeStudentExamAttempts(exm, matchingAttempts, nowMs);
        const attempt =
          attemptSummary.inProgressAttempt ||
          attemptSummary.officialAttempt ||
          attemptSummary.latestAttempt ||
          undefined;

        let itemStatus: StudentLearningItemStatus = 'not_started';
        if (attemptSummary.inProgressAttempt && attemptSummary.canResume) {
          itemStatus = 'in_progress';
        } else if (attemptSummary.completedCount > 0) {
          itemStatus = attemptSummary.officialScore !== null ? 'graded' : 'submitted';
        } else if (
          attemptSummary.blockedReasonCode === 'DEADLINE_PASSED' ||
          attemptSummary.blockedReasonCode === 'EXAM_CLOSED'
        ) {
          itemStatus = 'overdue';
        }

        return {
          id: exm.id,
          type: 'examination' as const,
          title: exm.title,
          description: exm.description || `${exm.totalQuestions} câu hỏi trắc nghiệm & tự luận`,
          subjectName: exm.subjectName || subjects.find(s => s.id === exm.subjectId)?.name || 'Môn học',
          assignedDate: exm.createdAt,
          deadline: exm.deadline || exm.startTime || exm.createdAt,
          durationMinutes: exm.durationMinutes,
          totalPoints: exm.totalPoints || 10,
          attachments: [] as {
            name: string;
            url: string;
            type: string;
            size: number;
            fileId?: string;
            storagePath?: string;
          }[],
          status: itemStatus,
          grade: attemptSummary.officialScore !== null ? attemptSummary.officialScore : undefined,
          feedback: attemptSummary.officialAttempt?.feedback || attempt?.feedback,
          attemptSummary,
          rawAssignment: undefined as Assignment | undefined,
          rawSubmission: undefined as HomeworkSubmission | undefined,
          rawExam: exm,
          rawAttempt: attempt
        };
      })
    ].sort((a, b) => new Date(b.assignedDate).getTime() - new Date(a.assignedDate).getTime());

    // Classmates in this class (deduplicated & active only)
    const classmates = getCanonicalClassStudents(
      selectedClass,
      students,
      joinRequests
    );

    const classSubjects = subjects.filter(s => selectedClass.subjectIds?.includes(s.id));

    return {
      unifiedItems,
      classHomework,
      classExaminations,
      classmates,
      classSubjects
    };
  }, [
    selectedClass,
    assignments,
    examinations,
    homeworkSubmissions,
    examAttempts,
    studentUid,
    subjects,
    students,
    joinRequests,
    nowMs
  ]);

  // ============================================================================
  // RENDER: CENTRAL CLASS LEARNING WORKSPACE (Inside a Selected Approved Class)
  // ============================================================================
  if (selectedClass && selectedClassWorkspace) {
    const filteredItems = selectedClassWorkspace.unifiedItems.filter(item =>
      itemTypeFilter === 'all' ? true : item.type === itemTypeFilter
    );

    return (
      <div className="space-y-6 animate-fadeIn">
        {/* Top Class Banner */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-start gap-4">
              <button
                onClick={() => setSelectedClassId(null)}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition flex items-center gap-1.5 text-xs font-bold shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Lớp học của tôi</span>
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-bold text-slate-900">{selectedClass.name}</h2>
                  <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Mã lớp: {selectedClass.code}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Đã tham gia chính thức
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-1">
                  Giáo viên phụ trách:{' '}
                  <strong className="text-slate-800">
                    {resolveClassTeacherDisplayName(selectedClass, teacherProfiles)}
                  </strong>{' '}
                  • {selectedClass.grade} • Năm học {selectedClass.academicYear}
                  {selectedClass.room ? ` • Phòng ${selectedClass.room}` : ''}
                </p>
              </div>
            </div>

            {/* Quick Class Stats */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <span className="text-slate-500">Tổng bài giao: </span>
                <strong className="text-slate-900">{selectedClassWorkspace.unifiedItems.length}</strong>
              </div>
              <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <span className="text-emerald-700">Đã nộp / Đã chấm: </span>
                <strong className="text-emerald-900">
                  {
                    selectedClassWorkspace.unifiedItems.filter(
                      i => i.status === 'submitted' || i.status === 'graded'
                    ).length
                  }
                </strong>
              </div>
            </div>
          </div>

          {/* Sub-tabs inside Class Workspace */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setWorkspaceTab('items')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  workspaceTab === 'items'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                <span>Bài tập & Bài thi ({selectedClassWorkspace.unifiedItems.length})</span>
              </button>
              <button
                onClick={() => openFloatingClassChat(selectedClass.id)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/70"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Mở Chat Nổi (Class Chat)</span>
              </button>
              <button
                onClick={() => setWorkspaceTab('classmates')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  workspaceTab === 'classmates'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Bạn cùng lớp ({selectedClassWorkspace.classmates.length})</span>
              </button>
              <button
                onClick={() => setWorkspaceTab('info')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  workspaceTab === 'info'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Thông tin lớp & Môn học</span>
              </button>
            </div>

            {workspaceTab === 'items' && (
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'homework', label: 'Bài tập (Homework)' },
                    { id: 'examination', label: 'Bài thi (Examination)' }
                  ] as const
                ).map(f => (
                  <button
                    key={f.id}
                    onClick={() => setItemTypeFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      itemTypeFilter === f.id
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ALWAYS-VISIBLE CLASS ANNOUNCEMENTS & HOMEWORK/EXAM REMINDERS */}
        <ClassAnnouncementsBoard
          mode="student"
          classRoom={selectedClass}
          classAssignments={selectedClassWorkspace.classHomework}
          classExaminations={selectedClassWorkspace.classExaminations}
          homeworkSubmissions={homeworkSubmissions}
          examAttempts={examAttempts}
          studentUid={studentUid}
          onOpenAssignment={handleOpenHomeworkModal}
          onStartExam={onStartExam ? exam => onStartExam(exam) : undefined}
          showToast={showToast}
        />

        {/* WORKSPACE TAB 1: HOMEWORK & EXAMINATIONS ASSIGNED TO THIS CLASS */}
        {workspaceTab === 'items' && (
          <div className="space-y-4">
            {filteredItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
                <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-700 mb-1">
                  Chưa có Bài tập hoặc Bài thi nào trong mục này
                </h3>
                <p className="text-xs text-slate-500">
                  Khi giáo viên giao bài tập hoặc đề thi mới cho lớp {selectedClass.name}, nội dung sẽ hiển thị tại đây.
                </p>
              </div>
            ) : (
              filteredItems.map(item => {
                const statusInfo = STATUS_META[item.status];
                return (
                  <div
                    key={`${item.type}_${item.id}`}
                    className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:border-blue-300 transition space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                              item.type === 'homework'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {item.type === 'homework' ? (
                              <>
                                <FileText className="w-3.5 h-3.5" />
                                <span>Bài tập về nhà</span>
                              </>
                            ) : (
                              <>
                                <ClipboardList className="w-3.5 h-3.5" />
                                <span>Bài thi trực tuyến</span>
                              </>
                            )}
                          </span>

                          <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700">
                            {item.subjectName}
                          </span>

                          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${statusInfo.badgeClass}`}>
                            {statusInfo.label} ({statusInfo.enLabel})
                          </span>
                        </div>

                        <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                        {item.description && (
                          <p className="text-sm text-slate-600 whitespace-pre-line">{item.description}</p>
                        )}

                        {/* Metadata row: Assigned date, Deadline, Duration */}
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>Ngày giao: {new Date(item.assignedDate).toLocaleDateString('vi-VN')}</span>
                          </span>
                          <span className="flex items-center gap-1.5 font-medium text-slate-700">
                            <Clock className="w-3.5 h-3.5 text-rose-500" />
                            <span>
                              Hạn nộp:{' '}
                              {item.deadline
                                ? new Date(item.deadline).toLocaleString('vi-VN')
                                : 'Không giới hạn'}
                            </span>
                          </span>
                          {item.durationMinutes && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                              Thời gian làm bài: {item.durationMinutes} phút
                            </span>
                          )}
                          <span className="font-semibold text-slate-700">
                            Thang điểm: {item.totalPoints}
                          </span>
                        </div>

                        {/* Teacher Attachments */}
                        {item.attachments && item.attachments.length > 0 && (
                          <div className="pt-2">
                            <p className="text-xs font-bold text-slate-700 mb-1.5">Tài liệu đính kèm:</p>
                            <div className="flex flex-wrap gap-2">
                              {item.attachments.map((att, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => downloadFileWithAuth(att)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-blue-50 text-blue-600 border border-slate-200 text-xs font-bold transition"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>{att.name}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Right column: Grade display & Action button */}
                      <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3 shrink-0">
                        {typeof item.grade === 'number' && (
                          <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-right">
                            <p className="text-[11px] font-bold text-emerald-700 uppercase">Điểm đạt được</p>
                            <p className="text-xl font-black text-emerald-800">
                              {item.grade} / {item.totalPoints}
                            </p>
                          </div>
                        )}

                        {item.type === 'homework' && item.rawAssignment && (
                          <button
                            onClick={() => handleOpenHomeworkModal(item.rawAssignment!, item.rawSubmission)}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
                          >
                            <Upload className="w-4 h-4" />
                            <span>
                              {item.rawSubmission ? 'Xem / Nộp lại bài tập' : 'Mở & Nộp bài tập'}
                            </span>
                          </button>
                        )}

                        {item.type === 'examination' && item.rawExam && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setLeaderboardExam(item.rawExam!)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition cursor-pointer"
                            >
                              <Trophy className="w-4 h-4 text-amber-600" />
                              <span>Bảng xếp hạng</span>
                            </button>

                            {onStartExam && 'attemptSummary' in item && item.attemptSummary && (
                              <>
                                {item.attemptSummary.completedCount > 0 && item.attemptSummary.officialAttempt && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onStartExam(item.rawExam!, {
                                        mode: 'view_result',
                                        attemptId: item.attemptSummary!.officialAttempt!.id
                                      })
                                    }
                                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                                  >
                                    <Eye className="w-4 h-4" />
                                    <span>Xem kết quả ({item.attemptSummary.completedCount} lượt)</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={!item.attemptSummary.canStartOrRetake}
                                  onClick={() => {
                                    if (item.attemptSummary!.canResume && item.attemptSummary!.inProgressAttempt) {
                                      onStartExam(item.rawExam!, {
                                        mode: 'resume_or_start',
                                        attemptId: item.attemptSummary!.inProgressAttempt!.id
                                      });
                                    } else if (item.attemptSummary!.canRetake) {
                                      onStartExam(item.rawExam!, { mode: 'retake' });
                                    } else {
                                      onStartExam(item.rawExam!, { mode: 'resume_or_start' });
                                    }
                                  }}
                                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition ${
                                    item.attemptSummary.canStartOrRetake
                                      ? item.attemptSummary.canRetake
                                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                                        : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                                      : item.attemptSummary.completedCount > 0
                                      ? 'bg-emerald-100 text-emerald-800 cursor-default'
                                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                  }`}
                                >
                                  {item.attemptSummary.canRetake ? (
                                    <RefreshCw className="w-4 h-4" />
                                  ) : (
                                    <Play className="w-4 h-4" />
                                  )}
                                  <span>
                                    {item.attemptSummary.canResume
                                      ? `Tiếp tục lượt #${item.attemptSummary.inProgressAttempt?.attemptNumber || item.attemptSummary.totalAttemptsCount}`
                                      : item.attemptSummary.canRetake
                                      ? item.attemptSummary.isUnlimited
                                        ? `Làm lại (Lượt #${item.attemptSummary.totalAttemptsCount + 1})`
                                        : `Làm lại (${item.attemptSummary.completedCount}/${item.attemptSummary.maxAttempts})`
                                      : item.attemptSummary.completedCount > 0
                                      ? item.attemptSummary.maxAttempts > 1
                                        ? 'Hết lượt làm bài'
                                        : 'Đã hoàn thành bài thi'
                                      : item.status === 'overdue'
                                      ? 'Đã quá hạn thi'
                                      : 'Bắt đầu làm bài thi'}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Teacher Feedback Box when available */}
                    {item.feedback && (
                      <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
                        <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Nhận xét của Giáo viên: </span>
                          <span>{item.feedback}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* WORKSPACE TAB: CLASS CHAT */}
        {workspaceTab === 'chat' && (
          <ClassChatPanel
            classRoom={selectedClass}
            students={students}
            currentStudent={currentStudent}
            enrolledClassIds={Array.from(effectiveApprovedClassIds)}
            joinRequests={joinRequests}
            showToast={showToast}
          />
        )}

        {/* WORKSPACE TAB 2: CLASSMATES */}
        {workspaceTab === 'classmates' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-800 mb-4">
              Danh sách thành viên lớp {selectedClass.name} ({selectedClassWorkspace.classmates.length} học sinh)
            </h3>
            {selectedClassWorkspace.classmates.length === 0 ? (
              <p className="text-xs text-slate-500">Chưa có thông tin thành viên.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedClassWorkspace.classmates.map(mate => (
                  <div
                    key={mate.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center gap-3"
                  >
                    <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {(mate.fullName || 'H').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {mate.fullName} {mate.id === studentUid ? '(Bạn)' : ''}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {mate.studentCode || 'Thành viên lớp'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* WORKSPACE TAB 3: CLASS INFO & SUBJECTS */}
        {workspaceTab === 'info' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-800 mb-2">Giới thiệu lớp học</h3>
              <p className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-100">
                {selectedClass.description || 'Không có ghi chú thêm cho lớp học này.'}
              </p>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 mb-3">
                Các môn học trong lớp ({selectedClassWorkspace.classSubjects.length})
              </h3>
              <div className="flex flex-wrap gap-2.5">
                {selectedClassWorkspace.classSubjects.map(sub => (
                  <span
                    key={sub.id}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: sub.color || '#2563eb' }}
                    />
                    <span>{sub.name}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* HOMEWORK SUBMISSION MODAL */}
        {activeHomework && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden animate-fadeIn">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Nộp bài tập: {activeHomework.title}</h3>
                  <p className="text-xs text-slate-500">
                    Lớp {selectedClass.name} • Hạn nộp:{' '}
                    {new Date(activeHomework.deadline || activeHomework.dueDate || activeHomework.createdAt).toLocaleString('vi-VN')}
                  </p>
                </div>
                <button
                  onClick={() => setActiveHomework(null)}
                  className="text-slate-400 hover:text-slate-700 text-sm font-bold px-2 py-1"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmitHomeworkInClass} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nội dung bài làm / Ghi chú gửi giáo viên
                  </label>
                  <textarea
                    rows={4}
                    value={submissionText}
                    onChange={e => setSubmissionText(e.target.value)}
                    placeholder="Nhập câu trả lời trực tiếp hoặc ghi chú kèm theo tệp bài làm..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Đính kèm tệp bài làm (PDF, DOCX, XLSX, PPTX, JPG, PNG - Tối đa 25MB)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"
                    onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  {isSubmittingHomework && uploadProgress > 0 && (
                    <div className="mt-2">
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">Đang tải tệp: {uploadProgress}%</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveHomework(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingHomework}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm"
                  >
                    {isSubmittingHomework ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Đang nộp bài...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Xác nhận nộp bài</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* EXAM LEADERBOARD MODAL */}
        <ExamLeaderboardModal
          isOpen={Boolean(leaderboardExam)}
          onClose={() => setLeaderboardExam(null)}
          exam={leaderboardExam}
          initialAttempts={
            leaderboardExam
              ? examAttempts.filter(a => a.examId === leaderboardExam.id)
              : []
          }
          students={students}
          classes={classes}
          currentStudent={currentStudent}
          enrolledClassIds={Array.from(effectiveApprovedClassIds)}
          showToast={showToast}
        />
      </div>
    );
  }

  // ============================================================================
  // RENDER: TOP-LEVEL STUDENT "MY CLASSES" OVERVIEW
  // ============================================================================
  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
            <School className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">Lớp học của tôi (My Classes)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn một lớp học đã tham gia để xem toàn bộ Bài tập, Bài thi, nộp bài và theo dõi kết quả học tập.
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            setErrorMsg(null);
            setIsJoinModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs shadow-md shadow-blue-600/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tham gia lớp bằng mã</span>
        </button>
      </div>

      {/* Pending / History Join Requests */}
      {joinRequests.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <span>Trạng thái yêu cầu tham gia lớp học ({joinRequests.length})</span>
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {joinRequests.map(req => (
              <div
                key={req.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800 text-sm">{req.className}</span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      Mã: {req.classCode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Đã gửi yêu cầu lúc: {new Date(req.requestedAt).toLocaleString('vi-VN')}
                  </p>
                </div>

                <div>
                  {req.status === 'pending' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      <Clock className="w-3.5 h-3.5" />
                      Chờ giáo viên phê duyệt
                    </span>
                  )}
                  {req.status === 'approved' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đã phê duyệt
                    </span>
                  )}
                  {req.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      <XCircle className="w-3.5 h-3.5" />
                      Đã từ chối
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Enrolled Classes Grid */}
      <div>
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-3">
          Lớp học chính thức ({myClasses.length})
        </h3>
        {myClasses.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center mx-auto mb-4">
              <GraduationCap className="w-8 h-8" />
            </div>
            <h4 className="text-base font-bold text-slate-700 mb-1">
              Bạn chưa tham gia lớp học nào
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto mb-5">
              Hãy nhấn nút <strong>"Tham gia lớp bằng mã"</strong> và nhập mã lớp do Giáo viên cung cấp. Sau khi Giáo viên phê duyệt, lớp học cùng toàn bộ bài tập và đề thi sẽ xuất hiện tại đây.
            </p>
            <button
              onClick={() => {
                setErrorMsg(null);
                setIsJoinModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs transition cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>Nhập mã lớp ngay</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {myClasses.map(cls => {
              const classSubjects = subjects.filter(sub => cls.subjectIds?.includes(sub.id));
              const classHomeworkCount = assignments.filter(
                a =>
                  (a.status === 'published' || a.status === 'closed') &&
                  (a.classIds?.includes(cls.id) || a.classId === cls.id)
              ).length;
              const classExamCount = examinations.filter(
                e =>
                  ['published', 'scheduled', 'active', 'completed'].includes(e.status) &&
                  (e.classIds?.includes(cls.id) || e.classId === cls.id)
              ).length;

              return (
                <div
                  key={cls.id}
                  onClick={() => {
                    setSelectedClassId(cls.id);
                    setWorkspaceTab('items');
                  }}
                  className="bg-white rounded-2xl border border-slate-200/90 hover:border-blue-400 transition-all p-5 shadow-sm hover:shadow-md flex flex-col justify-between cursor-pointer group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200/60">
                        Mã lớp: {cls.code}
                      </span>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                        {cls.grade}
                      </span>
                    </div>

                    <h4 className="text-lg font-bold text-slate-800 group-hover:text-blue-600 transition mb-1">
                      {cls.name}
                    </h4>
                    {cls.description && (
                      <p className="text-xs text-slate-500 mb-4 line-clamp-2">{cls.description}</p>
                    )}

                    <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 flex items-center gap-1.5">
                          <GraduationCap className="w-4 h-4 text-slate-400" />
                          Giáo viên:
                        </span>
                        <span className="font-semibold text-slate-800">
                          {resolveClassTeacherDisplayName(cls, teacherProfiles)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          Năm học:
                        </span>
                        <span className="font-medium text-slate-700">{cls.academicYear}</span>
                      </div>
                      {cls.room && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 flex items-center gap-1.5">
                            <MapPin className="w-4 h-4 text-slate-400" />
                            Phòng học:
                          </span>
                          <span className="font-medium text-slate-700">{cls.room}</span>
                        </div>
                      )}
                    </div>

                    {classSubjects.length > 0 && (
                      <div className="pt-3 mt-3 border-t border-slate-100">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1.5">
                          Môn học trong lớp
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {classSubjects.map(sub => (
                            <span
                              key={sub.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700"
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: sub.color }}
                              />
                              {sub.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3 text-slate-600 font-medium">
                      <span>{classHomeworkCount} Bài tập</span>
                      <span>•</span>
                      <span>{classExamCount} Bài thi</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          openFloatingClassChat(cls.id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold transition cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Trò chuyện</span>
                      </button>
                      <span className="text-blue-600 font-bold group-hover:translate-x-0.5 transition">
                        Vào lớp →
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Join Class by Code */}
      {isJoinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden animate-fadeIn">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">Tham gia lớp học</h3>
                  <p className="text-xs text-slate-500">Nhập mã lớp học do giáo viên cung cấp</p>
                </div>
              </div>
              <button
                onClick={() => setIsJoinModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleJoinClass} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700 font-medium">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Mã lớp học *
                </label>
                <input
                  type="text"
                  value={classCodeInput}
                  onChange={e => setClassCodeInput(e.target.value.toUpperCase())}
                  placeholder="VD: CLS-10A1 hoặc 8A9F2B"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 font-mono text-base font-bold uppercase tracking-widest text-center text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
                <p className="text-[11px] text-slate-400 mt-1.5 text-center">
                  Sau khi gửi yêu cầu, giáo viên chủ nhiệm lớp sẽ nhận được thông báo để xét duyệt bạn vào lớp.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsJoinModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingJoin}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition cursor-pointer"
                >
                  {isSubmittingJoin && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Gửi yêu cầu tham gia</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export { StudentClassesView };
export default StudentClassesView;
