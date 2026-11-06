import React from 'react';
import {
  BookOpen,
  Award,
  CheckCircle,
  Clock,
  Calendar,
  AlertCircle,
  TrendingUp,
  FileText,
  Play,
  ArrowRight,
  Sparkles,
  School,
  PlusCircle,
  Hourglass
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { Student, ClassRoom, Examination, Assignment, ExamAttempt, ClassJoinRequest } from '../../types';

interface StudentDashboardProps {
  students: Student[];
  classes: ClassRoom[];
  examinations?: Examination[];
  assignments?: Assignment[];
  examAttempts?: ExamAttempt[];
  joinRequests?: ClassJoinRequest[];
  onNavigateTab: (tab: any) => void;
  onStartExam?: (exam: Examination) => void;
  onViewHomework?: () => void;
  onOpenJoinClass?: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  students,
  classes,
  examinations = [],
  assignments = [],
  examAttempts = [],
  joinRequests = [],
  onNavigateTab,
  onStartExam,
  onViewHomework,
  onOpenJoinClass
}) => {
  const { profile, currentUser } = useAuth();

  // Find linked student profile without falling back to students[0]
  const currentStudent: Student =
    students.find(s => s.userId === profile?.uid || (profile?.email && s.email && s.email.toLowerCase() === profile.email.toLowerCase())) ||
    {
      id: profile?.uid || 'stu_guest',
      userId: profile?.uid,
      fullName: profile?.displayName || currentUser?.displayName || 'Học sinh',
      studentCode: profile?.uid ? `HS-${profile.uid.substring(0, 6).toUpperCase()}` : 'HS-000000',
      email: profile?.email || currentUser?.email || '',
      classIds: [],
      status: 'active' as const,
      createdAt: '',
      updatedAt: '',
      teacherId: ''
    };

  // Student's classes (only classes where student is officially enrolled)
  const myClasses = classes.filter(c =>
    c.studentIds?.includes(currentStudent.id) ||
    c.studentIds?.includes(profile?.uid || '') ||
    currentStudent.classIds?.includes(c.id)
  );

  const myClassIds = new Set(myClasses.map(c => c.id));

  // Active examinations for student's enrolled classes
  const studentExams = examinations.filter(e => {
    const isActive = e.status === 'active' || e.status === 'scheduled';
    if (!isActive) return false;
    if (!e.classIds || e.classIds.length === 0) return true;
    return e.classIds.some(cid => myClassIds.has(cid));
  });

  // Assigned assignments for student's enrolled classes
  const studentAssignments = assignments.filter(a => {
    const isPublished = a.status === 'published';
    if (!isPublished) return false;
    if (!a.classIds || a.classIds.length === 0) return true;
    return a.classIds.some(cid => myClassIds.has(cid));
  });

  // Real completed attempts for this student
  const studentAttempts = examAttempts.filter(
    a => (a.studentId === currentStudent.id || a.studentId === profile?.uid) &&
         (a.status === 'submitted' || a.status === 'timeout')
  );

  // Compute actual average score from real submitted attempts
  const validScores = studentAttempts.filter(a => typeof a.score === 'number');
  const avgScore = validScores.length > 0
    ? Number((validScores.reduce((sum, a) => sum + (a.score || 0), 0) / validScores.length).toFixed(1))
    : 0;

  // Pending class join requests for this student
  const pendingJoinRequests = joinRequests.filter(
    r => (r.studentUid === profile?.uid || r.studentId === currentStudent.id) && r.status === 'pending'
  );

  return (
    <div className="space-y-6">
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
                    Lớp: {req.className} ({req.classCode}) &bull; Gửi lúc: {new Date(req.requestedAt).toLocaleDateString('vi-VN')}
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
              className="px-4 py-2 rounded-xl bg-white text-emerald-800 font-semibold text-xs shadow-md hover:bg-emerald-50 transition-colors flex items-center space-x-1.5"
            >
              <Award className="w-4 h-4" />
              <span>Xem lịch sử thi ({studentAttempts.length} bài đã nộp)</span>
            </button>
            <button
              onClick={() => onNavigateTab('my_classes')}
              className="px-4 py-2 rounded-xl bg-emerald-700/60 border border-white/20 text-white font-semibold text-xs hover:bg-emerald-700 transition-colors flex items-center space-x-1.5"
            >
              <School className="w-4 h-4" />
              <span>Lớp học của tôi ({myClasses.length})</span>
            </button>
            {myClasses.length === 0 && (
              <button
                onClick={() => onOpenJoinClass ? onOpenJoinClass() : onNavigateTab('my_classes')}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-900 font-bold text-xs hover:bg-amber-300 transition-colors flex items-center space-x-1.5 shadow-md"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Nhập mã tham gia lớp học</span>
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
            <span className="text-2xl font-bold text-slate-900">
              {validScores.length > 0 ? avgScore : '0.0'}
            </span>
            <span className="text-xs font-semibold text-slate-400">/ 10</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {validScores.length > 0 ? `Tính trên ${validScores.length} bài thi` : 'Chưa có điểm thi'}
          </p>
        </div>

        {/* Pending Assignments */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Bài tập được giao</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{studentAssignments.length}</span>
            <span className="text-xs font-medium text-amber-600">bài tập</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {studentAssignments.length > 0 ? 'Có bài tập cần hoàn thành' : 'Không có bài tập tồn đọng'}
          </p>
        </div>

        {/* Available Exams */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Kỳ thi trực tuyến</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{studentExams.length}</span>
            <span className="text-xs font-medium text-blue-600">kỳ thi</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {studentExams.length > 0 ? 'Đang mở làm bài' : 'Chưa có kỳ thi mở'}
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
          <p className="text-[11px] text-slate-400 mt-1">
            {myClasses.length > 0 ? myClasses.map(c => c.name).join(', ') : 'Chưa tham gia lớp nào'}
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
              <p className="text-xs text-slate-500">Các bài kiểm tra trực tuyến được giáo viên chỉ định cho lớp</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200">
              Trực tuyến
            </span>
          </div>

          {studentExams.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">Hiện chưa có kỳ thi nào khả dụng</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Khi giáo viên xuất bản bài thi cho lớp của bạn, đề thi sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentExams.map((exam) => (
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
                        <span>{exam.durationMinutes} phút ({exam.totalQuestions || exam.questions?.length || 0} câu)</span>
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-slate-900 mt-1.5">{exam.title}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {exam.deadline ? `Hạn chót: ${new Date(exam.deadline).toLocaleDateString('vi-VN')}` : 'Đang mở làm bài'}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {exam.status === 'active' ? (
                      <button
                        onClick={() => onStartExam && onStartExam(exam as any)}
                        className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-xs transition-colors flex items-center justify-center space-x-1.5"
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
              <p className="text-xs text-slate-500">Nhiệm vụ rèn luyện và nộp bài tự luận trực tuyến</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold border border-amber-200">
              Cần nộp
            </span>
          </div>

          {studentAssignments.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-600">Chưa có bài tập nào được giao</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Bạn đã hoàn thành hết nhiệm vụ hoặc giáo viên chưa giao bài tập mới.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {studentAssignments.map((asg) => (
                <div
                  key={asg.id}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center space-x-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {asg.subjectName || 'Môn học'}
                      </span>
                      {asg.deadline && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                          Hạn: {new Date(asg.deadline).toLocaleDateString('vi-VN')}
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs font-semibold text-slate-900 mt-1 truncate">{asg.title}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{asg.totalPoints || 10} điểm</p>
                  </div>

                  <button
                    onClick={() => onViewHomework && onViewHomework()}
                    className="shrink-0 p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-colors"
                    title="Xem và nộp bài"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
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
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1"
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
                onClick={() => onOpenJoinClass ? onOpenJoinClass() : onNavigateTab('my_classes')}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-xs hover:bg-indigo-700 transition shadow-xs inline-flex items-center space-x-1.5"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Tham gia lớp học bằng mã</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myClasses.map(cls => (
                <div key={cls.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 flex items-center justify-between">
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
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    Đã ghi danh
                  </span>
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
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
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
              {studentAttempts.slice(0, 3).map((att) => (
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
                      Nộp lúc: {att.submitTime ? new Date(att.submitTime).toLocaleString('vi-VN') : 'Đã nộp'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-extrabold text-blue-600">{att.score ?? '--'}</span>
                    <span className="text-xs font-medium text-slate-400">/{att.maxScore || 10}</span>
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
