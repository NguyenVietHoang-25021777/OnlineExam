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
  Sparkles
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
import { Student, ClassRoom, Examination, Assignment } from '../../types';

interface StudentDashboardProps {
  students: Student[];
  classes: ClassRoom[];
  examinations?: Examination[];
  assignments?: Assignment[];
  onNavigateTab: (tab: any) => void;
  onStartExam?: (exam: Examination) => void;
  onViewHomework?: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  students,
  classes,
  examinations = [],
  assignments = [],
  onNavigateTab,
  onStartExam,
  onViewHomework
}) => {
  const { profile } = useAuth();

  // Find linked student profile or demo student
  const currentStudent = students.find(s => s.userId === profile?.uid || s.email === profile?.email)
    || students[0]
    || {
      id: 'stu_1001',
      fullName: profile?.displayName || 'Nguyễn Văn An',
      studentCode: 'HS2025-001',
      email: profile?.email || 'an.nguyen@student.smartexam.edu.vn',
      classIds: [],
      status: 'active' as const,
      averageScore: 8.8,
      createdAt: '',
      updatedAt: '',
      teacherId: ''
    };

  // Student's classes
  const myClasses = classes.filter(c =>
    currentStudent.classIds?.includes(c.id) || c.studentIds?.includes(currentStudent.id)
  );

  // Active / Ready examinations for student's class
  const studentExams = examinations.length > 0
    ? examinations.filter(e => e.status === 'active' || e.status === 'scheduled')
    : [
        {
          id: 'ex_1',
          title: 'Kiểm tra 15 phút: Dấu của tam thức bậc hai',
          subjectName: 'Toán học 10',
          durationMinutes: 15,
          totalQuestions: 15,
          status: 'active' as const,
          teacherId: '',
          classIds: [],
          subjectId: '',
          totalPoints: 10,
          shuffleQuestions: true,
          shuffleOptions: true,
          allowNavigation: true,
          questions: [],
          createdAt: '',
          updatedAt: ''
        }
      ];

  // Assigned assignments for student's class
  const studentAssignments = assignments.length > 0
    ? assignments.filter(a => a.status === 'published')
    : [
        {
          id: 'asg_1',
          title: 'Bài tập 3: Khảo sát sự biến thiên của hàm bậc hai',
          subjectName: 'Toán học 10',
          deadline: '2026-11-05',
          status: 'published' as const,
          teacherId: '',
          classIds: [],
          subjectId: '',
          totalPoints: 10,
          description: '',
          attachments: [],
          submissionsCount: 0,
          createdAt: '',
          updatedAt: ''
        }
      ];

  // Recent results
  const recentResults = [
    {
      id: 'res_1',
      examTitle: 'Giữa kỳ I: Lập trình Python căn bản',
      subjectName: 'Tin học 10',
      score: 9.0,
      maxScore: 10,
      date: '25/10/2026',
      passed: true,
      teacherFeedback: 'Làm bài xuất sắc, thuật toán tối ưu và sạch sẽ.'
    },
    {
      id: 'res_2',
      examTitle: 'Kiểm tra 15 phút: Hàm số bậc hai',
      subjectName: 'Toán học 10',
      score: 8.5,
      maxScore: 10,
      date: '15/10/2026',
      passed: true,
      teacherFeedback: 'Nắm chắc kiến thức tọa độ đỉnh, chú ý bài toán đồ thị.'
    }
  ];

  // Personal skill progress data for Recharts
  const skillProgress = [
    { skill: 'Mệnh đề', mastery: 95 },
    { skill: 'Bất PT', mastery: 80 },
    { skill: 'Hàm bậc hai', mastery: 88 },
    { skill: 'Biến Python', mastery: 92 },
    { skill: 'Vòng lặp', mastery: 75 },
    { skill: 'Hàm & Module', mastery: 70 }
  ];

  return (
    <div className="space-y-6">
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
              {myClasses.length > 0 ? myClasses.map(c => c.name).join(', ') : 'Lớp 10A1'}
            </strong>
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigateTab('my_exams')}
              className="px-4 py-2 rounded-xl bg-white text-emerald-800 font-semibold text-xs shadow-md hover:bg-emerald-50 transition-colors flex items-center space-x-1.5"
            >
              <Award className="w-4 h-4" />
              <span>Xem lịch sử thi ({recentResults.length} bài đã nộp)</span>
            </button>
            <button
              onClick={() => onNavigateTab('my_classes')}
              className="px-4 py-2 rounded-xl bg-emerald-700/60 border border-white/20 text-white font-semibold text-xs hover:bg-emerald-700 transition-colors flex items-center space-x-1.5"
            >
              <BookOpen className="w-4 h-4" />
              <span>Xem lớp & bạn cùng lớp</span>
            </button>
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
              {currentStudent.averageScore?.toFixed(1) || '8.8'}
            </span>
            <span className="text-xs font-semibold text-slate-400">/ 10</span>
          </div>
          <p className="text-[11px] text-emerald-600 mt-1 flex items-center font-medium">
            <TrendingUp className="w-3 h-3 mr-1" />
            <span>Xếp loại: Giỏi (Top 5 lớp)</span>
          </p>
        </div>

        {/* Pending Assignments */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Bài tập cần nộp</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">2</span>
            <span className="text-xs font-medium text-amber-600">bài đang chờ</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Hạn nộp gần nhất: 05/11</p>
        </div>

        {/* Available Exams */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Kỳ thi sắp tới</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">1</span>
            <span className="text-xs font-medium text-blue-600">đang mở</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Toán 10 - 15 phút</p>
        </div>

        {/* Learning streak */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Kỹ năng đạt chuẩn</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">5 / 6</span>
            <span className="text-xs font-medium text-emerald-600">83%</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Toán & Tin học 10</p>
        </div>
      </div>

      {/* Available Exams & Assigned Assignments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Available Examinations */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Kỳ Thi Khả Dụng</h2>
              <p className="text-xs text-slate-500">Các bài kiểm tra trực tuyến được giáo viên chỉ định</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200">
              Trực tuyến
            </span>
          </div>

          <div className="space-y-3">
            {studentExams.map((exam) => (
              <div
                key={exam.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                      {exam.subjectName}
                    </span>
                    <span className="text-xs text-slate-500 flex items-center space-x-1">
                      <Clock className="w-3 h-3" />
                      <span>{exam.durationMinutes} phút ({exam.totalQuestions || exam.questions?.length || 0} câu)</span>
                    </span>
                  </div>
                  <h3 className="text-xs font-bold text-slate-900 mt-1.5">{exam.title}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {exam.deadline ? `Hạn nộp: ${new Date(exam.deadline).toLocaleDateString('vi-VN')}` : 'Đang mở làm bài'}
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
        </div>

        {/* Assigned Assignments */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Bài Tập Được Giao</h2>
              <p className="text-xs text-slate-500">Nhiệm vụ rèn luyện và tự học</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold border border-amber-200">
              Cần nộp
            </span>
          </div>

          <div className="space-y-3">
            {studentAssignments.map((asg) => (
              <div
                key={asg.id}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex items-center justify-between"
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {asg.subjectName}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                      Hạn: {new Date(asg.deadline).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                  <h3 className="text-xs font-semibold text-slate-900 mt-1 truncate">{asg.title}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">{asg.totalPoints} điểm</p>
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
        </div>
      </div>

      {/* Progress & Recent Results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Learning Progress Recharts */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Mức Độ Thuần Thục Kỹ Năng</h2>
              <p className="text-xs text-slate-500">Đánh giá theo chuẩn đầu ra các chủ đề môn học</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
              Năng lực
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillProgress} layout="vertical" margin={{ top: 10, right: 20, left: 20, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis dataKey="skill" type="category" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} width={85} />
                <Tooltip
                  formatter={(val: any) => [`${val}%`, 'Mức độ nắm vững']}
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    color: '#fff',
                    borderRadius: '8px',
                    fontSize: '12px',
                    border: 'none'
                  }}
                />
                <Bar dataKey="mastery" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Results */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Kết Quả Thi Gần Đây</h2>
              <p className="text-xs text-slate-500">Điểm số và nhận xét từ thầy giáo</p>
            </div>
            <button
              onClick={() => onNavigateTab('my_exams')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Xem tất cả
            </button>
          </div>

          <div className="space-y-4">
            {recentResults.map((res) => (
              <div
                key={res.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                      {res.subjectName}
                    </span>
                    <h3 className="text-xs font-bold text-slate-900 mt-1">{res.examTitle}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">Ngày nộp bài: {res.date}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-extrabold text-blue-600">{res.score}</span>
                    <span className="text-xs font-medium text-slate-400">/{res.maxScore}</span>
                    <div className="mt-0.5">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Đạt chuẩn
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/60 text-[11px] text-slate-600 bg-white/70 p-2.5 rounded-lg border">
                  <span className="font-semibold text-slate-700">Nhận xét của giáo viên:</span>{' '}
                  <span className="italic">{res.teacherFeedback}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
