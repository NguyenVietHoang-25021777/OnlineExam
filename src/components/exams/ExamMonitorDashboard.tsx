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
  WifiOff,
  Maximize2,
  Trophy
} from 'lucide-react';
import { Examination, ExamAttempt, ExamMonitoringEvent, Student } from '../../types';
import { fetchExamAttempts, fetchMonitoringLogs } from '../../services/dbService';
import { ExamLeaderboardModal } from './ExamLeaderboardModal';

interface ExamMonitorDashboardProps {
  exam: Examination;
  students: Student[];
  onBack: () => void;
}

export const ExamMonitorDashboard: React.FC<ExamMonitorDashboardProps> = ({
  exam,
  students,
  onBack
}) => {
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [logs, setLogs] = useState<ExamMonitoringEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAttempt, setSelectedAttempt] = useState<ExamAttempt | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const loadMonitoringData = async () => {
    try {
      const [atts, logList] = await Promise.all([
        fetchExamAttempts(exam.id),
        fetchMonitoringLogs(exam.id)
      ]);
      setAttempts(atts);
      setLogs(logList);
    } catch (err) {
      console.error('Error fetching live monitor data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMonitoringData();
    if (!autoRefresh) return;
    const interval = setInterval(loadMonitoringData, 5000); // 5s live polling
    return () => clearInterval(interval);
  }, [exam.id, autoRefresh]);

  // Statistics
  const stats = useMemo(() => {
    const totalAssignedStudents = exam.classIds.reduce((acc, cid) => {
      const clsStudents = students.filter(s => s.classIds?.includes(cid) || s.classId === cid);
      return acc + clsStudents.length;
    }, 0);

    const activeAttempts = attempts.filter(a => a.status === 'in_progress');
    const submittedAttempts = attempts.filter(a => a.status === 'submitted');
    const timeoutAttempts = attempts.filter(a => a.status === 'timeout');

    // Suspicious attempts (focus loss >= 3 or specific alerts)
    const flaggedAttempts = attempts.filter(a => (a.focusLossCount || 0) >= 3);

    return {
      totalAssigned: totalAssignedStudents,
      active: activeAttempts.length,
      submitted: submittedAttempts.length,
      timeout: timeoutAttempts.length,
      flagged: flaggedAttempts.length
    };
  }, [attempts, exam, students]);

  // Filtered attempts
  const filteredAttempts = useMemo(() => {
    return attempts.filter(a => {
      if (searchTerm) {
        const text = (a.studentName || '').toLowerCase();
        if (!text.includes(searchTerm.toLowerCase())) return false;
      }
      return true;
    });
  }, [attempts, searchTerm]);

  // Get specific logs for an attempt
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
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Quay lại danh sách kỳ thi"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Live Proctoring Dashboard
              </span>
              <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Đang giám sát thời gian thực
              </span>
            </div>
            <h1 className="text-xl font-bold mt-1">{exam.title}</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Môn: {exam.subjectName} | Thời lượng: {exam.durationMinutes} phút | Tổng số câu:{' '}
              {exam.totalQuestions}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowLeaderboard(true)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Bảng xếp hạng</span>
          </button>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
              autoRefresh
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${autoRefresh ? 'animate-spin' : ''}`} />
            <span>Tự động cập nhật (5s)</span>
          </button>
          <button
            onClick={loadMonitoringData}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            Làm mới ngay
          </button>
        </div>
      </div>

      {/* Disclosed Monitoring Policy Note */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">Chính sách minh bạch & liêm chính học thuật SmartExam:</p>
          <p className="text-amber-800 mt-0.5">
            Học sinh được thông báo rõ ràng rằng hệ thống theo dõi trạng thái tab trình duyệt và mất tiêu
            điểm (Focus Loss). Mọi chuyển tab, thu nhỏ cửa sổ hoặc mất kết nối đều được ghi nhận vào nhật ký
            kiểm toán khách quan mà không can thiệp micro hay webcam bảo mật của học sinh.
          </p>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <Users className="w-4 h-4 text-indigo-500" />
            Đang làm bài
          </div>
          <div className="text-2xl font-bold text-indigo-600 mt-2">{stats.active}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Thí sinh đang kết nối</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Đã hoàn thành nộp
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-2">{stats.submitted}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Đã nộp bài hợp lệ</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            Cảnh báo rời màn hình (≥3 lần)
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-2">{stats.flagged}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Cần giáo viên lưu ý</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-amber-500" />
            Tổng sự kiện ghi nhận
          </div>
          <div className="text-2xl font-bold text-slate-700 mt-2">{logs.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Log chuyển tab & tiêu điểm</div>
        </div>
      </div>

      {/* Main Attempts Monitoring Table */}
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
            Tổng cộng: <strong>{filteredAttempts.length}</strong> bài làm được ghi nhận
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Học sinh</th>
                <th className="py-3 px-4">Trạng thái thi</th>
                <th className="py-3 px-4">Tiến độ làm bài</th>
                <th className="py-3 px-4">Cảnh báo rời tab</th>
                <th className="py-3 px-4">Thời gian nộp / Bắt đầu</th>
                <th className="py-3 px-4">Điểm số</th>
                <th className="py-3 px-4 text-right">Chi tiết giám sát</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAttempts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Chưa có học sinh nào bắt đầu làm bài thi này.
                  </td>
                </tr>
              ) : (
                filteredAttempts.map(attempt => {
                  const answeredCount = Object.keys(attempt.answers || {}).length;
                  const totalQ = exam.totalQuestions || 10;
                  const percentProgress = Math.round((answeredCount / totalQ) * 100);
                  const focusLoss = attempt.focusLossCount || 0;

                  return (
                    <tr key={attempt.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {attempt.studentName}
                        <div className="text-[10px] text-slate-400 font-normal">
                          Mã bài: {attempt.id.slice(-8)}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {attempt.status === 'in_progress' ? (
                          <span className="px-2 py-0.5 rounded-full font-bold bg-blue-100 text-blue-700 inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
                            Đang làm bài
                          </span>
                        ) : attempt.status === 'submitted' ? (
                          <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-700">
                            Đã nộp bài
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full font-bold bg-rose-100 text-rose-700">
                            Hết giờ
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-medium text-slate-700">
                            {answeredCount}/{totalQ} câu
                          </span>
                          <span className="text-slate-400">{percentProgress}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-600 rounded-full transition-all"
                            style={{ width: `${percentProgress}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {focusLoss === 0 ? (
                          <span className="px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            0 lần (Tốt)
                          </span>
                        ) : focusLoss <= 2 ? (
                          <span className="px-2 py-0.5 rounded-full font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            {focusLoss} lần (Nhắc nhở)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full font-bold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1 w-max">
                            <AlertTriangle className="w-3 h-3 text-rose-600" />
                            {focusLoss} lần (Nghi vấn)
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-500 text-[11px]">
                        <div>
                          Bắt đầu: {new Date(attempt.startTime).toLocaleTimeString('vi-VN')}
                        </div>
                        {attempt.submitTime && (
                          <div className="text-emerald-600 font-medium">
                            Nộp: {new Date(attempt.submitTime).toLocaleTimeString('vi-VN')}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 font-bold text-slate-800">
                        {attempt.score !== undefined ? (
                          <span className="text-emerald-600">
                            {attempt.score} / {attempt.maxScore || 10} đ
                          </span>
                        ) : (
                          <span className="text-slate-400">Chưa có</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setSelectedAttempt(attempt)}
                          className="px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition-colors inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Nhật ký</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Attempt Event Log Modal */}
      {selectedAttempt && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-400" />
                  Nhật Ký Giám Sát: {selectedAttempt.studentName}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tổng số lần mất tiêu điểm / chuyển tab: {selectedAttempt.focusLossCount || 0}
                </p>
              </div>
              <button
                onClick={() => setSelectedAttempt(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-3">
              {attemptLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                  Không ghi nhận sự kiện vi phạm hoặc rời tab nào trong quá trình làm bài.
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
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-lg"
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
          currentUserId={exam.teacherId || ''}
          currentUserRole="teacher"
          students={students}
          initialAttempts={attempts}
        />
      )}
    </div>
  );
};
