import React, { useMemo } from 'react';
import {
  Users,
  School,
  BookOpen,
  Award,
  TrendingUp,
  ArrowUpRight,
  Database,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  ClipboardList,
  FileText,
  AlertCircle,
  RefreshCw,
  Loader2,
  MessageSquare,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Assignment,
  ClassJoinRequest,
  ClassRoom,
  ExamAttempt,
  Examination,
  HomeworkSubmission,
  Student,
  Subject,
} from '../../types';
import { NavTab } from '../layout/Sidebar';
import { computeTeacherDashboardMetrics } from '../../utils/dashboardMetrics';
import { openFloatingClassChat } from '../classes/FloatingClassChatWidget';

interface TeacherDashboardProps {
  students: Student[];
  classes: ClassRoom[];
  subjects: Subject[];
  examinations?: Examination[];
  assignments?: Assignment[];
  homeworkSubmissions?: HomeworkSubmission[];
  examAttempts?: ExamAttempt[];
  joinRequests?: ClassJoinRequest[];
  teacherId?: string;
  teacherEmail?: string;
  loadingData?: boolean;
  dataError?: string | null;
  onRefreshData?: () => void;
  onSeedData: () => void;
  isSeeding: boolean;
  onNavigateTab?: (tab: NavTab) => void;
}

