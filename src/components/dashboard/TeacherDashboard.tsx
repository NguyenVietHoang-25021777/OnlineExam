import React from 'react';
import {
  Users,
  School,
  BookOpen,
  FileText,
  Award,
  TrendingUp,
  ArrowUpRight,
  Clock,
  Sparkles,
  ChevronRight,
  CheckCircle2
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';
import { Student, ClassRoom, Subject, ActivityItem } from '../../types';

interface TeacherDashboardProps {
  students: Student[];
  classes: ClassRoom[];
  subjects: Subject[];
  examinationsCount?: number;
  assignmentsCount?: number;
  onNavigateTab: (tab: any) => void;
  onSeedData: () => void;
  isSeeding: boolean;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  students,
  classes,
  subjects,
  examinationsCount = 0,
  assignmentsCount = 0,
  onNavigateTab,
  onSeedData,
  isSeeding
}) => {
  // Compute metrics
  const totalStudents = students.length;
  const activeStudents = students.filter(s => s.status === 'active').length;
  const totalClasses = classes.length;
  const totalSubjects = subjects.length;

  // Compute average score from student exam history / averageScore
  const scoredStudents = students.filter(s => s.averageScore !== undefined);
  const averageScore = scoredStudents.length > 0
    ? (scoredStudents.reduce((acc, s) => acc + (s.averageScore || 0), 0) / scoredStudents.length).toFixed(1)
    : '7.8';

  // Calculate score distribution
  const scoreDistribution = [
    { grade: 'Giỏi (8.5 - 10)', count: 0, color: '#10b981' },
    { grade: 'Khá (7.0 - 8.4)', count: 0, color: '#3b82f6' },
    { grade: 'Trung bình (5.0 - 6.9)', count: 0, color: '#f59e0b' },
    { grade: 'Cần cố gắng (< 5.0)', count: 0, color: '#ef4444' }
  ];

  if (students.length > 0) {
    students.forEach(s => {
      const score = s.averageScore ?? 7.5;
      if (score >= 8.5) scoreDistribution[0].count++;
      else if (score >= 7.0) scoreDistribution[1].count++;
      else if (score >= 5.0) scoreDistribution[2].count++;
      else scoreDistribution[3].count++;
    });
  } else {
    // default sample distribution
    scoreDistribution[0].count = 14;
    scoreDistribution[1].count = 22;
    scoreDistribution[2].count = 11;
    scoreDistribution[3].count = 3;
  }

  // Class comparison chart data
  const classScoreData = classes.map(cls => {
    const classStudents = students.filter(s => cls.studentIds?.includes(s.id));
    const avg = classStudents.length > 0
      ? Number((classStudents.reduce((acc, s) => acc + (s.averageScore || 7.0), 0) / classStudents.length).toFixed(1))
      : 7.5;
    return {
      className: cls.name,
      avgScore: avg,
      studentCount: classStudents.length || cls.studentIds?.length || 0
    };
  });

  const recentActivities: ActivityItem[] = [
    {
      id: 'act_1',
      title: 'Học sinh nộp bài thi',
      description: 'Nguyễn Văn An (10A1) vừa hoàn thành bài kiểm tra Giữa kỳ I - Điểm: 9.2/10',
      timestamp: '10 phút trước',
      type: 'exam',
      actorName: 'Nguyễn Văn An'
    },
    {
      id: 'act_2',
      title: 'Cập nhật danh sách lớp',
      description: 'Lớp 10A2 đã được thêm 2 học sinh mới vào danh sách',
      timestamp: '45 phút trước',
      type: 'class',
      actorName: 'Hệ thống'
    },
    {
      id: 'act_3',
      title: 'Tạo bài tập tự luận mới',
      description: 'Đã giao bài tập "Bài tập chuyên đề Hàm số bậc hai" cho Lớp 10A1',
      timestamp: '2 giờ trước',
      type: 'system',
      actorName: 'Thầy Hoàng'
    },
    {
      id: 'act_4',
      title: 'Đánh giá kỹ năng',
      description: '18 học sinh đạt chuẩn kỹ năng "Xác định tọa độ đỉnh Parabol"',
      timestamp: 'Hôm qua',
      type: 'student',
      actorName: 'Toán học 10'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-900 p-6 sm:p-8 text-white shadow-lg shadow-blue-900/10">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-medium text-blue-100 mb-3 border border-white/15">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Hệ thống Quản lý Khóa học & Thi trực tuyến</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Bảng Điều Khiển Giáo Viên
          </h1>
          <p className="mt-2 text-sm text-blue-100 leading-relaxed">
            Quản lý tập trung 50 học sinh, theo dõi tiến độ thi cử, cấu trúc môn học và đánh giá phân bổ điểm số theo thời gian thực.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigateTab('students')}
              className="px-4 py-2 rounded-xl bg-white text-blue-700 font-semibold text-xs shadow-md hover:bg-blue-50 transition-colors flex items-center space-x-1.5"
            >
              <Users className="w-4 h-4" />
              <span>Xem danh sách học sinh</span>
            </button>
            <button
              onClick={() => onNavigateTab('classes')}
              className="px-4 py-2 rounded-xl bg-blue-600/70 border border-white/20 text-white font-semibold text-xs hover:bg-blue-600 transition-colors flex items-center space-x-1.5"
            >
              <School className="w-4 h-4" />
              <span>Quản lý lớp học</span>
            </button>
            {totalStudents === 0 && (
              <button
                onClick={onSeedData}
                disabled={isSeeding}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold text-xs shadow-md transition-colors flex items-center space-x-1.5 disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isSeeding ? 'Đang tạo 50 học sinh...' : 'Nạp dữ liệu mẫu 50 HS'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Ambient background decoration */}
        <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 5 Core Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Students */}
        <div
          onClick={() => onNavigateTab('students')}
          className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-blue-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng học sinh</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{totalStudents}</span>
            <span className="text-xs font-medium text-emerald-600">
              {activeStudents} đang học
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center">
            <span>Quy mô quản lý ~50 HS</span>
            <ArrowUpRight className="w-3 h-3 ml-auto text-slate-400 group-hover:text-blue-600" />
          </p>
        </div>

        {/* Total Classes */}
        <div
          onClick={() => onNavigateTab('classes')}
          className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Lớp học phụ trách</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <School className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{totalClasses}</span>
            <span className="text-xs font-medium text-slate-500">lớp hoạt động</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center">
            <span>10A1, 10A2, 11B1</span>
            <ArrowUpRight className="w-3 h-3 ml-auto text-slate-400 group-hover:text-indigo-600" />
          </p>
        </div>

        {/* Total Subjects */}
        <div
          onClick={() => onNavigateTab('subjects')}
          className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Môn học & Kỹ năng</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{totalSubjects}</span>
            <span className="text-xs font-medium text-slate-500">bộ môn</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center">
            <span>Toán, Tin, Tiếng Anh</span>
            <ArrowUpRight className="w-3 h-3 ml-auto text-slate-400 group-hover:text-emerald-600" />
          </p>
        </div>

        {/* Total Assignments / Exams */}
        <div
          onClick={() => onNavigateTab('assignments_exams')}
          className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-purple-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Kỳ thi & Bài tập</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:bg-purple-600 group-hover:text-white transition-colors">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{examinationsCount || 0}</span>
            <span className="text-xs font-medium text-purple-600">kỳ thi</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 flex items-center">
            <span>{assignmentsCount || 0} bài tập về nhà</span>
            <ArrowUpRight className="w-3 h-3 ml-auto text-slate-400 group-hover:text-purple-600" />
          </p>
        </div>

        {/* Average Score */}
        <div className="col-span-2 lg:col-span-1 p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Điểm trung bình</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-slate-900">{averageScore}</span>
            <span className="text-xs font-semibold text-amber-600">/ 10</span>
          </div>
          <p className="text-[11px] text-emerald-600 mt-1 flex items-center space-x-1 font-medium">
            <TrendingUp className="w-3 h-3" />
            <span>Tỷ lệ đạt chuẩn 92.4%</span>
          </p>
        </div>
      </div>

      {/* Visual Analytics with Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Score Distribution Chart */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Phân Phối Điểm Số Toàn Khóa</h2>
              <p className="text-xs text-slate-500">Thống kê xếp loại năng lực học sinh</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-medium">
              Thang điểm 10
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreDistribution} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="grade"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  interval={0}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`${val} học sinh`, 'Số lượng']}
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    color: '#fff',
                    borderRadius: '8px',
                    fontSize: '12px',
                    border: 'none'
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {scoreDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Class Average Comparison Chart */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Điểm Trung Bình Theo Từng Lớp</h2>
              <p className="text-xs text-slate-500">So sánh chất lượng học tập giữa các khối lớp</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium border border-blue-200">
              Niên khóa 2025 - 2026
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={classScoreData.length > 0 ? classScoreData : [
                  { className: 'Lớp 10A1', avgScore: 8.2, studentCount: 20 },
                  { className: 'Lớp 10A2', avgScore: 7.4, studentCount: 18 },
                  { className: 'Lớp 11B1', avgScore: 7.9, studentCount: 12 }
                ]}
                margin={{ top: 10, right: 10, left: -20, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="className" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} />
                <Tooltip
                  formatter={(val: any) => [`${val} / 10 điểm`, 'Điểm trung bình']}
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    color: '#fff',
                    borderRadius: '8px',
                    fontSize: '12px',
                    border: 'none'
                  }}
                />
                <Bar dataKey="avgScore" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activities & Quick Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activities Feed */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">Hoạt Động Gần Đây</h2>
            </div>
            <span className="text-xs text-slate-400">Tự động cập nhật</span>
          </div>

          <div className="space-y-3">
            {recentActivities.map((act) => (
              <div
                key={act.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start space-x-3 hover:bg-slate-100/70 transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800 truncate">{act.title}</p>
                    <span className="text-[10px] text-slate-400">{act.timestamp}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{act.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Examinations Widget */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">Kỳ Thi Sắp Diễn Ra</h2>
              <span className="text-[11px] font-semibold text-blue-600">3 bài</span>
            </div>

            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-blue-100 bg-blue-50/50">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-800">Toán học 10</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-200/60 text-blue-800 font-semibold">
                    15 Phút
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-900 mt-1">
                  Kiểm tra 15 phút: Dấu tam thức bậc hai
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Áp dụng: Lớp 10A1, 10A2</p>
              </div>

              <div className="p-3 rounded-xl border border-emerald-100 bg-emerald-50/50">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-800">Tin học 10</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200/60 text-emerald-800 font-semibold">
                    45 Phút
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-900 mt-1">
                  Kiểm tra 1 tiết: Cấu trúc lặp trong Python
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Áp dụng: Lớp 10A1, 11B1</p>
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigateTab('assignments_exams')}
            className="w-full mt-4 py-2.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors flex items-center justify-center space-x-1"
          >
            <span>Xem lịch trình chi tiết</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
