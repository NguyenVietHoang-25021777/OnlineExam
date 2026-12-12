import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  Clock,
  Eye,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Search,
  X,
  Users,
  Activity,
  ArrowLeft,
  Trophy,
  ChevronDown,
  ChevronUp,
  Award,
  FileText,
  History,
  Lock,
  BarChart3
} from 'lucide-react';
import { Examination, ExamAttempt, ExamMonitoringEvent, Student } from '../../types';
import {
  fetchExamAttempts,
  fetchMonitoringLogs,
  subscribeToExamAttempts
} from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { ExamLeaderboardModal } from './ExamLeaderboardModal';
import {
  summarizeClassExamStatistics,
  formatMaxAttemptsLabel
} from '../../utils/examAttempts';
import { formatCompletionTime } from '../../utils/leaderboardUtils';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { StudentAnswerDisplay } from './StudentAnswerDisplay';
import { isExamDeadlinePassed, isExamMonitoringClosed } from '../../utils/examDeadline';

interface ExamMonitorDashboardProps {
  exam: Examination;
  students: Student[];
  teacherId?: string;
  onBack: () => void;
}

export const ExamMonitorDashboard: React.FC<ExamMonitorDashboardProps> = ({
  exam,
  students,
  teacherId,
  onBack
}) => {
  const { currentUser, effectiveRole } = useAuth();
  const isAdmin = effectiveRole === 'admin';
  const resolvedCallerUid = currentUser?.uid || teacherId || exam.teacherId || '';
  const scopedTeacherId = isAdmin ? undefined : (currentUser?.uid || teacherId || exam.teacherId || undefined);

  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [logs, setLogs] = useState<ExamMonitoringEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedStudentIds, setExpandedStudentIds] = useState<Record<string, boolean>>({});
  const [selectedAttempt, setSelectedAttempt] = useState<ExamAttempt | null>(null);
  const [detailTab, setDetailTab] = useState<'answers' | 'logs'>('answers');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const isMonitoringClosed = isExamMonitoringClosed(exam, nowMs);
  const isDeadlineExpired = isExamDeadlinePassed(exam, nowMs);

  useEffect(() => {
    if (isMonitoringClosed && autoRefresh) {
      setAutoRefresh(false);
    }
  }, [isMonitoringClosed, autoRefresh]);

  const loadMonitoringData = async () => {
    try {
      const [atts, logList] = await Promise.all([
        fetchExamAttempts(exam.id, undefined, scopedTeacherId).catch(err => {
          console.warn('Error fetching exam attempts for monitor:', err);
          return null;
        }),
        fetchMonitoringLogs(exam.id, scopedTeacherId).catch(err => {
          console.warn('Error fetching monitoring logs:', err);
          return null;
        })
      ]);
      if (atts !== null) setAttempts(atts);
      if (logList !== null) setLogs(logList);
    } catch (err) {
      console.error('Error fetching live monitor data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMonitoringData();
    const unsubscribe = subscribeToExamAttempts(
      exam.id,
      liveAttempts => {
        setAttempts(liveAttempts);
        setLoading(false);
      },
      undefined,
      {
        isAdmin,
        teacherId: scopedTeacherId
      }
    );
    if (!autoRefresh) {
      return () => unsubscribe();
    }
    const interval = setInterval(loadMonitoringData, 5000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [exam.id, autoRefresh, isAdmin, scopedTeacherId]);

  // Authoritative unique-student class statistics (never double-counts multiple attempts by one student)
  const classStats = useMemo(
    () => summarizeClassExamStatistics(exam, attempts, students),
    [exam, attempts, students]
  );

  const filteredStudentRows = useMemo(() => {
    if (!searchTerm.trim()) return classStats.studentRows;
    const q = searchTerm.toLowerCase().trim();
    return classStats.studentRows.filter(row =>
      row.studentName.toLowerCase().includes(q)
    );
  }, [classStats.studentRows, searchTerm]);

  const toggleStudentExpand = (canonicalId: string) => {
    setExpandedStudentIds(prev => ({ ...prev, [canonicalId]: !prev[canonicalId] }));
  };

  // Get specific logs for a selected attempt
  const attemptLogs = useMemo(() => {
    if (!selectedAttempt) return [];
    return logs.filter(l => l.attemptId === selectedAttempt.id);
  }, [logs, selectedAttempt]);

  const formatEventType = (type: string) => {
    switch (type) {
      case 'tab_hidden':
        return { label: 'Rời tab trình duyệt', color: 'text-rose-600 bg-rose-50 border-rose-200' };
      case 'tab_visible':
        return { label: 'Quay lại tab', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' };
      case 'window_blur':
        return { label: 'Mất tiêu điểm cửa sổ', color: 'text-amber-600 bg-amber-50 border-amber-200' };
      case 'window_focus':
        return { label: 'Lấy lại tiêu điểm', color: 'text-blue-600 bg-blue-50 border-blue-200' };
      case 'offline':
        return { label: 'Mất kết nối Internet', color: 'text-purple-600 bg-purple-50 border-purple-200' };
      case 'online':
        return { label: 'Có kết nối trở lại', color: 'text-indigo-600 bg-indigo-50 border-indigo-200' };
      case 'fullscreen_exit':
        return { label: 'Thoát toàn màn hình', color: 'text-rose-600 bg-rose-50 border-rose-200' };
      case 'page_reload':
        return { label: 'Tải lại trang (F5)', color: 'text-orange-600 bg-orange-50 border-orange-200' };
      default:
        return { label: type, color: 'text-slate-600 bg-slate-50 border-slate-200' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Control */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start space-x-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Quay lại danh sách kỳ thi"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Live Proctoring &amp; Attempts
              </span>
              {isMonitoringClosed ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
                  <Lock className="w-3.5 h-3.5" />
                  {isDeadlineExpired
                    ? 'Đã quá hạn nộp · Đã đóng giám sát trực tiếp'
                    : 'Đề thi đã đóng · Ngừng giám sát trực tiếp'}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  Đang giám sát thời gian thực
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold mt-1">{exam.title}</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Môn: {exam.subjectName} | Thời lượng: {exam.durationMinutes} phút | Số câu:{' '}
              {exam.totalQuestions} | Số lượt: {formatMaxAttemptsLabel(exam)} | Điểm chính thức:{' '}
              {classStats.scoringPolicy === 'latest' ? 'Lần gần nhất' : 'Điểm cao nhất'}
              {exam.deadline ? ` | Hạn nộp: ${new Date(exam.deadline).toLocaleString('vi-VN')}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowLeaderboard(true)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Kết quả &amp; Thống kê</span>
          </button>
          {!isMonitoringClosed && (
            <button
              onClick={() => setAutoRefresh(!autoRefresh)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                autoRefresh
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh ? 'animate-spin' : ''}`} />
              <span>Tự động cập nhật (5s)</span>
            </button>
          )}
          <button
            onClick={loadMonitoringData}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Làm mới ngay
          </button>
        </div>
      </div>

      {isMonitoringClosed && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Chức năng giám sát trực tiếp đã tự động đóng do đề thi quá hạn nộp bài
              </p>
              <p className="text-rose-800 mt-0.5">
                Học sinh không thể vào làm hoặc tiếp tục bài thi này nữa. Toàn bộ thống kê lượt rời tab và chi tiết đáp án học sinh đã chọn đều được lưu đầy đủ trong mục <strong>Kết quả &amp; Thống kê</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowLeaderboard(true)}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Mở Kết quả &amp; Thống kê</span>
          </button>
        </div>
      )}

      {/* Disclosed Monitoring Policy Note */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Chính sách minh bạch &amp; thống kê theo học sinh duy nhất:</p>
          <p className="text-amber-800 mt-0.5">
            Thống kê lớp học được tính theo từng học sinh duy nhất dựa trên chính sách điểm chính thức
            ({classStats.scoringPolicy === 'latest' ? 'Lần nộp gần nhất' : 'Điểm cao nhất'}). Giáo viên có thể mở rộng từng học sinh để xem chi tiết mọi lượt làm bài.
          </p>
        </div>
      </div>

      {/* Quick Stats Grid — Strictly Unique Students */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <Users className="w-4 h-4 text-indigo-500" />
            HS đang làm bài
          </div>
          <div className="text-2xl font-bold text-indigo-600 mt-2">
            {classStats.uniqueInProgressStudentsCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Thí sinh đang kết nối</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            HS đã nộp bài
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">
            {classStats.uniqueSubmittedStudentsCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Tổng {classStats.totalCompletedAttemptsCount} lượt nộp hợp lệ
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" />
            Điểm TB lớp (Chính thức)
          </div>
          <div className="text-2xl font-bold text-slate-800 mt-2">
            {classStats.classAverageOfficialScore !== null
              ? `${classStats.classAverageOfficialScore} / ${exam.totalPoints || 10}`
              : '--'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {classStats.passRate !== null
              ? `Tỷ lệ đạt: ${classStats.passRate}% (${classStats.passCount}/${classStats.uniqueSubmittedStudentsCount} HS)`
              : 'Chưa có bài chấm'}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            HS cảnh báo rời tab (≥3)
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-2">
            {classStats.uniqueFlaggedStudentsCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Tổng {logs.length} sự kiện giám sát
          </div>
        </div>
      </div>

      {/* Grouped Per-Student Multi-Attempt Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên học sinh..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="text-xs text-slate-500">
            <strong>{filteredStudentRows.length}</strong> học sinh duy nhất •{' '}
            <strong>{classStats.totalAttemptsCount}</strong> lượt làm bài
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Học sinh</th>
                <th className="py-3 px-4">Trạng thái & Số lượt</th>
                <th className="py-3 px-4">Điểm chính thức</th>
                <th className="py-3 px-4">Cao nhất / Gần nhất</th>
                <th className="py-3 px-4">Rời tab (Cao nhất)</th>
                <th className="py-3 px-4">Nộp gần nhất</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Đang tải dữ liệu giám sát và các lượt làm bài...
                  </td>
                </tr>
              ) : filteredStudentRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Chưa có học sinh nào bắt đầu làm bài thi này.
                  </td>
                </tr>
              ) : (
                filteredStudentRows.map(row => {
                  const isExpanded = Boolean(expandedStudentIds[row.canonicalStudentId]);
                  const primaryAttemptToInspect =
                    row.officialAttempt || row.latestAttempt || row.inProgressAttempt || row.attemptsNewestFirst[0];

                  return (
                    <React.Fragment key={row.canonicalStudentId}>
                      <tr className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          <div>{row.studentName}</div>
                          <div className="text-[10px] text-slate-400 font-normal">
                            ID: {row.studentId.slice(-8)}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {row.inProgressAttempt ? (
                              <span className="px-2 py-0.5 rounded-full font-bold bg-blue-100 text-blue-700 inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
                                Đang làm lượt #{row.inProgressAttempt.attemptNumber || row.totalAttemptsCount}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-700">
                                Đã nộp ({row.completedAttemptsCount} lượt)
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-md font-semibold bg-slate-100 text-slate-600">
                              Tổng {row.totalAttemptsCount} lượt
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4 font-bold">
                          {row.officialScore !== null ? (
                            <div>
                              <span className="text-sm font-black text-emerald-600">
                                {row.officialScore} / {exam.totalPoints || 10} đ
                              </span>
                              <div className="text-[10px] text-slate-400 font-normal">
                                Lượt #{row.officialAttempt?.attemptNumber || 1} ({classStats.scoringPolicy === 'latest' ? 'Gần nhất' : 'Cao nhất'})
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">Chưa có</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-slate-600">
                          <div>
                            Cao nhất:{' '}
                            <strong className="text-indigo-700">
                              {row.highestScore !== null ? `${row.highestScore} đ` : '--'}
                            </strong>
                          </div>
                          <div>
                            Gần nhất:{' '}
                            <strong className="text-slate-800">
                              {row.latestScore !== null ? `${row.latestScore} đ` : '--'}
                            </strong>
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {row.maxFocusLossCount === 0 ? (
                            <span className="px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              0 lần (Tốt)
                            </span>
                          ) : row.maxFocusLossCount <= 2 ? (
                            <span className="px-2 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              {row.maxFocusLossCount} lần
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-rose-600" />
                              {row.maxFocusLossCount} lần
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-slate-500 text-[11px]">
                          {row.latestSubmittedAt
                            ? new Date(row.latestSubmittedAt).toLocaleString('vi-VN')
                            : 'Chưa nộp'}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleStudentExpand(row.canonicalStudentId)}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{row.totalAttemptsCount} lượt</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {primaryAttemptToInspect && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDetailTab('answers');
                                  setSelectedAttempt(primaryAttemptToInspect);
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem bài</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Individual Attempts Sub-Rows */}
                      {isExpanded && (
                        <tr className="bg-slate-50/90">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                              <div className="px-3.5 py-2 bg-slate-100/80 border-b border-slate-200 text-[11px] font-bold text-slate-700 flex items-center justify-between">
                                <span>Chi tiết từng lượt làm bài của {row.studentName}</span>
                                <span>{row.attempts.length} lượt được lưu độc lập</span>
                              </div>
                              <div className="divide-y divide-slate-100">
                                {row.attemptsNewestFirst.map(att => {
                                  const isOfficial = row.officialAttempt?.id === att.id;
                                  const answeredCnt = Object.keys(att.answers || {}).length;
                                  const totalQ = exam.totalQuestions || exam.questions?.length || 1;
                                  const progressPct = Math.min(100, Math.round((answeredCnt / totalQ) * 100));

                                  return (
                                    <div
                                      key={att.id}
                                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50"
                                    >
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-slate-900">
                                          Lượt #{att.attemptNumber || 1}
                                        </span>
                                        {isOfficial && (
                                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                            Điểm chính thức
                                          </span>
                                        )}
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            att.status === 'in_progress'
                                              ? 'bg-blue-100 text-blue-700'
                                              : att.status === 'timeout'
                                              ? 'bg-rose-100 text-rose-700'
                                              : 'bg-emerald-100 text-emerald-700'
                                          }`}
                                        >
                                          {att.status === 'in_progress'
                                            ? 'Đang làm'
                                            : att.status === 'timeout'
                                            ? 'Hết giờ'
                                            : 'Đã nộp'}
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                          Bắt đầu: {new Date(att.startTime).toLocaleString('vi-VN')}
                                          {att.submitTime
                                            ? ` • Nộp: ${new Date(att.submitTime).toLocaleString('vi-VN')}`
                                            : ''}
                                        </span>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-3">
                                        <span className="text-[11px] text-slate-500">
                                          {answeredCnt}/{totalQ} câu ({progressPct}%)
                                        </span>
                                        {att.completionTimeSeconds !== undefined && (
                                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            {formatCompletionTime(att.completionTimeSeconds)}
                                          </span>
                                        )}
                                        <span className="font-black text-indigo-700">
                                          {typeof att.score === 'number'
                                            ? `${att.score} / ${att.maxScore || exam.totalPoints || 10} đ`
                                            : '--'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setDetailTab('answers');
                                            setSelectedAttempt(att);
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          <FileText className="w-3 h-3" />
                                          <span>Bài làm</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setDetailTab('logs');
                                            setSelectedAttempt(att);
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                        >
                                          <Activity className="w-3 h-3" />
                                          <span>Nhật ký ({att.focusLossCount || 0})</span>
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Attempt Inspection & Event Log Modal */}
      {selectedAttempt && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-400" />
                  {selectedAttempt.studentName} — Lượt #{selectedAttempt.attemptNumber || 1}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Mã lượt: {selectedAttempt.id} • Điểm:{' '}
                  {typeof selectedAttempt.score === 'number'
                    ? `${selectedAttempt.score}/${selectedAttempt.maxScore || exam.totalPoints || 10}`
                    : 'Chưa chấm'}{' '}
                  • Rời tab: {selectedAttempt.focusLossCount || 0} lần
                </p>
              </div>
              <button
                onClick={() => setSelectedAttempt(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setDetailTab('answers')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  detailTab === 'answers'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Chi tiết câu trả lời ({Object.keys(selectedAttempt.answers || {}).length} câu)
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('logs')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  detailTab === 'logs'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Nhật ký giám sát ({attemptLogs.length})
              </button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-3">
              {detailTab === 'answers' ? (
                <>
                  <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-emerald-700 font-semibold">Câu đúng</div>
                      <div className="text-lg font-black text-emerald-700">
                        {selectedAttempt.correctCount ?? '--'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <div className="text-rose-700 font-semibold">Câu sai</div>
                      <div className="text-lg font-black text-rose-700">
                        {selectedAttempt.wrongCount ?? '--'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200">
                      <div className="text-slate-600 font-semibold">Chưa trả lời</div>
                      <div className="text-lg font-black text-slate-700">
                        {selectedAttempt.unansweredCount ?? '--'}
                      </div>
                    </div>
                  </div>

                  {(exam.questions || []).length === 0 ? (
                    <div className="text-xs text-slate-500 text-center py-6">
                      Không có danh sách câu hỏi đính kèm trong đề thi.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(exam.questions || []).map((q, idx) => {
                        const rawAns = selectedAttempt.answers?.[q.id];
                        const gradingRes =
                          selectedAttempt.gradingResults?.[q.id] ||
                          selectedAttempt.questionGradingResults?.find(r => r.questionId === q.id);
                        const effectiveStudentAns =
                          gradingRes?.studentAnswer !== undefined ? gradingRes.studentAnswer : rawAns;
                        const earned = gradingRes?.earnedPoints ?? gradingRes?.score;
                        const maxPts = gradingRes?.maxPoints ?? gradingRes?.maxScore ?? q.points;

                        return (
                          <div
                            key={q.id}
                            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-800">Câu {idx + 1}</span>
                              {earned !== undefined && (
                                <span
                                  className={`font-bold ${
                                    earned >= (maxPts || 0) && (maxPts || 0) > 0
                                      ? 'text-emerald-600'
                                      : earned > 0
                                      ? 'text-amber-600'
                                      : 'text-rose-600'
                                  }`}
                                >
                                  +{earned} / {maxPts ?? 0} đ
                                </span>
                              )}
                            </div>
                            <div className="text-slate-700 leading-relaxed space-y-2">
                              <MathRenderer content={q.questionText || q.content || ''} />
                              <DiagramRenderer diagrams={q.diagrams} images={q.images} compact />
                            </div>
                            <div className="bg-white/90 px-3 py-2 rounded-lg border border-slate-200/80 text-xs">
                              <StudentAnswerDisplay
                                question={q}
                                rawAnswer={effectiveStudentAns}
                                prefixLabel="HS chọn:"
                                prefixClassName="font-bold text-indigo-700"
                                compact
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : attemptLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  Không ghi nhận sự kiện vi phạm hoặc rời tab nào trong lượt làm bài này.
                </div>
              ) : (
                attemptLogs.map(log => {
                  const badge = formatEventType(log.eventType);
                  return (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-3 text-xs"
                    >
                      <div>
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold border ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                        {log.details && (
                          <p className="text-slate-600 mt-1 text-[11px]">{log.details}</p>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit'
                        })}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedAttempt(null)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-lg cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {showLeaderboard && (
        <ExamLeaderboardModal
          isOpen={showLeaderboard}
          onClose={() => setShowLeaderboard(false)}
          exam={exam}
          currentUserId={resolvedCallerUid}
          currentUserRole={isAdmin ? 'admin' : 'teacher'}
          students={students}
          initialAttempts={attempts}
        />
      )}
    </div>
  );
};