const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  students,
  classes,
  subjects,
  examinations = [],
  assignments = [],
  homeworkSubmissions = [],
  examAttempts = [],
  joinRequests = [],
  teacherId = '',
  teacherEmail = '',
  loadingData = false,
  dataError = null,
  onRefreshData,
  onSeedData,
  isSeeding,
  onNavigateTab,
}) => {
  // Compute all dashboard statistics directly from real, deduplicated database records
  const metrics = useMemo(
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
        teacherEmail,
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
      teacherEmail,
    ]
  );

  const pendingJoinReqsCount = useMemo(
    () => joinRequests.filter(r => r.status === 'pending').length,
    [joinRequests]
  );

  const activeClassNamesPreview = useMemo(() => {
    const activeNames = metrics.classStats
      .filter(c => c.status === 'active')
      .map(c => c.name);
    if (activeNames.length === 0) return 'Chưa có lớp hoạt động';
    if (activeNames.length <= 3) return activeNames.join(', ');
    return `${activeNames.slice(0, 3).join(', ')} (+${activeNames.length - 3})`;
  }, [metrics.classStats]);

  const subjectNamesPreview = useMemo(() => {
    const names = subjects.map(s => s.name).filter(Boolean);
    if (names.length === 0) return 'Chưa tạo môn học';
    if (names.length <= 3) return names.join(', ');
    return `${names.slice(0, 3).join(', ')} (+${names.length - 3})`;
  }, [subjects]);

  const handleExportSummaryReport = () => {
    const headers = [
      'Mã lớp',
      'Tên lớp',
      'Khối',
      'Sĩ số học sinh thực tế',
      'Đề thi đã giao',
      'Bài tập đã giao',
      'Tổng lượt nộp bài',
      'Chờ chấm điểm',
      'Điểm TB lớp (Thang 10)',
      'Trạng thái',
    ];
    const rows = metrics.classStats.map(c => [
      `"${c.code}"`,
      `"${c.name}"`,
      `"${c.grade}"`,
      c.studentCount,
      c.examCount,
      c.assignmentCount,
      c.submissionCount,
      c.pendingGradingCount,
      c.averageScore !== null ? c.averageScore : '"Chưa có điểm"',
      `"${c.status === 'active' ? 'Đang hoạt động' : 'Đã lưu trữ'}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Bao_Cao_Tong_Hop_SmartExam_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isEmpty =
    metrics.totalClasses === 0 &&
    metrics.totalStudents === 0 &&
    metrics.totalExams === 0 &&
    metrics.totalAssignments === 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Database Synchronization Error State (Never mask errors with fake numbers) */}
      {dataError && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-rose-900">
                Không thể đồng bộ đầy đủ dữ liệu từ cơ sở dữ liệu
              </h3>
              <p className="text-xs text-rose-700 mt-0.5">{dataError}</p>
            </div>
          </div>
          {onRefreshData && (
            <button
              type="button"
              onClick={onRefreshData}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Thử tải lại dữ liệu</span>
            </button>
          )}
        </div>
      )}

      {/* Welcome & Overview Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-6 sm:p-8 shadow-xl">
        <div className="absolute -right-12 -top-12 w-72 h-72 rounded-full bg-blue-500/10 blur-2xl pointer-events-none" />
        <div className="absolute right-24 -bottom-16 w-60 h-60 rounded-full bg-indigo-500/15 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Đồng bộ trực tiếp với cơ sở dữ liệu SmartExam
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Bảng Điều Khiển Giáo Viên
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              Đang quản lý trực tiếp{' '}
              <strong className="text-white">{metrics.totalStudents} học sinh</strong> tại{' '}
              <strong className="text-white">{metrics.totalClasses} lớp học</strong>, với{' '}
              <strong className="text-white">{metrics.totalExams} đề thi</strong> và{' '}
              <strong className="text-white">{metrics.totalAssignments} bài tập</strong>. Tất cả số
              liệu được tính toán thời gian thực từ dữ liệu thực tế.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {onRefreshData && (
              <button
                type="button"
                onClick={onRefreshData}
                disabled={loadingData}
                title="Làm mới dữ liệu từ cơ sở dữ liệu"
                className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs border border-white/15 transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
                <span>{loadingData ? 'Đang đồng bộ...' : 'Làm mới số liệu'}</span>
              </button>
            )}

            {isEmpty && (
              <button
                onClick={onSeedData}
                disabled={isSeeding}
                className="flex items-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-emerald-600/25 transition cursor-pointer disabled:opacity-60"
              >
                <Database className="w-4 h-4" />
                <span>{isSeeding ? 'Đang khởi tạo dữ liệu mẫu...' : 'Khởi tạo dữ liệu mẫu'}</span>
              </button>
            )}

            <button
              onClick={handleExportSummaryReport}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-xs sm:text-sm border border-white/15 backdrop-blur-sm transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-blue-300" />
              <span>Xuất báo cáo tổng hợp (.CSV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loading Indicator when initial database sync is in progress */}
      {loadingData && isEmpty && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          <p className="text-sm font-bold text-slate-800">
            Đang tải và đồng bộ dữ liệu lớp học, học sinh và bài nộp...
          </p>
          <p className="text-xs text-slate-500">
            Số liệu thống kê sẽ hiển thị chính xác ngay sau khi hoàn tất.
          </p>
        </div>
      )}

      {/* Primary KPI Cards (Row 1: Core Entities & Scores) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Active Students in Teacher's Classes */}
        <div
          onClick={() => onNavigateTab?.('classes')}
          data-testid="kpi-total-students"
          className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {metrics.activeStudentsCount} đang học
            </span>
          </div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Tổng số học sinh
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <h3 className="text-2xl font-bold text-slate-800" data-testid="total-students-value">
              {metrics.totalStudents}
            </h3>
            <span className="text-xs text-slate-400">
              {metrics.totalClasses > 0
                ? `Thuộc ${metrics.totalClasses} lớp đang mở`
                : 'Chưa có học sinh'}
            </span>
          </div>
        </div>

        {/* Card 2: Active Classes Managed by Teacher */}
        <div
          onClick={() => onNavigateTab?.('classes')}
          data-testid="kpi-total-classes"
          className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <School className="w-6 h-6" />
            </div>
            {pendingJoinReqsCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                <Clock className="w-3.5 h-3.5" />
                +{pendingJoinReqsCount} chờ duyệt
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                Đang hoạt động
              </span>
            )}
          </div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Lớp học phụ trách
          </p>
          <div className="flex items-baseline justify-between mt-1 gap-2">
            <h3 className="text-2xl font-bold text-slate-800" data-testid="total-classes-value">
              {metrics.totalClasses}
            </h3>
            <span className="text-xs text-slate-400 truncate max-w-[160px]" title={activeClassNamesPreview}>
              {activeClassNamesPreview}
            </span>
          </div>
        </div>

        {/* Card 3: Exams & Homework Assignments */}
        <div
          onClick={() => onNavigateTab?.('assignments_exams')}
          data-testid="kpi-exams-assignments"
          className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <ClipboardList className="w-6 h-6" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-purple-600 bg-purple-50 px-2.5 py-1 rounded-full">
              {metrics.totalSubjects} môn ({subjectNamesPreview})
            </span>
          </div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Đề thi & Bài tập
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <h3 className="text-2xl font-bold text-slate-800" data-testid="total-assessments-value">
              {metrics.totalExams + metrics.totalAssignments}
            </h3>
            <span className="text-xs text-slate-500 font-medium">
              {metrics.totalExams} đề thi • {metrics.totalAssignments} bài tập
            </span>
          </div>
        </div>

        {/* Card 4: Real Average Score & Pass Rate */}
        <div
          onClick={() => onNavigateTab?.('analytics')}
          data-testid="kpi-average-score"
          className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow cursor-pointer"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Award className="w-6 h-6" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
              <ArrowUpRight className="w-3.5 h-3.5" />
              {metrics.gradedSubmissionsCount} bài đã chấm
            </span>
          </div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Điểm trung bình thực tế
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <h3 className="text-2xl font-bold text-slate-800" data-testid="average-score-value">
              {metrics.hasGradedScores && metrics.averageScore !== null ? (
                <>
                  {metrics.averageScore}
                  <span className="text-sm font-normal text-slate-400">/10</span>
                </>
              ) : (
                <span className="text-base font-bold text-slate-400">Chưa có điểm</span>
              )}
            </h3>
            <span className="text-xs text-emerald-600 font-medium">
              {metrics.passRate !== null
                ? `Tỷ lệ đạt (≥5đ): ${metrics.passRate}%`
                : 'Chưa có bài chấm'}
            </span>
          </div>
        </div>
      </div>

      {/* Secondary KPI Bar (Submissions, Completed Exams, Pending Grading, Subjects) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          onClick={() => onNavigateTab?.('assignments_exams')}
          className="bg-white px-5 py-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between cursor-pointer hover:border-blue-300 transition"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Tổng lượt nộp bài</p>
              <p className="text-lg font-bold text-slate-800" data-testid="total-submissions-value">
                {metrics.totalSubmissions} bài nộp
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500">
            {metrics.completedExamsCount} bài thi • {metrics.completedHomeworkCount} BTVN
          </span>
        </div>

        <div
          onClick={() => onNavigateTab?.('assignments_exams')}
          className="bg-white px-5 py-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between cursor-pointer hover:border-amber-300 transition"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Bài nộp chờ giáo viên chấm</p>
              <p className="text-lg font-bold text-slate-800" data-testid="pending-submissions-value">
                {metrics.pendingSubmissionsCount} bài chờ chấm
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              metrics.pendingSubmissionsCount > 0
                ? 'bg-amber-100 text-amber-800'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {metrics.pendingSubmissionsCount > 0 ? 'Cần chấm điểm' : 'Đã chấm hết'}
          </span>
        </div>

        <div
          onClick={() => onNavigateTab?.('subjects')}
          className="bg-white px-5 py-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between cursor-pointer hover:border-indigo-300 transition"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Môn học đang quản lý</p>
              <p className="text-lg font-bold text-slate-800">
                {metrics.totalSubjects} môn học
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500 truncate max-w-[130px]">
            {subjectNamesPreview}
          </span>
        </div>
      </div>

      {/* Charts & Class Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Score Distribution Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Phân Phối Điểm Số Thực Tế (Thang điểm 10)
              </h3>
              <p className="text-xs text-slate-500">
                Thống kê dựa trên {metrics.gradedSubmissionsCount} bài thi & bài tập đã chấm điểm
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
              <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
              <span>Dữ liệu thực tế</span>
            </div>
          </div>

          {!metrics.hasGradedScores ? (
            <div className="h-64 flex flex-col items-center justify-center text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200 p-6">
              <Award className="w-10 h-10 text-slate-300 mb-2" />
              <p className="text-sm font-bold text-slate-700">
                Chưa có bài thi hoặc bài tập nào được chấm điểm
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                Biểu đồ phân phối học lực sẽ tự động cập nhật ngay khi học sinh nộp bài thi trắc
                nghiệm hoặc giáo viên chấm điểm bài tập.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={metrics.scoreDistribution}
                  margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.08)',
                    }}
                    formatter={(value: any) => [`${value} bài đạt mức này`, 'Số lượng']}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} barSize={48}>
                    {metrics.scoreDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Class Overview & Accurate Student Counts List */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-800">Sĩ Số & Điểm TB Theo Lớp</h3>
                <p className="text-xs text-slate-500">
                  Chỉ tính học sinh chính thức đang hoạt động
                </p>
              </div>
              <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md">
                {metrics.totalClasses} lớp mở
              </span>
            </div>

            {metrics.classStats.length === 0 ? (
              <div className="py-12 text-center">
                <School className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-400">Chưa có lớp học nào.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {metrics.classStats.slice(0, 5).map(c => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100/80 transition flex items-center justify-between gap-2 border border-slate-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {c.name.replace('Lớp ', '').slice(0, 4)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-bold text-slate-800 truncate">{c.name}</h4>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                            {c.code}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Sĩ số:{' '}
                          <strong
                            className="text-slate-800"
                            data-testid={`class-student-count-${c.id}`}
                          >
                            {c.studentCount} học sinh
                          </strong>{' '}
                          • {c.totalAssignedCount} bài giao
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="text-[11px] font-bold text-slate-700">
                          {c.averageScore !== null ? `TB: ${c.averageScore}/10` : 'Chưa có điểm'}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {c.submissionCount} bài nộp
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openFloatingClassChat(c.id)}
                        title={`Mở trò chuyện lớp ${c.name}`}
                        className="p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-600 transition cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              Cập nhật tức thì từ Firestore
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab?.('classes')}
              className="text-blue-600 font-semibold hover:underline cursor-pointer"
            >
              Quản lý lớp học →
            </button>
          </div>
        </div>
      </div>

      {/* Real Recent Activity Feed */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              Hoạt Động Nộp Bài & Tham Gia Lớp Gần Đây
            </h3>
            <p className="text-xs text-slate-500">
              Tự động ghi nhận khi học sinh nộp bài thi, bài tập hoặc được duyệt vào lớp
            </p>
          </div>
          {metrics.recentActivities.length > 0 && (
            <span className="text-xs font-semibold text-slate-500">
              {metrics.recentActivities.length} hoạt động mới nhất
            </span>
          )}
        </div>

        {metrics.recentActivities.length === 0 ? (
          <div className="py-8 text-center bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
            <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-600">
              Chưa có hoạt động nộp bài hoặc tham gia lớp mới nào.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {metrics.recentActivities.map(act => (
              <div
                key={act.id}
                className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/40 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{act.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{act.subtitle}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {act.timestamp ? new Date(act.timestamp).toLocaleString('vi-VN') : ''}
                  </p>
                </div>
                {act.badgeText && (
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border shrink-0 ${
                      act.badgeColor || 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {act.badgeText}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export { TeacherDashboard };
export default TeacherDashboard;
