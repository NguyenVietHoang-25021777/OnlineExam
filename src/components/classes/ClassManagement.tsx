import React, { useState, useMemo } from 'react';
import {
  School,
  Plus,
  Search,
  Users,
  BookOpen,
  Calendar,
  Archive,
  RotateCcw,
  Edit3,
  Trash2,
  Eye,
  GraduationCap,
  CheckCircle2,
  FolderOpen,
  Clock,
  Check,
  X,
  UserPlus,
  Copy,
  ArrowLeft,
  FileText,
  ClipboardList,
  Award,
  AlertCircle,
  TrendingUp,
  Mail,
  Hash,
  ChevronRight,
  Download,
  Send,
  MessageSquare,
  Trophy,
  Megaphone
} from 'lucide-react';
import {
  ClassRoom,
  Student,
  Subject,
  Assignment,
  Examination,
  HomeworkSubmission,
  ExamAttempt,
  ClassJoinRequest,
  UserProfile
} from '../../types';
import { ClassModal } from './ClassModal';
import { StudentModal } from '../students/StudentModal';
import { downloadFileWithAuth } from '../../services/dbService';
import { ClassChatPanel } from './ClassChatPanel';
import { ClassAnnouncementsBoard } from './ClassAnnouncementsBoard';
import { openFloatingClassChat } from './FloatingClassChatWidget';
import { ExamLeaderboardModal } from '../exams/ExamLeaderboardModal';
import { getCanonicalClassStudents } from '../../utils/dashboardMetrics';
import { resolveClassTeacherDisplayName } from '../../utils/teacherResolver';
import {
  computeStudentHomeworkCompletion,
  countClassHomeworkCompletionsForAssignment,
  buildStudentIdentityAliases,
  StudentHomeworkCompletionSummary
} from '../../utils/homeworkCompletionUtils';
import { getEffectiveExamDisplayStatus } from '../../utils/examDeadline';

