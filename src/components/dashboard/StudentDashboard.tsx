import React, { useMemo } from 'react';
import {
  BookOpen,
  Award,
  Clock,
  AlertCircle,
  FileText,
  Play,
  ArrowRight,
  Sparkles,
  School,
  PlusCircle,
  Hourglass,
  MessageSquare,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  Student,
  ClassRoom,
  Examination,
  Assignment,
  ExamAttempt,
  ExamLaunchMode,
  HomeworkSubmission,
  ClassJoinRequest,
} from '../../types';
import { computeStudentDashboardMetrics } from '../../utils/dashboardMetrics';
import { openFloatingClassChat } from '../classes/FloatingClassChatWidget';

interface StudentDashboardProps {
  students: Student[];
  classes: ClassRoom[];
  examinations?: Examination[];
  assignments?: Assignment[];
  examAttempts?: ExamAttempt[];
  homeworkSubmissions?: HomeworkSubmission[];
  joinRequests?: ClassJoinRequest[];
  loadingData?: boolean;
  dataError?: string | null;
  onRefreshData?: () => void;
  onNavigateTab: (tab: any) => void;
  onStartExam?: (exam: Examination, options?: { mode?: ExamLaunchMode; attemptId?: string }) => void;
  onViewHomework?: () => void;
  onOpenJoinClass?: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  students,
  classes,
  examinations = [],
  assignments = [],
  examAttempts = [],
  homeworkSubmissions = [],
  joinRequests = [],
  loadingData = false,
  dataError = null,
  onRefreshData,
  onNavigateTab,
  onStartExam,
  onViewHomework,
  onOpenJoinClass,
}) => {
  const { profile, currentUser } = useAuth();
  const effectiveUid = profile?.uid || currentUser?.uid || '';
  const effectiveEmail = profile?.email || currentUser?.email || '';

  // Find linked student profile without falling back to students[0]
  const currentStudent: Student = useMemo(() => {
    const matched = students.find(
      s =>
        s.id === effectiveUid ||
        s.userId === effectiveUid ||
        (effectiveEmail &&
          s.email &&
          s.email.trim().toLowerCase() === effectiveEmail.trim().toLowerCase())
    );
    if (matched) return matched;
    return {
      id: effectiveUid || 'stu_guest',
      userId: effectiveUid || undefined,
      fullName: profile?.displayName || currentUser?.displayName || 'Học sinh',
      studentCode: effectiveUid
        ? `HS-${effectiveUid.substring(0, 6).toUpperCase()}`
        : 'HS-000000',
      email: effectiveEmail,
      phone: '',
      dateOfBirth: '',
      gender: 'other',
      classIds: [],
      status: 'active',
      notes: '',
      averageScore: 0,
      examHistory: [],
      createdAt: '',
      updatedAt: '',
      teacherId: '',
    };
  }, [students, effectiveUid, effectiveEmail, profile, currentUser]);

  const metrics = useMemo(
    () =>
      computeStudentDashboardMetrics({
        currentStudent,
        userUid: effectiveUid || currentStudent.id,
        userEmail: effectiveEmail,
        classes,
        examinations,
        assignments,
        examAttempts,
        homeworkSubmissions,
        joinRequests,
      }),
    [
      currentStudent,
      effectiveUid,
      effectiveEmail,
      classes,
      examinations,
      assignments,
      examAttempts,
      homeworkSubmissions,
      joinRequests,
    ]
  );

  const myClasses = metrics.enrolledClasses;
  const studentExams = metrics.activeExams;
  const studentAssignments = metrics.classAssignments;
  const studentAttempts = metrics.myExamAttempts.filter(
    a => a.status === 'submitted' || a.status === 'graded' || a.status === 'timeout'
  );
  const pendingJoinRequests = metrics.pendingJoinRequests;

  return (
    <div className="space-y-6">
      {/* Database Error Notice if synchronization failed */}
      {dataError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{dataError}</span>
          </div>
          {onRefreshData && (
            <button
              type="button"
              onClick={onRefreshData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] transition cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tải lại</span>
            </button>
          )}
        </div>
      )}

      {/* Pending Class Join Notice Banner */}
      {pendingJoinRequests.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start space-x-2.5">
            <Hourglass className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 animate-spin" />
            <div>
              <p className="font-bold">
                Bạn có {pendingJoinRequests.length} yêu cầu tham gia lớp học đang chờ Giáo viên phê duyệt:
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {pendingJoinRequests.map(req => (
                  <span
                    key={req.id}
                    className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold text-[11px] border border-amber-300"
                  >
                    Lớp: {req.className} ({req.classCode}) &bull; Gửi lúc:{' '}
                    {new Date(req.requestedAt).toLocaleDateString('vi-VN')}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('my_classes')}
            className="px-3 py-1 rounded-xl bg-amber-600 text-white font-semibold text-[11px] hover:bg-amber-700 transition shrink-0"
          >
            Xem chi tiết
          </button>
        </div>
      )}

      {/* Student Welcome Header */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-700 p-6 sm:p-8 text-white shadow-lg shadow-emerald-900/10 relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-medium text-emerald-100 mb-3 border border-white/20">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Không gian Học tập Trực tuyến Cá nhân</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Xin chào, {currentStudent.fullName}!
          </h1>
          <p className="mt-2 text-sm text-emerald-100 leading-relaxed">
            Mã học sinh: <strong className="text-white">{currentStudent.studentCode}</strong> &bull; Lớp:{' '}
            <strong className="text-white">
              {myClasses.length > 0 ? myClasses.map(c => c.name).join(', ') : 'Chưa tham gia lớp nào'}
            </strong>
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigateTab('my_exams')}
              className="px-4 py-2 rounded-xl bg-white text-emerald-800 font-semibold text-xs shadow-md hover:bg-emerald-50 transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>Xem lịch sử thi ({metrics.completedExamsCount} bài đã nộp)</span>
            </button>
            <button
              onClick={() => onNavigateTab('my_classes')}
              className="px-4 py-2 rounded-xl bg-emerald-700/60 border border-white/20 text-white font-semibold text-xs hover:bg-emerald-700 transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              <School className="w-4 h-4" />
              <span>Lớp học của tôi ({myClasses.length})</span>
            </button>
            {myClasses.length > 0 && (
              <button
                type="button"
                onClick={() => openFloatingClassChat(myClasses[0].id)}
                className="px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-white font-semibold text-xs hover:bg-white/25 transition-colors flex items-center space-x-1.5 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Mở Trò chuyện lớp học</span>
              </button>
            )}
            {myClasses.length === 0 && (
              <button
                onClick={() => (onOpenJoinClass ? onOpenJoinClass() : onNavigateTab('my_classes'))}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-900 font-bold text-xs hover:bg-amber-300 transition-colors flex items-center space-x-1.5 shadow-md cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Nhập mã tham gia lớp học</span>
              </button>
            )}
            {onRefreshData && (
              <button
                type="button"
                onClick={onRefreshData}
                disabled={loadingData}
                className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white font-semibold text-xs hover:bg-white/20 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span>{loadingData ? 'Đang tải...' : 'Làm mới'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="absolute -right-8 -bottom-8 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Average Score */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Điểm trung bình</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            {metrics.hasGradedScores && metrics.averageScore !== null ? (
              <>
                <span className="text-2xl font-bold text-slate-900">{metrics.averageScore}</span>
                <span className="text-xs font-semibold text-slate-400">/ 10</span>
              </>
            ) : (
              <span className="text-base font-bold text-slate-400">Chưa có điểm</span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {metrics.gradedCount > 0
              ? `Tính trên ${metrics.gradedCount} bài đã chấm điểm`
              : 'Chưa có bài chấm điểm'}
          </p>
        </div>

        {/* Pending & Completed Assignments */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Bài tập về nhà</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">
              {metrics.pendingHomeworkCount}
            </span>
            <span className="text-xs font-medium text-amber-600">chờ làm</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Đã nộp: {metrics.completedHomeworkCount}/{studentAssignments.length} bài tập
          </p>
        </div>

        {/* Available & Completed Exams */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Kỳ thi trực tuyến</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{studentExams.length}</span>
            <span className="text-xs font-medium text-blue-600">đề đang mở</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Đã hoàn thành: {metrics.completedExamsCount} bài thi
          </p>
        </div>

        {/* Enrolled Classes */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Lớp học tham gia</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <School className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{myClasses.length}</span>
            <span className="text-xs font-medium text-indigo-600">lớp chính thức</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 truncate">
            {myClasses.length > 0
              ? myClasses.map(c => c.name).join(', ')
              : 'Chưa tham gia lớp nào'}
          </p>
        </div>
      </div>

      {/* Available Exams & Assigned Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Available Examinations */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Kỳ Thi Khả Dụng</h2>
              <p className="text-xs text-slate-500">
                Các bài kiểm tra trực tuyến được giáo viên chỉ định cho lớp của bạn
              </p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200">
              Trực tuyến
            </span>
          </div>

          {studentExams.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">Hiện chưa có kỳ thi nào cần làm</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Khi giáo viên xuất bản bài thi mới cho lớp của bạn, đề thi sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentExams.map(exam => (
                <div
                  key={exam.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                        {exam.subjectName || 'Môn học'}
                      </span>
                      <span className="text-xs text-slate-500 flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>
                          {exam.durationMinutes} phút (
                          {exam.totalQuestions || exam.questions?.length || 0} câu)
                        </span>
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-900 mt-1.5">{exam.title}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {exam.deadline
                        ? `Hạn chót: ${new Date(exam.deadline).toLocaleDateString('vi-VN')}`
                        : 'Đang mở làm bài'}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {exam.status === 'active' || exam.status === 'published' ? (
                      <button
                        onClick={() => {
                          if (!onStartExam) return;
                          const myExamAttempts = examAttempts.filter(
                            a =>
                              a.examId === exam.id &&
                              (a.studentId === currentStudent.id ||
                                a.studentUid === currentStudent.id ||
                                (currentStudent.userId &&
                                  (a.studentId === currentStudent.userId ||
                                    a.studentUid === currentStudent.userId)))
                          );
                          const hasInProg = myExamAttempts.some(a => a.status === 'in_progress');
                          const completedCnt = myExamAttempts.filter(
                            a => a.status === 'submitted' || a.status === 'graded' || a.status === 'timeout'
                          ).length;
                          const isUnlimited = exam.maxAttempts === 0;
                          const cap = isUnlimited ? Infinity : Math.max(1, Number(exam.maxAttempts) || 1);
                          if (hasInProg) {
                            onStartExam(exam, { mode: 'resume_or_start' });
                          } else if (completedCnt > 0 && completedCnt < cap) {
                            onStartExam(exam, { mode: 'retake' });
                          } else {
                            onStartExam(exam, { mode: 'resume_or_start' });
                          }
                        }}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Vào thi ngay</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-medium">
                        Sắp mở
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Assigned Assignments */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Bài Tập Được Giao</h2>
              <p className="text-xs text-slate-500">
                Nhiệm vụ rèn luyện và nộp bài tự luận trực tuyến
              </p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold border border-amber-200">
              {metrics.pendingHomeworkCount} chờ nộp
            </span>
          </div>

          {studentAssignments.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">Chưa có bài tập nào được giao</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Khi giáo viên giao bài tập mới cho lớp của bạn, nhiệm vụ sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentAssignments.slice(0, 5).map(asg => {
                const sub = metrics.myHomeworkSubmissions.find(s => s.assignmentId === asg.id);
                return (
                  <div
                    key={asg.id}
                    className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {asg.subjectName || 'Môn học'}
                        </span>
                        {sub ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            {sub.status === 'graded' && typeof sub.grade === 'number'
                              ? `Đã chấm: ${sub.grade}/${asg.totalPoints || 10}`
                              : 'Đã nộp'}
                          </span>
                        ) : (
                          asg.deadline && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                              Hạn: {new Date(asg.deadline).toLocaleDateString('vi-VN')}
                            </span>
                          )
                        )}
                      </div>
                      <h3 className="text-xs font-semibold text-slate-900 mt-1 truncate">
                        {asg.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Thang điểm {asg.totalPoints || 10}
                      </p>
                    </div>

                    <button
                      onClick={() => onViewHomework && onViewHomework()}
                      className="shrink-0 p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                      title="Xem và nộp bài"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Progress & Recent Results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Classes List Card */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Lớp Học Của Tôi</h2>
              <p className="text-xs text-slate-500">Các lớp học bạn đã được giáo viên phê duyệt</p>
            </div>
            <button
              onClick={() => onNavigateTab('my_classes')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1 cursor-pointer"
            >
              <span>Quản lý lớp</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {myClasses.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <School className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">Bạn chưa tham gia lớp học nào</p>
              <p className="text-[11px] text-slate-400 mt-1 mb-4">
                Hãy lấy mã lớp từ Giáo viên của bạn và nhấn nút bên dưới để gửi yêu cầu tham gia.
              </p>
              <button
                onClick={() => (onOpenJoinClass ? onOpenJoinClass() : onNavigateTab('my_classes'))}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-700 transition shadow-xs inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Tham gia lớp học bằng mã</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myClasses.map(cls => (
                <div
                  key={cls.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-xs text-slate-900">{cls.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                        Mã: {cls.code}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {cls.grade} &bull; Niên khóa {cls.academicYear}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openFloatingClassChat(cls.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold transition cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Chat</span>
                    </button>
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                      Đã ghi danh
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Results */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Kết Quả Thi Gần Đây</h2>
              <p className="text-xs text-slate-500">Điểm số và lịch sử bài thi bạn đã nộp</p>
            </div>
            <button
              onClick={() => onNavigateTab('my_exams')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              Xem tất cả
            </button>
          </div>

          {studentAttempts.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <Award className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">Chưa có kết quả bài thi nào</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Sau khi hoàn thành bài thi trắc nghiệm hoặc tự luận, kết quả sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentAttempts.slice(0, 3).map(att => (
                <div
                  key={att.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between"
                >
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                      {att.subjectName || 'Bài thi'}
                    </span>
                    <h3 className="text-xs font-bold text-slate-900 mt-1">{att.examTitle}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Nộp lúc:{' '}
                      {att.submitTime ? new Date(att.submitTime).toLocaleString('vi-VN') : 'Đã nộp'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-extrabold text-blue-600">
                      {att.score ?? '--'}
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                      /{att.maxScore || 10}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