interface ClassManagementProps {
  classes: ClassRoom[];
  students: Student[];
  subjects: Subject[];
  assignments: Assignment[];
  examinations?: Examination[];
  homeworkSubmissions?: HomeworkSubmission[];
  examAttempts?: ExamAttempt[];
  joinRequests?: ClassJoinRequest[];
  onApproveJoinRequest?: (requestId: string) => Promise<void>;
  onRejectJoinRequest?: (requestId: string) => Promise<void>;
  onAddClass: (data: Omit<ClassRoom, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateClass: (id: string, data: Partial<ClassRoom>) => void;
  onDeleteClass: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onAddStudentToClass: (classId: string, studentId: string) => void;
  onRemoveStudentFromClass: (classId: string, studentId: string) => void;
  onAddStudent?: (data: Omit<Student, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateStudent?: (id: string, data: Partial<Student>) => void;
  onDeleteStudent?: (id: string) => void;
  onGradeHomework?: (submissionId: string, grade: number, feedback: string) => Promise<void>;
  onGradeExamAttempt?: (attemptId: string, score: number, feedback: string) => Promise<void>;
  onNavigateToAssignments?: (classId?: string) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  teacherProfiles?: Record<string, UserProfile>;
  creatorTeacherName?: string | null;
}

interface ComputedStudentClassMetrics {
  student: Student;
  homeworkCompletion: StudentHomeworkCompletionSummary;
  assignedCount: number;
  completedCount: number;
  pendingCount: number;
  gradedCount: number;
  averageGrade: number | null; // null when no valid graded submissions exist
  latestStatusLabel: string;
  latestStatusColor: string;
  latestTimestamp: string | null;
  homeworkItems: {
    assignment: Assignment;
    submission?: HomeworkSubmission;
    isCompleted: boolean;
    isLate: boolean;
    isGraded: boolean;
    submissionStateLabel: string;
    completionBadgeLabel: string;
    normalizedScore: number | null;
  }[];
  examItems: {
    exam: Examination;
    attempt?: ExamAttempt;
    normalizedScore: number | null;
  }[];
}

const ClassManagement: React.FC<ClassManagementProps> = ({
  classes,
  students,
  subjects,
  assignments,
  examinations = [],
  homeworkSubmissions = [],
  examAttempts = [],
  joinRequests = [],
  onApproveJoinRequest,
  onRejectJoinRequest,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onToggleArchive,
  onAddStudentToClass,
  onRemoveStudentFromClass,
  onAddStudent,
  onUpdateStudent,
  onGradeHomework,
  onGradeExamAttempt,
  onNavigateToAssignments,
  showToast,
  teacherProfiles,
  creatorTeacherName
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('active');
  const [activeTab, setActiveTab] = useState<'classes' | 'requests'>('classes');
  const [processingReqId, setProcessingReqId] = useState<string | null>(null);

  // Selected class for full Class Details page
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'roster' | 'assignments' | 'chat' | 'requests' | 'overview'>('roster');
  const [rosterSearch, setRosterSearch] = useState('');
  const [selectedAddExistingStudentId, setSelectedAddExistingStudentId] = useState('');
  const [leaderboardExam, setLeaderboardExam] = useState<Examination | null>(null);
  const [announcementTriggerKey, setAnnouncementTriggerKey] = useState(0);
  const [preselectedAnnouncementStudentId, setPreselectedAnnouncementStudentId] = useState<string | null>(null);

  // Selected student inside Class Details for Student Performance & Submissions Drawer/Modal
  const [inspectingStudentId, setInspectingStudentId] = useState<string | null>(null);
  const [gradingItemId, setGradingItemId] = useState<string | null>(null);
  const [gradeValue, setGradeValue] = useState<string>('');
  const [feedbackValue, setFeedbackValue] = useState<string>('');
  const [isSavingGrade, setIsSavingGrade] = useState(false);

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [deletingClass, setDeletingClass] = useState<ClassRoom | null>(null);
  const [removingStudentFromClass, setRemovingStudentFromClass] = useState<{
    classId: string;
    className: string;
    student: Student;
  } | null>(null);
  const [isRemovingStudent, setIsRemovingStudent] = useState(false);

  // Student create/edit modal inside Class Details
  const [isStudentFormOpen, setIsStudentFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const pendingRequests = useMemo(
    () => joinRequests.filter(r => r.status === 'pending'),
    [joinRequests]
  );

  const selectedClass = useMemo(
    () => classes.find(c => c.id === selectedClassId) || null,
    [classes, selectedClassId]
  );

  // Filter classes for grid view
  const filteredClasses = useMemo(() => {
    const normalizeGradeValue = (raw?: string) =>
      (raw || '').trim().toLowerCase().replace(/^(khối|lớp)\s*/i, '');

    return classes.filter(cls => {
      const q = searchQuery.toLowerCase().trim();
      const resolvedTeacher = resolveClassTeacherDisplayName(cls, teacherProfiles);
      const matchesSearch =
        !q ||
        (cls.name || '').toLowerCase().includes(q) ||
        (cls.code || '').toLowerCase().includes(q) ||
        resolvedTeacher.toLowerCase().includes(q) ||
        (cls.room || '').toLowerCase().includes(q);

      const matchesGrade =
        gradeFilter === 'all' ||
        cls.grade === gradeFilter ||
        normalizeGradeValue(cls.grade) === normalizeGradeValue(gradeFilter);
      const matchesStatus = statusFilter === 'all' || cls.status === statusFilter;

      return matchesSearch && matchesGrade && matchesStatus;
    });
  }, [classes, searchQuery, gradeFilter, statusFilter, teacherProfiles]);

  const activeCount = classes.filter(c => c.status === 'active').length;
  const archivedCount = classes.filter(c => c.status === 'archived').length;

  // Compute all class-level data when a class is selected
  const selectedClassData = useMemo(() => {
    if (!selectedClass) return null;

    // 1. Approved students in this class (canonical, deduplicated, active students only)
    const enrolledStudents = getCanonicalClassStudents(
      selectedClass,
      students,
      joinRequests
    );

    // 2. Homework and Examinations assigned to this class
    const classAssignments = assignments.filter(
      a =>
        a.status !== 'archived' &&
        (a.classIds?.includes(selectedClass.id) || a.classId === selectedClass.id)
    );
    const classExams = examinations.filter(
      e =>
        e.classIds?.includes(selectedClass.id) || e.classId === selectedClass.id
    );

    const publishedAssignments = classAssignments.filter(a => a.status === 'published' || a.status === 'closed');
    const publishedExams = classExams.filter(e => e.status !== 'draft');

    // 3. Per-student accurate homework completion & grade calculation
    const studentMetrics: ComputedStudentClassMetrics[] = enrolledStudents.map(stu => {
      const gradedScores10Scale: number[] = [];

      // Compute dedicated, real-data-driven Homework Completion Status for this student
      const hwSummary = computeStudentHomeworkCompletion({
        student: stu,
        classId: selectedClass.id,
        assignments: publishedAssignments,
        homeworkSubmissions,
        joinRequests
      });

      const { idSet: stuIdSet } = buildStudentIdentityAliases(stu, joinRequests, selectedClass.id);
      const matchesStudentId = (targetId?: string) =>
        Boolean(targetId && stuIdSet.has(targetId.trim()));

      // Homework items for this student in this class
      const homeworkItems = hwSummary.items.map(item => {
        let normalizedScore: number | null = null;
        if (item.isGraded && typeof item.grade === 'number' && !Number.isNaN(item.grade)) {
          normalizedScore = Number(((item.grade / item.maxPoints) * 10).toFixed(2));
          gradedScores10Scale.push(normalizedScore);
        }
        return {
          assignment: item.assignment,
          submission: item.submission,
          isCompleted: item.isCompleted,
          isLate: item.isLate,
          isGraded: item.isGraded,
          submissionStateLabel: item.submissionStateLabel,
          completionBadgeLabel: item.completionBadgeLabel,
          normalizedScore
        };
      });

      let completedExamsCount = 0;
      let latestTimestamp: string | null = null;

      for (const item of homeworkItems) {
        if (item.submission) {
          const subTime = item.submission.gradedAt || item.submission.submittedAt;
          if (!latestTimestamp || new Date(subTime).getTime() > new Date(latestTimestamp).getTime()) {
            latestTimestamp = subTime;
          }
        }
      }

      // Exam items for this student in this class (respects exam official scoring policy)
      const examItems = publishedExams.map(exm => {
        const matchingAttempts = examAttempts.filter(
          att =>
            att.examId === exm.id &&
            (matchesStudentId(att.studentId) || matchesStudentId(att.studentUid))
        );
        const completed = matchingAttempts.filter(
          a => a.status === 'submitted' || a.status === 'graded' || a.status === 'timeout'
        );
        const policy = exm.attemptScoringPolicy === 'latest' ? 'latest' : 'highest';
        const att =
          completed.length > 0
            ? completed.reduce((chosen, curr) => {
                if (policy === 'latest') {
                  const chosenMs = new Date(chosen.submitTime || chosen.updatedAt || chosen.createdAt).getTime() || 0;
                  const currMs = new Date(curr.submitTime || curr.updatedAt || curr.createdAt).getTime() || 0;
                  return currMs >= chosenMs ? curr : chosen;
                }
                const chosenScore = typeof chosen.score === 'number' ? chosen.score : -1;
                const currScore = typeof curr.score === 'number' ? curr.score : -1;
                return currScore > chosenScore ? curr : chosen;
              })
            : matchingAttempts.sort(
                (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
              )[0];

        let normalizedScore: number | null = null;
        if (att && (att.status === 'submitted' || att.status === 'graded' || att.status === 'timeout')) {
          completedExamsCount++;
          const attTime = att.submitTime || att.updatedAt || att.createdAt;
          if (!latestTimestamp || new Date(attTime).getTime() > new Date(latestTimestamp).getTime()) {
            latestTimestamp = attTime;
          }

          if (typeof att.score === 'number' && !Number.isNaN(att.score)) {
            const maxPts = (att.maxScore && att.maxScore > 0) ? att.maxScore : (exm.totalPoints && exm.totalPoints > 0 ? exm.totalPoints : 10);
            normalizedScore = Number(((att.score / maxPts) * 10).toFixed(2));
            gradedScores10Scale.push(normalizedScore);
          }
        }
        return { exam: exm, attempt: att, normalizedScore };
      });

      const totalStudentAssigned = hwSummary.assignedHomeworkCount + publishedExams.length;
      const totalStudentCompleted = hwSummary.completedHomeworkCount + completedExamsCount;
      const pendingCount = Math.max(0, totalStudentAssigned - totalStudentCompleted);
      const gradedCount = gradedScores10Scale.length;
      const averageGrade =
        gradedCount > 0
          ? Number((gradedScores10Scale.reduce((acc, v) => acc + v, 0) / gradedCount).toFixed(1))
          : null;

      return {
        student: stu,
        homeworkCompletion: hwSummary,
        assignedCount: hwSummary.assignedHomeworkCount,
        completedCount: hwSummary.completedHomeworkCount,
        pendingCount: hwSummary.pendingHomeworkCount,
        gradedCount,
        averageGrade,
        latestStatusLabel: hwSummary.statusLabel,
        latestStatusColor:
          hwSummary.status === 'completed'
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
            : hwSummary.status === 'incomplete' || hwSummary.status === 'in_progress'
            ? 'bg-amber-50 text-amber-700 border border-amber-200'
            : hwSummary.status === 'not_started'
            ? 'bg-rose-50 text-rose-700 border border-rose-200'
            : 'bg-slate-100 text-slate-600 border border-slate-200',
        latestTimestamp,
        homeworkItems,
        examItems
      };
    });

    // Class-level performance statistics (only across students with at least 1 graded submission)
    const studentsWithGrades = studentMetrics.filter(m => m.averageGrade !== null);
    const classAverageGrade =
      studentsWithGrades.length > 0
        ? Number(
            (
              studentsWithGrades.reduce((sum, m) => sum + (m.averageGrade || 0), 0) /
              studentsWithGrades.length
            ).toFixed(1)
          )
        : null;

    const totalAssignedCount = publishedAssignments.length + publishedExams.length;
    const totalPossibleSubmissions = studentMetrics.reduce((sum, m) => sum + m.assignedCount, 0);
    const totalCompletedSubmissions = studentMetrics.reduce((sum, m) => sum + m.completedCount, 0);
    const completionRate =
      totalPossibleSubmissions > 0
        ? Math.round((totalCompletedSubmissions / totalPossibleSubmissions) * 100)
        : 0;

    const classJoinRequests = joinRequests.filter(r => r.classId === selectedClass.id);
    const classSubjects = subjects.filter(s => selectedClass.subjectIds?.includes(s.id));

    return {
      enrolledStudents,
      studentMetrics,
      classAssignments,
      classExams,
      totalAssignedCount,
      classAverageGrade,
      studentsWithGradesCount: studentsWithGrades.length,
      completionRate,
      classJoinRequests,
      classSubjects
    };
  }, [
    selectedClass,
    students,
    assignments,
    examinations,
    homeworkSubmissions,
    examAttempts,
    joinRequests,
    subjects
  ]);

  const inspectingStudentMetric = useMemo(() => {
    if (!selectedClassData || !inspectingStudentId) return null;
    return selectedClassData.studentMetrics.find(m => m.student.id === inspectingStudentId) || null;
  }, [selectedClassData, inspectingStudentId]);

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    if (showToast) {
      showToast(`Đã sao chép mã lớp: ${code}`, 'success');
    }
  };

  const handleSaveClassForm = async (data: Omit<ClassRoom, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => {
    if (editingClass) {
      await onUpdateClass(editingClass.id, data);
    } else {
      await onAddClass(data);
    }
    setIsFormOpen(false);
    setEditingClass(null);
  };

  const handleConfirmDelete = () => {
    if (deletingClass) {
      if (selectedClassId === deletingClass.id) {
        setSelectedClassId(null);
      }
      onDeleteClass(deletingClass.id);
      setDeletingClass(null);
    }
  };

  const handleSaveInlineGrade = async (type: 'homework' | 'examination', id: string) => {
    const numeric = Number(gradeValue);
    if (Number.isNaN(numeric) || numeric < 0) {
      showToast?.('Vui lòng nhập điểm số hợp lệ.', 'error');
      return;
    }
    setIsSavingGrade(true);
    try {
      if (type === 'homework' && onGradeHomework) {
        await onGradeHomework(id, numeric, feedbackValue);
      } else if (type === 'examination' && onGradeExamAttempt) {
        await onGradeExamAttempt(id, numeric, feedbackValue);
      }
      setGradingItemId(null);
      setGradeValue('');
      setFeedbackValue('');
    } finally {
      setIsSavingGrade(false);
    }
  };

  // ============================================================================
  // RENDER: CLASS DETAILS VIEW (Teacher Dashboard -> My Classes -> Select a Class)
  // ============================================================================
  if (selectedClass && selectedClassData) {
    const pendingClassReqs = selectedClassData.classJoinRequests.filter(r => r.status === 'pending');
    const availableStudentsToAdd = students.filter(
      s => !selectedClassData.enrolledStudents.some(es => es.id === s.id)
    );
    const filteredRoster = selectedClassData.studentMetrics.filter(m => {
      const q = rosterSearch.toLowerCase().trim();
      if (!q) return true;
      return (
        (m.student.fullName || '').toLowerCase().includes(q) ||
        (m.student.email || '').toLowerCase().includes(q) ||
        (m.student.studentCode || '').toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-6 animate-fadeIn">
        {/* Top Back Navigation & Class Header */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="flex items-start gap-4">
              <button
                onClick={() => {
                  setSelectedClassId(null);
                  setInspectingStudentId(null);
                  setAnnouncementTriggerKey(0);
                  setPreselectedAnnouncementStudentId(null);
                }}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition flex items-center gap-1.5 text-sm font-bold shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Danh sách lớp</span>
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-bold text-slate-900">{selectedClass.name}</h2>
                  <button
                    onClick={() => handleCopyCode(selectedClass.code)}
                    title="Nhấn để sao chép mã lớp"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition"
                  >
                    <span>Mã lớp: {selectedClass.code}</span>
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      selectedClass.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    {selectedClass.status === 'active' ? 'Đang hoạt động' : 'Đã lưu trữ'}
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-1">
                  {selectedClass.grade} • Năm học {selectedClass.academicYear} • GV:{' '}
                  <strong className="text-slate-700">
                    {resolveClassTeacherDisplayName(selectedClass, teacherProfiles)}
                  </strong>
                  {selectedClass.room ? ` • Phòng: ${selectedClass.room}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPreselectedAnnouncementStudentId(null);
                  setAnnouncementTriggerKey(k => k + 1);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition cursor-pointer"
              >
                <Megaphone className="w-4 h-4" />
                <span>Thông báo / Nhắc làm bài</span>
              </button>
              {onNavigateToAssignments && (
                <button
                  onClick={() => onNavigateToAssignments(selectedClass.id)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Giao Bài tập / Bài thi</span>
                </button>
              )}
              {onAddStudent && (
                <button
                  onClick={() => {
                    setEditingStudent(null);
                    setIsStudentFormOpen(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Thêm học sinh mới</span>
                </button>
              )}
              <button
                onClick={() => {
                  setEditingClass(selectedClass);
                  setIsFormOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition"
              >
                <Edit3 className="w-4 h-4" />
                <span>Sửa thông tin lớp</span>
              </button>
            </div>
          </div>

          {/* Class Performance Statistics Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Sĩ số lớp học</p>
                <p className="text-xl font-bold text-slate-900">
                  {selectedClassData.enrolledStudents.length} học sinh
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Bài tập & Bài thi đã giao</p>
                <p className="text-xl font-bold text-slate-900">
                  {selectedClassData.totalAssignedCount} mục
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Điểm TB lớp (đã chấm)</p>
                <p className="text-xl font-bold text-slate-900">
                  {selectedClassData.classAverageGrade !== null
                    ? `${selectedClassData.classAverageGrade}/10`
                    : 'Chưa có điểm'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {selectedClassData.studentsWithGradesCount}/{selectedClassData.enrolledStudents.length} HS đã có điểm
                </p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Tỷ lệ hoàn thành bài</p>
                <p className="text-xl font-bold text-slate-900">
                  {selectedClassData.completionRate}%
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Always-Visible Class Announcements & Homework/Exam Reminders Board */}
        <ClassAnnouncementsBoard
          mode="teacher"
          classRoom={selectedClass}
          authorName={
            creatorTeacherName || resolveClassTeacherDisplayName(selectedClass, teacherProfiles)
          }
          classStudents={selectedClassData.enrolledStudents}
          classJoinRequests={selectedClassData.classJoinRequests}
          classAssignments={selectedClassData.classAssignments}
          classExaminations={selectedClassData.classExams}
          showToast={showToast}
          composerTriggerKey={announcementTriggerKey}
          preselectedStudentId={preselectedAnnouncementStudentId}
        />

        {/* Sub-navigation Tabs inside Class Details */}
        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
          <button
            onClick={() => setDetailTab('roster')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
              detailTab === 'roster'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Danh sách học sinh ({selectedClassData.enrolledStudents.length})</span>
          </button>

          <button
            onClick={() => setDetailTab('assignments')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              detailTab === 'assignments'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>
              Bài tập & Bài thi ({selectedClassData.classAssignments.length + selectedClassData.classExams.length})
            </span>
          </button>

          <button
            onClick={() => openFloatingClassChat(selectedClass.id)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/70"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Mở Chat Nổi (Class Chat)</span>
          </button>

          <button
            onClick={() => setDetailTab('requests')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              detailTab === 'requests'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Yêu cầu tham gia</span>
            {pendingClassReqs.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500 text-white">
                {pendingClassReqs.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setDetailTab('overview')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              detailTab === 'overview'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Tổng quan & Môn học</span>
          </button>
        </div>

        {/* TAB 1: STUDENT ROSTER (Consolidated Student Management) */}
        {detailTab === 'roster' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={e => setRosterSearch(e.target.value)}
                  placeholder="Tìm học sinh theo họ tên, email, mã học sinh..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Add existing student to class */}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedAddExistingStudentId}
                  onChange={e => setSelectedAddExistingStudentId(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Chọn học sinh có sẵn để thêm vào lớp --</option>
                  {availableStudentsToAdd.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.email || s.studentCode})
                    </option>
                  ))}
                </select>
                <button
                  disabled={!selectedAddExistingStudentId}
                  onClick={() => {
                    if (selectedAddExistingStudentId) {
                      onAddStudentToClass(selectedClass.id, selectedAddExistingStudentId);
                      setSelectedAddExistingStudentId('');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold transition"
                >
                  + Thêm vào lớp
                </button>
              </div>
            </div>

            {filteredRoster.length === 0 ? (
              <div className="p-12 text-center">
                <GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h4 className="text-base font-bold text-slate-700 mb-1">
                  Chưa có học sinh nào trong danh sách
                </h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Học sinh có thể nhập mã lớp <strong className="font-mono text-slate-800">{selectedClass.code}</strong> để gửi yêu cầu tham gia, hoặc bạn có thể thêm học sinh trực tiếp bằng nút phía trên.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-4">Học sinh</th>
                      <th className="py-3.5 px-4">Email / Mã định danh</th>
                      <th className="py-3.5 px-4 text-center">BTVN Đã hoàn thành / Được giao</th>
                      <th className="py-3.5 px-4 text-center">Tỷ lệ hoàn thành BTVN</th>
                      <th className="py-3.5 px-4">Trạng thái hoàn thành BTVN</th>
                      <th className="py-3.5 px-4 text-center">Trạng thái chấm & Điểm TB</th>
                      <th className="py-3.5 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRoster.map(metric => {
                      const { student, homeworkCompletion: hw } = metric;
                      return (
                        <tr
                          key={student.id}
                          className="hover:bg-blue-50/30 transition cursor-pointer"
                          onClick={() => setInspectingStudentId(student.id)}
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                {(student.fullName || 'H').charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-bold text-slate-800 hover:text-blue-600 transition">
                                  {student.fullName}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {student.status === 'active' ? 'Đang theo học' : 'Tạm ngưng'}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="text-xs text-slate-700 font-medium flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{student.email || 'Chưa cập nhật email'}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                              <Hash className="w-3 h-3" />
                              <span>{student.studentCode || student.id.slice(0, 8)}</span>
                            </div>
                          </td>

                          {/* Completed / Assigned Homework Count */}
                          <td className="py-3.5 px-4 text-center">
                            {hw.assignedHomeworkCount === 0 ? (
                              <span className="text-xs font-medium text-slate-400 italic">
                                Chưa giao bài tập
                              </span>
                            ) : (
                              <div className="inline-flex flex-col items-center">
                                <span className="text-xs font-bold text-slate-800">
                                  <span className="text-emerald-700">{hw.completedHomeworkCount}</span>
                                  {' / '}
                                  <span>{hw.assignedHomeworkCount}</span>
                                  {' bài'}
                                </span>
                                {hw.pendingHomeworkCount > 0 && (
                                  <span className="text-[10px] text-amber-600 font-medium">
                                    Còn {hw.pendingHomeworkCount} bài chưa nộp
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Homework Completion Percentage */}
                          <td className="py-3.5 px-4 text-center">
                            {hw.assignedHomeworkCount === 0 || hw.completionPercentage === null ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-500">
                                Chưa giao bài tập
                              </span>
                            ) : (
                              <div className="inline-flex flex-col items-center min-w-[96px]">
                                <span
                                  className={`text-xs font-extrabold ${
                                    hw.completionPercentage === 100
                                      ? 'text-emerald-700'
                                      : hw.completionPercentage > 0
                                      ? 'text-amber-700'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  {hw.completionPercentage}%
                                </span>
                                <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1 border border-slate-200/60">
                                  <div
                                    className={`h-full transition-all duration-300 ${
                                      hw.completionPercentage === 100
                                        ? 'bg-emerald-500'
                                        : hw.completionPercentage > 0
                                        ? 'bg-amber-500'
                                        : 'bg-rose-400'
                                    }`}
                                    style={{ width: `${Math.max(0, Math.min(100, hw.completionPercentage))}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Homework Completion Status (Completed even when awaiting grading, plus Late indicator) */}
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {hw.status === 'no_homework_assigned' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                  <span>Chưa giao bài tập</span>
                                </span>
                              ) : hw.status === 'completed' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  <span>Hoàn thành ({hw.statusEnLabel})</span>
                                </span>
                              ) : hw.status === 'incomplete' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>Chưa hoàn thành ({hw.statusEnLabel})</span>
                                </span>
                              ) : hw.status === 'in_progress' ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                  <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                  <span>Đang làm ({hw.statusEnLabel})</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                  <span>Chưa làm ({hw.statusEnLabel})</span>
                                </span>
                              )}

                              {hw.hasLateSubmissions && hw.lateIndicatorLabel && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300"
                                  title="Học sinh đã hoàn thành nộp bài nhưng nộp sau thời hạn (Late submission)"
                                >
                                  <Clock className="w-3 h-3 text-amber-700 shrink-0" />
                                  <span>{hw.lateIndicatorLabel}</span>
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Separate Grading Status & Average Grade */}
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {metric.averageGrade !== null ? (
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                                    metric.averageGrade >= 8
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : metric.averageGrade >= 6.5
                                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                      : metric.averageGrade >= 5
                                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}
                                >
                                  Điểm TB: {metric.averageGrade.toFixed(1)} / 10
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-500">
                                  Chưa có điểm TB
                                </span>
                              )}
                              <span
                                className={`text-[11px] font-semibold ${
                                  hw.awaitingGradingCount > 0
                                    ? 'text-blue-600'
                                    : hw.gradedHomeworkCount > 0
                                    ? 'text-emerald-600'
                                    : 'text-slate-400'
                                }`}
                              >
                                {hw.gradingSummaryLabel}
                              </span>
                            </div>
                          </td>

                          <td
                            className="py-3.5 px-4 text-right"
                            onClick={e => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setPreselectedAnnouncementStudentId(student.id);
                                  setAnnouncementTriggerKey(k => k + 1);
                                }}
                                className="p-1.5 rounded-lg text-amber-600 hover:text-amber-700 hover:bg-amber-50 transition cursor-pointer"
                                title={`Gửi thông báo nhắc riêng cho ${student.fullName}`}
                              >
                                <Megaphone className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setInspectingStudentId(student.id)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-blue-600 hover:bg-blue-50 transition inline-flex items-center gap-1"
                                title="Xem chi tiết bài làm & điểm của học sinh"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Chi tiết</span>
                              </button>
                              {onUpdateStudent && (
                                <button
                                  onClick={() => {
                                    setEditingStudent(student);
                                    setIsStudentFormOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition"
                                  title="Chỉnh sửa thông tin học sinh"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setRemovingStudentFromClass({
                                    classId: selectedClass.id,
                                    className: selectedClass.name,
                                    student
                                  })
                                }
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                title="Xóa học sinh khỏi lớp này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ASSIGNED HOMEWORK & EXAMINATIONS IN THIS CLASS */}
        {detailTab === 'assignments' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  Bài tập & Bài thi của lớp {selectedClass.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Tất cả học sinh được phê duyệt trong lớp đều nhận được các mục đã phát hành dưới đây.
                </p>
              </div>
              {onNavigateToAssignments && (
                <button
                  onClick={() => onNavigateToAssignments(selectedClass.id)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Quản lý / Giao bài mới</span>
                </button>
              )}
            </div>

            {selectedClassData.classAssignments.length === 0 && selectedClassData.classExams.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h4 className="text-base font-bold text-slate-700 mb-1">
                  Chưa có Bài tập hoặc Bài thi nào được giao cho lớp {selectedClass.name}
                </h4>
                <p className="text-xs text-slate-500 mb-4">
                  Hãy chuyển sang mục Bài tập & Bài thi để tạo và phân phối cho lớp học này.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedClassData.classAssignments.map(asg => {
                  const hwCounts = countClassHomeworkCompletionsForAssignment({
                    assignment: asg,
                    classId: selectedClass.id,
                    enrolledStudents: selectedClassData.enrolledStudents,
                    homeworkSubmissions,
                    joinRequests
                  });
                  return (
                    <div
                      key={asg.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            <FileText className="w-3 h-3" />
                            <span>Bài tập (Homework)</span>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              asg.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {asg.status === 'published' ? 'Đang mở' : asg.status === 'draft' ? 'Bản nháp' : 'Đã đóng'}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-800">{asg.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                          {asg.description || 'Không có mô tả chi tiết.'}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span>Hạn nộp: {new Date(asg.deadline || asg.dueDate || asg.createdAt).toLocaleDateString('vi-VN')}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-emerald-700">
                            Hoàn thành: {hwCounts.completedStudentCount}/{hwCounts.assignedStudentCount} HS
                          </span>
                          {hwCounts.awaitingGradingCount > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-semibold text-[11px]">
                              {hwCounts.awaitingGradingCount} chờ chấm
                            </span>
                          )}
                          {hwCounts.lateCount > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[11px]">
                              {hwCounts.lateCount} nộp muộn
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {selectedClassData.classExams.map(exm => {
                  const uniqueSubmittedStudentIds = new Set<string>();
                  examAttempts.forEach(a => {
                    if (
                      a.examId !== exm.id ||
                      (a.status !== 'submitted' && a.status !== 'graded' && a.status !== 'timeout')
                    ) {
                      return;
                    }
                    const matchedStu = selectedClassData.enrolledStudents.find(
                      stu =>
                        stu.id === a.studentId ||
                        (stu.userId && (stu.userId === a.studentId || stu.userId === a.studentUid))
                    );
                    if (matchedStu) {
                      uniqueSubmittedStudentIds.add(matchedStu.id);
                    }
                  });
                  const attCount = uniqueSubmittedStudentIds.size;
                  const examStatusInfo = getEffectiveExamDisplayStatus(exm);
                  return (
                    <div
                      key={exm.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            <ClipboardList className="w-3 h-3" />
                            <span>Bài thi (Examination • {exm.durationMinutes} phút)</span>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${examStatusInfo.badgeClassName}`}
                          >
                            {examStatusInfo.label}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-800">{exm.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                          {exm.description || `${exm.totalQuestions} câu hỏi • Thang điểm ${exm.totalPoints}`}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span className={examStatusInfo.isExpired ? 'text-rose-600 font-semibold' : ''}>
                          Hạn đóng:{' '}
                          {exm.deadline ? new Date(exm.deadline).toLocaleString('vi-VN') : 'Không giới hạn'}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-blue-600">
                            Đã hoàn thành: {attCount}/{selectedClassData.enrolledStudents.length} HS
                          </span>
                          <button
                            type="button"
                            onClick={() => setLeaderboardExam(exm)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />
                            <span>Kết quả &amp; Thống kê</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB: CLASS CHAT */}
        {detailTab === 'chat' && (
          <ClassChatPanel
            classRoom={selectedClass}
            students={selectedClassData.enrolledStudents}
            joinRequests={selectedClassData.classJoinRequests}
            showToast={showToast}
          />
        )}

        {/* TAB 3: JOIN REQUESTS FOR THIS CLASS */}
        {detailTab === 'requests' && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  Yêu cầu tham gia lớp {selectedClass.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Khi được phê duyệt, học sinh sẽ tự động xuất hiện trong Danh sách lớp và nhận toàn bộ Bài tập & Bài thi của lớp.
                </p>
              </div>
            </div>

            {selectedClassData.classJoinRequests.length === 0 ? (
              <div className="p-10 text-center">
                <UserPlus className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">Chưa có yêu cầu tham gia nào cho lớp này</p>
                <p className="text-xs text-slate-500 mt-1">
                  Chia sẻ mã lớp <strong className="font-mono text-slate-800">{selectedClass.code}</strong> cho học sinh để các em gửi yêu cầu.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedClassData.classJoinRequests.map(req => (
                  <div
                    key={req.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 font-bold text-sm flex items-center justify-center">
                        {(req.studentName || 'H').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800 text-sm">{req.studentName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              req.status === 'pending'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : req.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {req.status === 'pending'
                              ? 'Chờ duyệt'
                              : req.status === 'approved'
                              ? 'Đã duyệt'
                              : 'Đã từ chối'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {req.studentEmail} • Gửi lúc {new Date(req.requestedAt).toLocaleString('vi-VN')}
                        </p>
                      </div>
                    </div>

                    {req.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          disabled={processingReqId === req.id}
                          onClick={async () => {
                            if (!onApproveJoinRequest) return;
                            setProcessingReqId(req.id);
                            try {
                              await onApproveJoinRequest(req.id);
                            } finally {
                              setProcessingReqId(null);
                            }
                          }}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition"
                        >
                          <Check className="w-4 h-4" />
                          <span>Phê duyệt</span>
                        </button>
                        <button
                          disabled={processingReqId === req.id}
                          onClick={async () => {
                            if (!onRejectJoinRequest) return;
                            setProcessingReqId(req.id);
                            try {
                              await onRejectJoinRequest(req.id);
                            } finally {
                              setProcessingReqId(null);
                            }
                          }}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition"
                        >
                          <X className="w-4 h-4" />
                          <span>Từ chối</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CLASS OVERVIEW & SUBJECTS */}
        {detailTab === 'overview' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-400">Giáo viên tạo lớp / Phụ trách</p>
                <p className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{resolveClassTeacherDisplayName(selectedClass, teacherProfiles)}</span>
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-400">Mã lớp & Khối học</p>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {selectedClass.code} • {selectedClass.grade}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-bold uppercase text-slate-400">Niên khóa & Phòng học</p>
                <p className="text-sm font-bold text-slate-900 mt-1">
                  {selectedClass.academicYear} {selectedClass.room ? `• ${selectedClass.room}` : ''}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-800 mb-2">Mô tả & Ghi chú lớp học</h3>
              <p className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-100">
                {selectedClass.description || 'Chưa có mô tả chi tiết cho lớp học này.'}
              </p>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-800 mb-3">
                Môn học được giảng dạy ({selectedClassData.classSubjects.length})
              </h3>
              {selectedClassData.classSubjects.length === 0 ? (
                <p className="text-xs text-slate-500">Chưa gắn môn học cụ thể cho lớp này.</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {selectedClassData.classSubjects.map(sub => (
                    <div
                      key={sub.id}
                      className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50"
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: sub.color || '#2563eb' }}
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800">{sub.name}</p>
                        <p className="text-[11px] text-slate-500">{sub.code}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* STUDENT DETAIL MODAL (Performance & Submissions inside this Class) */}
        {inspectingStudentMetric && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-fadeIn">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white font-bold text-lg flex items-center justify-center">
                    {(inspectingStudentMetric.student.fullName || 'H').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {inspectingStudentMetric.student.fullName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {inspectingStudentMetric.student.email || inspectingStudentMetric.student.studentCode} • Lớp{' '}
                      {selectedClass.name}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setInspectingStudentId(null);
                    setGradingItemId(null);
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                {/* Summary metrics for this student in this class */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-[11px] text-slate-500 font-medium">Trạng thái BTVN</p>
                    <p className="text-sm font-bold text-slate-900 mt-1">
                      {inspectingStudentMetric.homeworkCompletion.statusLabel}
                    </p>
                    {inspectingStudentMetric.homeworkCompletion.lateIndicatorLabel && (
                      <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                        {inspectingStudentMetric.homeworkCompletion.lateIndicatorLabel}
                      </p>
                    )}
                  </div>
                  <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                    <p className="text-[11px] text-emerald-700 font-medium">BTVN Đã hoàn thành / Được giao</p>
                    <p className="text-lg font-bold text-emerald-800 mt-0.5">
                      {inspectingStudentMetric.homeworkCompletion.assignedHomeworkCount === 0
                        ? 'Chưa giao bài tập'
                        : `${inspectingStudentMetric.homeworkCompletion.completedHomeworkCount} / ${inspectingStudentMetric.homeworkCompletion.assignedHomeworkCount} (${inspectingStudentMetric.homeworkCompletion.completionPercentage}%)`}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200">
                    <p className="text-[11px] text-blue-700 font-medium">Trạng thái chấm BTVN</p>
                    <p className="text-xs font-bold text-blue-900 mt-1">
                      {inspectingStudentMetric.homeworkCompletion.gradingSummaryLabel}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-[11px] text-slate-500 font-medium">Điểm TB (chỉ tính bài đã chấm)</p>
                    <p className="text-lg font-bold text-slate-900 mt-0.5">
                      {inspectingStudentMetric.averageGrade !== null
                        ? `${inspectingStudentMetric.averageGrade.toFixed(1)} / 10`
                        : 'Chưa có điểm'}
                    </p>
                  </div>
                </div>

                {/* Homework submissions list */}
                <div>
                  <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    <span>Bài tập về nhà được giao ({inspectingStudentMetric.homeworkItems.length})</span>
                  </h4>
                  {inspectingStudentMetric.homeworkItems.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-xl">
                      Chưa giao bài tập (No homework assigned).
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {inspectingStudentMetric.homeworkItems.map(
                        ({ assignment, submission, isCompleted, isLate, submissionStateLabel }) => (
                          <div
                            key={assignment.id}
                            className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-slate-800">{assignment.title}</p>
                                <p className="text-xs text-slate-500">
                                  Hạn nộp: {new Date(assignment.deadline || assignment.dueDate || assignment.createdAt).toLocaleString('vi-VN')} • Thang điểm:{' '}
                                  {assignment.totalPoints || 10}
                                  {submission?.submittedAt
                                    ? ` • Nộp lúc: ${new Date(submission.submittedAt).toLocaleString('vi-VN')}`
                                    : ''}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                {/* Completion Status Badge (Separate from Grading) */}
                                {isCompleted ? (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    ✓ Hoàn thành
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                    Chưa hoàn thành
                                  </span>
                                )}

                                {isLate && (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                    Nộp muộn (Late)
                                  </span>
                                )}

                                {/* Grading Status Badge */}
                                {!submission ? (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600">
                                    Chưa nộp
                                  </span>
                                ) : submission.status === 'graded' && typeof submission.grade === 'number' ? (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Đã chấm: {submission.grade}/{assignment.totalPoints || 10}
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                    {submissionStateLabel}
                                  </span>
                                )}

                                {submission && onGradeHomework && (
                                  <button
                                    onClick={() => {
                                      setGradingItemId(submission.id);
                                      setGradeValue(
                                        typeof submission.grade === 'number' ? String(submission.grade) : ''
                                      );
                                      setFeedbackValue(submission.feedback || '');
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition"
                                  >
                                    {submission.status === 'graded' ? 'Sửa điểm' : 'Chấm điểm'}
                                  </button>
                                )}
                              </div>
                            </div>

                          {submission && (
                            <div className="text-xs bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-2">
                              <p className="text-slate-700">
                                <strong>Nội dung bài làm:</strong> {submission.content || 'Đính kèm tệp'}
                              </p>
                              {submission.attachments && submission.attachments.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {submission.attachments.map((att, idx) => (
                                    <button
                                      key={idx}
                                      onClick={() => downloadFileWithAuth(att)}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-blue-600 hover:bg-blue-50 font-semibold"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>{att.name}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                              {submission.feedback && (
                                <p className="text-emerald-700">
                                  <strong>Nhận xét của GV:</strong> {submission.feedback}
                                </p>
                              )}
                            </div>
                          )}

                          {submission && gradingItemId === submission.id && (
                            <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Điểm số (Thang {assignment.totalPoints || 10})
                                  </label>
                                  <input
                                    type="number"
                                    step="0.25"
                                    min="0"
                                    max={assignment.totalPoints || 100}
                                    value={gradeValue}
                                    onChange={e => setGradeValue(e.target.value)}
                                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Nhận xét của giáo viên
                                  </label>
                                  <input
                                    type="text"
                                    value={feedbackValue}
                                    onChange={e => setFeedbackValue(e.target.value)}
                                    placeholder="Nhập nhận xét chi tiết cho học sinh..."
                                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                                  />
                                </div>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setGradingItemId(null)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60"
                                >
                                  Hủy
                                </button>
                                <button
                                  disabled={isSavingGrade}
                                  onClick={() => handleSaveInlineGrade('homework', submission.id)}
                                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  {isSavingGrade ? 'Đang lưu...' : 'Lưu điểm & Nhận xét'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Examinations list */}
                <div>
                  <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-blue-600" />
                    <span>Bài thi trực tuyến trong lớp ({inspectingStudentMetric.examItems.length})</span>
                  </h4>
                  {inspectingStudentMetric.examItems.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-xl">
                      Chưa có bài thi nào được giao cho lớp này.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {inspectingStudentMetric.examItems.map(({ exam, attempt }) => (
                        <div
                          key={exam.id}
                          className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-slate-800">{exam.title}</p>
                              <p className="text-xs text-slate-500">
                                Thời lượng: {exam.durationMinutes} phút • {exam.totalQuestions} câu hỏi • Thang điểm:{' '}
                                {exam.totalPoints || 10}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {!attempt ? (
                                <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600">
                                  Chưa làm bài
                                </span>
                              ) : attempt.status === 'in_progress' ? (
                                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  Đang làm bài
                                </span>
                              ) : typeof attempt.score === 'number' ? (
                                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Điểm: {attempt.score}/{attempt.maxScore || exam.totalPoints || 10}
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                  Đã nộp
                                </span>
                              )}

                              {attempt && onGradeExamAttempt && (
                                <button
                                  onClick={() => {
                                    setGradingItemId(attempt.id);
                                    setGradeValue(
                                      typeof attempt.score === 'number' ? String(attempt.score) : ''
                                    );
                                    setFeedbackValue(attempt.feedback || '');
                                  }}
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition"
                                >
                                  Cập nhật điểm/nhận xét
                                </button>
                              )}
                            </div>
                          </div>

                          {attempt && attempt.feedback && (
                            <p className="text-xs text-emerald-700 bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-100">
                              <strong>Nhận xét của GV:</strong> {attempt.feedback}
                            </p>
                          )}

                          {attempt && gradingItemId === attempt.id && (
                            <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Điểm bài thi (Thang {attempt.maxScore || exam.totalPoints || 10})
                                  </label>
                                  <input
                                    type="number"
                                    step="0.25"
                                    min="0"
                                    max={attempt.maxScore || exam.totalPoints || 100}
                                    value={gradeValue}
                                    onChange={e => setGradeValue(e.target.value)}
                                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                                  />
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Nhận xét của giáo viên
                                  </label>
                                  <input
                                    type="text"
                                    value={feedbackValue}
                                    onChange={e => setFeedbackValue(e.target.value)}
                                    placeholder="Nhập nhận xét bài thi..."
                                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
                                  />
                                </div>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setGradingItemId(null)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60"
                                >
                                  Hủy
                                </button>
                                <button
                                  disabled={isSavingGrade}
                                  onClick={() => handleSaveInlineGrade('examination', attempt.id)}
                                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  {isSavingGrade ? 'Đang lưu...' : 'Lưu điểm & Nhận xét'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Class Form Modal */}
        <ClassModal
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false);
            setEditingClass(null);
          }}
          onSave={handleSaveClassForm}
          classRoom={editingClass}
          subjects={subjects}
          creatorTeacherName={creatorTeacherName}
          teacherProfiles={teacherProfiles}
        />

        {/* Student Add/Edit Modal inside Class Details */}
        {isStudentFormOpen && (
          <StudentModal
            isOpen={isStudentFormOpen}
            onClose={() => {
              setIsStudentFormOpen(false);
              setEditingStudent(null);
            }}
            onSave={async (data: any) => {
              const ensuredClassIds = Array.from(new Set([...(data.classIds || []), selectedClass.id]));
              if (editingStudent && onUpdateStudent) {
                await onUpdateStudent(editingStudent.id, { ...data, classIds: ensuredClassIds });
              } else if (onAddStudent) {
                await onAddStudent({ ...data, classIds: ensuredClassIds });
              }
              setIsStudentFormOpen(false);
              setEditingStudent(null);
            }}
            student={editingStudent}
            classes={classes}
          />
        )}

        {/* Remove Student from Class Confirmation Modal */}
        {removingStudentFromClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Xác nhận xóa học sinh khỏi lớp</h3>
                  <p className="text-xs text-slate-500">Học sinh sẽ được gỡ khỏi danh sách lớp học này.</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa học sinh <strong>"{removingStudentFromClass.student.fullName}"</strong> khỏi lớp{' '}
                <strong>"{removingStudentFromClass.className}"</strong>?
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isRemovingStudent}
                  onClick={() => setRemovingStudentFromClass(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isRemovingStudent}
                  onClick={async () => {
                    setIsRemovingStudent(true);
                    try {
                      await onRemoveStudentFromClass(
                        removingStudentFromClass.classId,
                        removingStudentFromClass.student.id
                      );
                      setRemovingStudentFromClass(null);
                    } finally {
                      setIsRemovingStudent(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  {isRemovingStudent ? 'Đang xóa...' : 'Xóa khỏi lớp'}
                </button>
              </div>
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
          showToast={showToast}
        />
      </div>
    );
  }

  // ============================================================================
  // RENDER: TOP-LEVEL MY CLASSES GRID & GLOBAL JOIN REQUESTS
  // ============================================================================
  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
            <School className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">Lớp học của tôi & Quản lý Học sinh</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn một lớp học để xem danh sách học sinh, duyệt yêu cầu tham gia, theo dõi điểm trung bình và bài nộp.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setActiveTab(activeTab === 'requests' ? 'classes' : 'requests')}
            className={`relative flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs border transition ${
              activeTab === 'requests'
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <UserPlus className="w-4 h-4 text-amber-600" />
            <span>Yêu cầu tham gia lớp</span>
            {pendingRequests.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500 text-white">
                {pendingRequests.length}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setEditingClass(null);
              setIsFormOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs shadow-md shadow-blue-600/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo lớp học mới</span>
          </button>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Tổng số lớp</p>
            <h3 className="text-xl font-bold text-slate-800">{classes.length} lớp</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Đang hoạt động</p>
            <h3 className="text-xl font-bold text-slate-800">{activeCount} lớp</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Đã lưu trữ</p>
            <h3 className="text-xl font-bold text-slate-800">{archivedCount} lớp</h3>
          </div>
        </div>
      </div>

      {/* Pending Join Requests Banner / View */}
      {(activeTab === 'requests' || pendingRequests.length > 0) && (
        <div className="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-amber-50/70 border-b border-amber-200/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-amber-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Yêu cầu tham gia lớp học ({pendingRequests.length} chờ duyệt)
                </h3>
                <p className="text-xs text-slate-500">
                  Học sinh nhập mã lớp và đang chờ giáo viên phê duyệt để vào lớp học chính thức.
                </p>
              </div>
            </div>
            {activeTab === 'requests' && (
              <button
                onClick={() => setActiveTab('classes')}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Quay lại danh sách lớp
              </button>
            )}
          </div>

          {joinRequests.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              Chưa có yêu cầu tham gia lớp học nào từ học sinh.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {(activeTab === 'requests' ? joinRequests : pendingRequests).map(req => (
                <div
                  key={req.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition"
                >
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 font-bold text-sm flex items-center justify-center shrink-0">
                      {(req.studentName || 'H').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-800 text-sm">{req.studentName}</span>
                        <span className="text-xs text-slate-400">({req.studentEmail})</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            req.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : req.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {req.status === 'pending'
                            ? 'Chờ duyệt'
                            : req.status === 'approved'
                            ? 'Đã duyệt'
                            : 'Đã từ chối'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Xin vào lớp: <strong className="text-slate-800">{req.className}</strong>{' '}
                        <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                          {req.classCode}
                        </span>{' '}
                        • Gửi lúc: {new Date(req.requestedAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        disabled={processingReqId === req.id}
                        onClick={async () => {
                          if (!onApproveJoinRequest) return;
                          setProcessingReqId(req.id);
                          try {
                            await onApproveJoinRequest(req.id);
                          } finally {
                            setProcessingReqId(null);
                          }
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Phê duyệt</span>
                      </button>
                      <button
                        disabled={processingReqId === req.id}
                        onClick={async () => {
                          if (!onRejectJoinRequest) return;
                          setProcessingReqId(req.id);
                          try {
                            await onRejectJoinRequest(req.id);
                          } finally {
                            setProcessingReqId(null);
                          }
                        }}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 text-xs font-bold transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Từ chối</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên lớp, mã lớp, giáo viên chủ nhiệm, phòng học..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={gradeFilter}
            onChange={e => setGradeFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Tất cả khối lớp</option>
            <option value="Khối 10">Khối 10</option>
            <option value="Khối 11">Khối 11</option>
            <option value="Khối 12">Khối 12</option>
            <option value="Khối Đại học">Khối Đại học</option>
            <option value="Khác">Khác</option>
          </select>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            {(
              [
                { id: 'active', label: 'Đang mở' },
                { id: 'archived', label: 'Lưu trữ' },
                { id: 'all', label: 'Tất cả' }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Classes Grid */}
      {filteredClasses.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-4">
            <School className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-700 mb-1">Không tìm thấy lớp học nào</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto mb-5">
            Thử thay đổi bộ lọc tìm kiếm hoặc khởi tạo lớp học mới để bắt đầu quản lý học sinh và giao bài tập.
          </p>
          <button
            onClick={() => {
              setEditingClass(null);
              setIsFormOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo lớp học đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredClasses.map(cls => {
            const classStudents = getCanonicalClassStudents(
              cls,
              students,
              joinRequests
            );
            const studentCount = classStudents.length;
            const classSubjects = subjects.filter(sub => cls.subjectIds?.includes(sub.id));
            const classPendingReqs = pendingRequests.filter(r => r.classId === cls.id).length;
            const classItemCount =
              assignments.filter(a => a.status !== 'archived' && (a.classIds?.includes(cls.id) || a.classId === cls.id)).length +
              examinations.filter(e => e.classIds?.includes(cls.id) || e.classId === cls.id).length;

            return (
              <div
                key={cls.id}
                onClick={() => {
                  setSelectedClassId(cls.id);
                  setDetailTab('roster');
                  setAnnouncementTriggerKey(0);
                  setPreselectedAnnouncementStudentId(null);
                }}
                className={`bg-white rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md cursor-pointer ${
                  cls.status === 'archived'
                    ? 'border-slate-200/70 opacity-80 bg-slate-50/40'
                    : 'border-slate-200/90 hover:border-blue-300'
                }`}
              >
                <div>
                  {/* Card Header */}
                  <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleCopyCode(cls.code);
                          }}
                          title="Sao chép mã lớp"
                          className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/60 hover:bg-blue-100 transition"
                        >
                          <span>Mã: {cls.code}</span>
                          <Copy className="w-3 h-3" />
                        </button>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          {cls.grade}
                        </span>
                        {classPendingReqs > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-white">
                            +{classPendingReqs} chờ duyệt
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-800 group-hover:text-blue-600">
                        {cls.name}
                      </h3>
                    </div>

                    <div
                      className="flex items-center gap-1"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        onClick={() => {
                          setEditingClass(cls);
                          setIsFormOpen(true);
                        }}
                        title="Chỉnh sửa lớp"
                        className="p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-xl transition cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onToggleArchive(cls.id)}
                        title={cls.status === 'active' ? 'Lưu trữ lớp' : 'Khôi phục lớp'}
                        className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition cursor-pointer"
                      >
                        {cls.status === 'active' ? (
                          <Archive className="w-4 h-4" />
                        ) : (
                          <RotateCcw className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => setDeletingClass(cls)}
                        title="Xóa lớp học"
                        className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Body Details */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <GraduationCap className="w-4 h-4 text-slate-400" />
                        GV Phụ trách:
                      </span>
                      <span className="font-semibold text-slate-800">
                        {resolveClassTeacherDisplayName(cls, teacherProfiles)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        Năm học / Phòng:
                      </span>
                      <span className="font-medium text-slate-700">
                        {cls.academicYear} {cls.room ? `• ${cls.room}` : ''}
                      </span>
                    </div>

                    {/* Subject chips */}
                    <div className="pt-2">
                      <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        Môn học ({classSubjects.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {classSubjects.length === 0 ? (
                          <span className="text-xs text-slate-400 italic">Chưa gán môn học</span>
                        ) : (
                          classSubjects.map(sub => (
                            <span
                              key={sub.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700"
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: sub.color }}
                              />
                              {sub.name}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-bold text-slate-800">{studentCount} học sinh</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      <span className="text-xs font-semibold text-slate-600">
                        {classItemCount} bài giao
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedClassId(cls.id);
                        setDetailTab('roster');
                        setPreselectedAnnouncementStudentId(null);
                        setAnnouncementTriggerKey(k => k + 1);
                      }}
                      title="Đăng thông báo nhắc làm bài cho lớp này"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-xs font-bold transition cursor-pointer"
                    >
                      <Megaphone className="w-3.5 h-3.5" />
                      <span>Thông báo</span>
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        openFloatingClassChat(cls.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Chat</span>
                    </button>
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-blue-600 ml-0.5">
                      <span>Quản lý</span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <ClassModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingClass(null);
        }}
        onSave={handleSaveClassForm}
        classRoom={editingClass}
        subjects={subjects}
        creatorTeacherName={creatorTeacherName}
        teacherProfiles={teacherProfiles}
      />

      {deletingClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-fadeIn">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Xác nhận xóa lớp học</h3>
                <p className="text-xs text-slate-500">Thao tác này sẽ xóa lớp học khỏi danh sách quản lý.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Bạn có chắc chắn muốn xóa lớp <strong>"{deletingClass.name}"</strong>? Học sinh trong lớp sẽ không bị xóa khỏi hệ thống nhưng sẽ được gỡ khỏi lớp này.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingClass(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Xóa lớp học
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { ClassManagement };
export default ClassManagement;
