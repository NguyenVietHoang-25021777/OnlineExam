import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Medal,
  Award,
  Clock,
  Search,
  Filter,
  Users,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  X,
  Info,
  Sparkles,
  Loader2,
  AlertTriangle,
  Activity,
  FileText,
  BarChart3,
  History,
} from 'lucide-react';
import {
  ClassRoom,
  ExamAttempt,
  ExamLeaderboardEntry,
  ExamMonitoringEvent,
  Examination,
  LeaderboardVisibilityMode,
  Student,
  UserRole,
} from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  fetchMonitoringLogs,
  subscribeToExamAttempts,
  updateExamLeaderboardSettings,
} from '../../services/dbService';
import {
  canUserAccessExamLeaderboard,
  computeExamLeaderboard,
  formatCompletionTimeClock,
  resolveLeaderboardVisibilityStatus,
} from '../../utils/leaderboardUtils';
import { summarizeClassExamStatistics } from '../../utils/examAttempts';
import { isExamDeadlinePassed, isExamMonitoringClosed } from '../../utils/examDeadline';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { StudentAnswerDisplay } from './StudentAnswerDisplay';

interface ExamLeaderboardViewProps {
  exam: Examination;
  initialAttempts?: ExamAttempt[];
  students?: Student[];
  classes?: ClassRoom[];
  currentStudent?: Student | null;
  currentUserId?: string;
  currentUserRole?: UserRole;
  enrolledClassIds?: string[];
  approvedClassIds?: string[];
  onExamUpdated?: (updates: Partial<Examination>) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ExamLeaderboardView: React.FC<ExamLeaderboardViewProps> = ({
  exam,
  initialAttempts = [],
  students = [],
  classes = [],
  currentStudent = null,
  currentUserId,
  currentUserRole,
  enrolledClassIds = [],
  approvedClassIds = [],
  onExamUpdated,
  showToast,
}) => {
  const { currentUser, profile: userProfile, effectiveRole: authEffectiveRole } = useAuth();
  const [liveAttempts, setLiveAttempts] = useState<ExamAttempt[]>(initialAttempts);
  const [loading, setLoading] = useState<boolean>(initialAttempts.length === 0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'official_rank' | 'score_desc' | 'time_asc'>('official_rank');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(15);

  // Teacher visibility controls state
  const [visibilityMode, setVisibilityMode] = useState<LeaderboardVisibilityMode>(
    exam.leaderboardVisibility ||
      (exam.resultReleaseMode === 'after_exam_ends'
        ? 'after_exam_ends'
        : exam.resultReleaseMode === 'manual_publish'
        ? 'manual_publish'
        : 'immediate')
  );
  const [resultsPublished, setResultsPublished] = useState<boolean>(
    Boolean(exam.resultsPublished)
  );
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

  // Teacher-only attempt answer & focus-loss inspection state
  const [selectedInspectAttempt, setSelectedInspectAttempt] = useState<ExamAttempt | null>(null);
  const [selectedInspectStudentAttempts, setSelectedInspectStudentAttempts] = useState<ExamAttempt[]>([]);
  const [inspectTab, setInspectTab] = useState<'answers' | 'logs'>('answers');
  const [monitoringLogs, setMonitoringLogs] = useState<ExamMonitoringEvent[]>([]);
  const [logsLoadedForExamId, setLogsLoadedForExamId] = useState<string | null>(null);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);

  const effectiveUid = currentUserId || currentUser?.uid || currentStudent?.id || '';
  const effectiveRole: UserRole =
    currentUserRole || authEffectiveRole || userProfile?.role || (currentStudent ? 'student' : 'teacher');
  const isTeacherOrAdmin = effectiveRole === 'teacher' || effectiveRole === 'admin';
  const scopedTeacherId =
    effectiveRole === 'admin' ? undefined : effectiveUid || exam.teacherId || undefined;
  const mergedEnrolledClassIds = useMemo(
    () => Array.from(new Set([...enrolledClassIds, ...approvedClassIds])),
    [enrolledClassIds, approvedClassIds]
  );

  // Keep local state synced if exam prop updates
  useEffect(() => {
    setVisibilityMode(
      exam.leaderboardVisibility ||
        (exam.resultReleaseMode === 'after_exam_ends'
          ? 'after_exam_ends'
          : exam.resultReleaseMode === 'manual_publish'
          ? 'manual_publish'
          : 'immediate')
    );
    setResultsPublished(Boolean(exam.resultsPublished));
  }, [exam.id, exam.leaderboardVisibility, exam.resultReleaseMode, exam.resultsPublished]);

  // Real-time subscription to exam_attempts for this exam
  useEffect(() => {
    if (!exam?.id) return;
    setLoading(true);
    const unsub = subscribeToExamAttempts(
      exam.id,
      atts => {
        setLiveAttempts(atts);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
      {
        isAdmin: effectiveRole === 'admin',
        teacherId: effectiveRole === 'teacher' ? effectiveUid : undefined,
        studentId: effectiveRole === 'student' ? effectiveUid : undefined,
      }
    );
    return () => unsub();
  }, [exam.id, effectiveRole, effectiveUid]);

  // Effective exam object with current visibility settings
  const effectiveExam: Examination = useMemo(
    () => ({
      ...exam,
      leaderboardVisibility: visibilityMode,
      resultsPublished,
    }),
    [exam, visibilityMode, resultsPublished]
  );

  const visibilityStatus = useMemo(
    () => resolveLeaderboardVisibilityStatus(effectiveExam),
    [effectiveExam]
  );

  const accessPermission = useMemo(
    () =>
      canUserAccessExamLeaderboard({
        exam: effectiveExam,
        userUid: effectiveUid,
        userRole: effectiveRole,
        student: currentStudent,
        enrolledClassIds: mergedEnrolledClassIds,
        attempts: liveAttempts,
      }),
    [effectiveExam, effectiveUid, effectiveRole, currentStudent, mergedEnrolledClassIds, liveAttempts]
  );

  // Official ranked entries (deduplicated, excluding in_progress and ungraded)
  const officialEntries: ExamLeaderboardEntry[] = useMemo(
    () => computeExamLeaderboard(effectiveExam, liveAttempts, students, classes),
    [effectiveExam, liveAttempts, students, classes]
  );

  // Teacher-only class statistics (unique students, pass rate, focus-loss summary, attempt lookups)
  const classStats = useMemo(
    () => (isTeacherOrAdmin ? summarizeClassExamStatistics(effectiveExam, liveAttempts, students) : null),
    [isTeacherOrAdmin, effectiveExam, liveAttempts, students]
  );

  const teacherIntegrityMetrics = useMemo(() => {
    type StudentRow = NonNullable<typeof classStats>['studentRows'][number];
    if (!isTeacherOrAdmin || !classStats) {
      return {
        totalFocusLossCount: 0,
        maxSingleFocusLoss: 0,
        attemptById: new Map<string, ExamAttempt>(),
        studentRowByAttemptId: new Map<string, StudentRow>(),
        unsubmittedRows: [] as StudentRow[],
      };
    }

    const attemptById = new Map<string, ExamAttempt>();
    let totalFocusLossCount = 0;
    for (const att of liveAttempts) {
      attemptById.set(att.id, att);
      totalFocusLossCount += Math.max(0, Number(att.focusLossCount || 0));
    }

    const studentRowByAttemptId = new Map<string, StudentRow>();
    let maxSingleFocusLoss = 0;
    const unsubmittedRows: StudentRow[] = [];

    for (const row of classStats.studentRows) {
      if (row.maxFocusLossCount > maxSingleFocusLoss) {
        maxSingleFocusLoss = row.maxFocusLossCount;
      }
      for (const att of row.attempts) {
        studentRowByAttemptId.set(att.id, row);
      }
      if (row.completedAttemptsCount === 0 && row.attempts.length > 0) {
        unsubmittedRows.push(row);
      }
    }

    return {
      totalFocusLossCount,
      maxSingleFocusLoss,
      attemptById,
      studentRowByAttemptId,
      unsubmittedRows,
    };
  }, [isTeacherOrAdmin, classStats, liveAttempts]);

  // Reset cached logs when switching exams
  useEffect(() => {
    setSelectedInspectAttempt(null);
    setSelectedInspectStudentAttempts([]);
    setMonitoringLogs([]);
    setLogsLoadedForExamId(null);
  }, [exam.id]);

  const ensureMonitoringLogsLoaded = async () => {
    if (!isTeacherOrAdmin || !exam?.id) return;
    if (logsLoadedForExamId === exam.id || isLoadingLogs) return;
    setIsLoadingLogs(true);
    try {
      const logs = await fetchMonitoringLogs(exam.id, scopedTeacherId);
      setMonitoringLogs(logs);
      setLogsLoadedForExamId(exam.id);
    } catch (err) {
      console.warn('Could not load monitoring logs for exam results:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleOpenAttemptInspect = (
    primaryAttempt: ExamAttempt | undefined,
    allStudentAttempts: ExamAttempt[],
    initialTab: 'answers' | 'logs' = 'answers'
  ) => {
    if (!isTeacherOrAdmin || !primaryAttempt) return;
    setInspectTab(initialTab);
    setSelectedInspectAttempt(primaryAttempt);
    setSelectedInspectStudentAttempts(
      allStudentAttempts.length > 0 ? allStudentAttempts : [primaryAttempt]
    );
    void ensureMonitoringLogsLoaded();
  };

  const inspectedAttemptLogs = useMemo(() => {
    if (!selectedInspectAttempt) return [];
    return monitoringLogs
      .filter(l => l.attemptId === selectedInspectAttempt.id)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [monitoringLogs, selectedInspectAttempt]);

  const formatMonitoringEventLabel = (type: string) => {
    switch (type) {
      case 'tab_hidden':
        return { label: 'Rời tab trình duyệt', color: 'text-rose-700 bg-rose-50 border-rose-200' };
      case 'tab_visible':
        return { label: 'Quay lại tab', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
      case 'window_blur':
        return { label: 'Mất tiêu điểm cửa sổ', color: 'text-amber-700 bg-amber-50 border-amber-200' };
      case 'window_focus':
        return { label: 'Lấy lại tiêu điểm', color: 'text-blue-700 bg-blue-50 border-blue-200' };
      case 'offline':
        return { label: 'Mất kết nối Internet', color: 'text-purple-700 bg-purple-50 border-purple-200' };
      case 'online':
        return { label: 'Có kết nối trở lại', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' };
      case 'fullscreen_exit':
        return { label: 'Thoát toàn màn hình', color: 'text-rose-700 bg-rose-50 border-rose-200' };
      case 'page_reload':
        return { label: 'Tải lại trang (F5)', color: 'text-orange-700 bg-orange-50 border-orange-200' };
      default:
        return { label: type, color: 'text-slate-700 bg-slate-50 border-slate-200' };
    }
  };

  // Find current logged-in student's entry
  const myEntry = useMemo(() => {
    if (isTeacherOrAdmin) return null;
    return (
      officialEntries.find(
        e =>
          e.studentUid === effectiveUid ||
          e.studentId === effectiveUid ||
          (currentStudent?.id &&
            (e.studentId === currentStudent.id || e.studentUid === currentStudent.id))
      ) || null
    );
  }, [officialEntries, isTeacherOrAdmin, effectiveUid, currentStudent]);

  // Available classes for filter dropdown
  const availableClasses = useMemo(() => {
    const classMap = new Map<string, string>();
    const examClassIds = exam.classIds || (exam.classId ? [exam.classId] : []);
    examClassIds.forEach(cid => {
      const cls = classes.find(c => c.id === cid);
      if (cls) classMap.set(cls.id, cls.name);
    });
    officialEntries.forEach(e => {
      if (e.classId && e.className) {
        classMap.set(e.classId, e.className);
      }
    });
    return Array.from(classMap.entries()).map(([id, name]) => ({ id, name }));
  }, [exam, classes, officialEntries]);

  // Filtered and sorted entries for table display
  const filteredEntries = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = officialEntries.filter(entry => {
      if (classFilter !== 'all' && entry.classId !== classFilter) return false;
      if (q) {
        const matchName = (entry.studentName || '').toLowerCase().includes(q);
        const matchCode = (entry.studentCode || '').toLowerCase().includes(q);
        const matchClass = (entry.className || '').toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchClass) return false;
      }
      return true;
    });

    if (sortBy === 'time_asc') {
      return [...list].sort((a, b) => {
        if (a.completionTimeSeconds !== b.completionTimeSeconds) {
          return a.completionTimeSeconds - b.completionTimeSeconds;
        }
        return a.rank - b.rank;
      });
    }

    // Both 'official_rank' and 'score_desc' preserve official ranking order
    return list;
  }, [officialEntries, classFilter, searchQuery, sortBy]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, classFilter, sortBy, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const paginatedEntries = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredEntries.slice(start, start + pageSize);
  }, [filteredEntries, currentPage, pageSize]);

  // Top 3 podium from official entries (or class-filtered official entries)
  const topThreeEntries = useMemo(() => {
    const base =
      classFilter === 'all'
        ? officialEntries
        : officialEntries.filter(e => e.classId === classFilter);
    return base.slice(0, 3);
  }, [officialEntries, classFilter]);

  const handleUpdateVisibility = async (
    nextMode: LeaderboardVisibilityMode,
    nextPublished: boolean
  ) => {
    if (!isTeacherOrAdmin) return;
    setIsSavingSettings(true);
    try {
      await updateExamLeaderboardSettings(exam.id, {
        leaderboardVisibility: nextMode,
        resultsPublished: nextPublished,
      });
      setVisibilityMode(nextMode);
      setResultsPublished(nextPublished);
      onExamUpdated?.({
        leaderboardVisibility: nextMode,
        resultsPublished: nextPublished,
      });
      showToast?.('Đã cập nhật cấu hình hiển thị Bảng xếp hạng kỳ thi.', 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể lưu cấu hình bảng xếp hạng.', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Student blocked / pending publication state
  if (!isTeacherOrAdmin && !accessPermission.allowed) {
    return (
      <div className="bg-white rounded-3xl border border-amber-200 p-8 text-center shadow-sm space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <div className="max-w-lg mx-auto space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
            {visibilityStatus.statusLabel}
          </span>
          <h3 className="text-lg font-bold text-slate-900">
            Bảng Xếp Hạng Chưa Được Công Bố
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {accessPermission.reason || visibilityStatus.reasonMessage}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Teacher Visibility & Publication Control Bar */}
      {isTeacherOrAdmin && (
        <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                <span>Cấu hình Công bố Bảng xếp hạng (Quyền Giáo viên)</span>
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  visibilityStatus.isVisibleToStudents
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                }`}
              >
                {visibilityStatus.isVisibleToStudents
                  ? 'Học sinh đang xem được BXH'
                  : 'Đang ẩn với học sinh'}
              </span>
            </div>
            <p className="text-xs text-slate-300">{visibilityStatus.reasonMessage}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={visibilityMode}
              disabled={isSavingSettings}
              onChange={e =>
                handleUpdateVisibility(
                  e.target.value as LeaderboardVisibilityMode,
                  e.target.value === 'immediate' ? true : resultsPublished
                )
              }
              className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="immediate">1. Hiển thị ngay sau khi nộp bài</option>
              <option value="after_exam_ends">2. Hiển thị sau khi kết thúc kỳ thi</option>
              <option value="manual_publish">3. Chỉ hiển thị khi Giáo viên công bố</option>
            </select>

            <button
              type="button"
              disabled={isSavingSettings}
              onClick={() => handleUpdateVisibility(visibilityMode, !resultsPublished)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                resultsPublished
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
              }`}
            >
              {isSavingSettings ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : resultsPublished ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>
                {resultsPublished ? 'Thu hồi công bố thủ công' : 'Công bố BXH ngay'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Teacher-only Summary Statistics & Integrity Strip */}
      {isTeacherOrAdmin && classStats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>HS đã nộp bài</span>
            </div>
            <div className="text-2xl font-black text-slate-900 mt-1.5 tabular-nums">
              {classStats.uniqueSubmittedStudentsCount}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Tổng {classStats.totalCompletedAttemptsCount} lượt nộp hợp lệ
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-indigo-600" />
              <span>Điểm TB lớp</span>
            </div>
            <div className="text-2xl font-black text-indigo-700 mt-1.5 tabular-nums">
              {classStats.classAverageOfficialScore !== null
                ? `${classStats.classAverageOfficialScore} / ${exam.totalPoints || 10}`
                : '--'}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {classStats.passRate !== null
                ? `Tỷ lệ đạt: ${classStats.passRate}% (${classStats.passCount}/${classStats.uniqueSubmittedStudentsCount} HS)`
                : 'Chưa có bài chấm'}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
            <div className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-amber-600" />
              <span>Tổng lượt rời tab</span>
            </div>
            <div className="text-2xl font-black text-amber-700 mt-1.5 tabular-nums">
              {teacherIntegrityMetrics.totalFocusLossCount}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Cao nhất: {teacherIntegrityMetrics.maxSingleFocusLoss} lần / HS
            </p>
          </div>

          <div
            className={`rounded-2xl border p-4 shadow-xs ${
              classStats.uniqueFlaggedStudentsCount > 0
                ? 'bg-rose-50/70 border-rose-200'
                : 'bg-white border-slate-200/80'
            }`}
          >
            <div className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <AlertTriangle
                className={`w-4 h-4 ${
                  classStats.uniqueFlaggedStudentsCount > 0 ? 'text-rose-600' : 'text-slate-400'
                }`}
              />
              <span>HS rời tab nhiều (≥3)</span>
            </div>
            <div
              className={`text-2xl font-black mt-1.5 tabular-nums ${
                classStats.uniqueFlaggedStudentsCount > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {classStats.uniqueFlaggedStudentsCount} HS
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Bấm &quot;Xem bài làm&quot; ở bảng để xem đáp án &amp; nhật ký
            </p>
          </div>
        </div>
      )}

      {/* Logged-in Student Personal Rank Highlight Card */}
      {myEntry && (
        <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 rounded-2xl p-5 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex flex-col items-center justify-center shrink-0">
              <span className="text-[10px] uppercase font-bold text-indigo-100">Hạng</span>
              <span className="text-xl font-black text-amber-300">#{myEntry.rank}</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white">
                  Thứ hạng của bạn
                </span>
                <span className="text-xs text-indigo-100">{myEntry.className}</span>
              </div>
              <h4 className="text-lg font-bold mt-0.5">{myEntry.studentName}</h4>
              <p className="text-xs text-indigo-100">
                Xếp hạng <strong>#{myEntry.rank}</strong> trên tổng số{' '}
                <strong>{officialEntries.length}</strong> thí sinh đã hoàn thành bài thi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-4 py-2.5 rounded-xl bg-white/15 border border-white/20 text-center">
              <p className="text-[11px] text-indigo-100">Điểm số</p>
              <p className="text-xl font-black text-white">
                {myEntry.score} / {myEntry.maxScore}
              </p>
            </div>
            <div className="px-4 py-2.5 rounded-xl bg-white/15 border border-white/20 text-center">
              <p className="text-[11px] text-indigo-100">Thời gian làm bài</p>
              <p className="text-base font-bold text-amber-300 font-mono">
                {myEntry.formattedCompletionTime}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top 3 Podium Section */}
      {topThreeEntries.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThreeEntries.map((item, idx) => {
            const isFirst = idx === 0;
            const isSecond = idx === 1;
            const isCurrentStudent =
              item.studentUid === effectiveUid ||
              item.studentId === effectiveUid ||
              (currentStudent?.id && item.studentId === currentStudent.id);

            const cardStyle = isFirst
              ? 'bg-gradient-to-br from-amber-50 via-yellow-50/70 to-white border-amber-300 ring-1 ring-amber-200'
              : isSecond
              ? 'bg-gradient-to-br from-slate-100/90 via-slate-50 to-white border-slate-300'
              : 'bg-gradient-to-br from-orange-50/80 via-amber-50/30 to-white border-orange-200';

            const badgeStyle = isFirst
              ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
              : isSecond
              ? 'bg-slate-600 text-white'
              : 'bg-orange-600 text-white';

            return (
              <div
                key={item.attemptId}
                className={`relative rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 transition-all ${cardStyle} ${
                  isCurrentStudent ? 'ring-2 ring-blue-600' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl font-black text-sm flex items-center justify-center shrink-0 ${badgeStyle}`}
                    >
                      #{item.rank}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-bold text-slate-900 truncate">
                          {item.studentName}
                        </h4>
                        {isCurrentStudent && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-blue-600 text-white shrink-0">
                            Bạn
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {item.className} • <span className="font-mono">{item.studentCode}</span>
                      </p>
                    </div>
                  </div>

                  {isFirst ? (
                    <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
                  ) : (
                    <Medal
                      className={`w-6 h-6 shrink-0 ${
                        isSecond ? 'text-slate-500' : 'text-orange-500'
                      }`}
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200/70 text-xs">
                  <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/60">
                    <span className="text-[11px] text-slate-500 block">Điểm đạt được</span>
                    <span className="text-base font-black text-indigo-700">
                      {item.score} / {item.maxScore} đ
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200/60">
                    <span className="text-[11px] text-slate-500 block">Thời gian hoàn thành</span>
                    <span className="text-sm font-bold text-slate-800 font-mono flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      {item.formattedCompletionTime}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Search, Class Filter, and Sort Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Tìm học sinh theo họ tên, mã học sinh, lớp..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {availableClasses.length > 1 && (
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={classFilter}
                onChange={e => setClassFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700"
              >
                <option value="all">Tất cả lớp ({officialEntries.length} HS)</option>
                {availableClasses.map(c => (
                  <option key={c.id} value={c.id}>
                    Lớp {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-700"
            >
              <option value="official_rank">
                Xếp hạng chuẩn (Điểm cao → Thời gian nhanh → Nộp sớm)
              </option>
              <option value="time_asc">Ưu tiên thời gian làm bài nhanh nhất</option>
            </select>
          </div>

          <span className="px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold border border-indigo-100">
            Tổng số thí sinh hợp lệ: {officialEntries.length}
          </span>
        </div>
      </div>

      {/* Ranking Tie-breaker Rule Notice */}
      <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>
            <strong>Quy tắc xếp hạng chính thức:</strong> 1. Điểm số cao hơn xếp trên • 2. Nếu bằng điểm, thời gian làm bài ngắn hơn xếp trên • 3. Nếu vẫn bằng nhau, nộp bài sớm hơn xếp trên (trùng hoàn toàn sẽ đồng hạng).
          </span>
        </div>
        <span className="text-emerald-700 font-semibold flex items-center gap-1">
          <Sparkles className="w-3 h-3" />
          Tự động cập nhật thời gian thực
        </span>
      </div>

      {/* Main Leaderboard Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-600">
              Đang tổng hợp bảng xếp hạng kỳ thi...
            </p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Award className="w-12 h-12 text-slate-300 mx-auto" />
            <h4 className="text-sm font-bold text-slate-700">
              {officialEntries.length === 0
                ? 'Chưa có thí sinh nào hoàn thành và có điểm chính thức'
                : 'Không tìm thấy thí sinh nào khớp với bộ lọc'}
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Các bài thi đang làm dở hoặc chưa được chấm điểm sẽ không được tính vào bảng xếp hạng chính thức.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4 text-center w-20">Hạng</th>
                  <th className="py-3.5 px-4">Thí sinh</th>
                  <th className="py-3.5 px-4">Lớp</th>
                  <th className="py-3.5 px-4 text-center">Điểm số</th>
                  <th className="py-3.5 px-4 text-center">Thời gian hoàn thành</th>
                  <th className="py-3.5 px-4">Thời điểm nộp bài</th>
                  <th className="py-3.5 px-4 text-center">Trạng thái</th>
                  {isTeacherOrAdmin && (
                    <>
                      <th className="py-3.5 px-4 text-center">Rời tab</th>
                      <th className="py-3.5 px-4 text-right">Bài làm &amp; Đáp án</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {paginatedEntries.map(entry => {
                  const isCurrentUser =
                    entry.studentUid === effectiveUid ||
                    entry.studentId === effectiveUid ||
                    (currentStudent?.id && entry.studentId === currentStudent.id);

                  const initials = (entry.studentName || 'H')
                    .trim()
                    .charAt(0)
                    .toUpperCase();

                  const rawAttempt = isTeacherOrAdmin
                    ? teacherIntegrityMetrics.attemptById.get(entry.attemptId)
                    : undefined;
                  const studentRow = isTeacherOrAdmin
                    ? teacherIntegrityMetrics.studentRowByAttemptId.get(entry.attemptId)
                    : undefined;
                  const focusLossCount = Math.max(0, Number(rawAttempt?.focusLossCount || 0));
                  const maxFocusLoss = Math.max(
                    focusLossCount,
                    Number(studentRow?.maxFocusLossCount || 0)
                  );

                  return (
                    <tr
                      key={entry.attemptId}
                      className={`transition ${
                        isCurrentUser
                          ? 'bg-blue-50/80 hover:bg-blue-100/60 font-semibold'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Rank Column */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-xl font-black text-xs ${
                              entry.rank === 1
                                ? 'bg-amber-500 text-white shadow-xs'
                                : entry.rank === 2
                                ? 'bg-slate-600 text-white'
                                : entry.rank === 3
                                ? 'bg-orange-500 text-white'
                                : isCurrentUser
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            #{entry.rank}
                          </span>
                          {entry.isTied && (
                            <span className="text-[10px] font-bold text-amber-700 mt-0.5">
                              Đồng hạng
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Student Name + Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {entry.avatarUrl ? (
                            <img
                              src={entry.avatarUrl}
                              alt={entry.studentName}
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                                isCurrentUser
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-indigo-100 text-indigo-700'
                              }`}
                            >
                              {initials}
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900">
                                {entry.studentName}
                              </span>
                              {isCurrentUser && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-600 text-white">
                                  Bạn
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              Mã HS: {entry.studentCode}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Class */}
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                          {entry.className}
                        </span>
                      </td>

                      {/* Score */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center px-3 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 font-black text-sm">
                          {entry.score} / {entry.maxScore}
                        </span>
                      </td>

                      {/* Completion Time */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className="font-mono font-bold text-slate-800 flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            {entry.formattedCompletionTime}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            ({formatCompletionTimeClock(entry.completionTimeSeconds)})
                          </span>
                        </div>
                      </td>

                      {/* Submit Timestamp */}
                      <td className="py-3.5 px-4 text-xs text-slate-500">
                        {new Date(entry.submitTime).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </td>

                      {/* Submission Status */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            entry.status === 'timeout'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            {entry.status === 'timeout'
                              ? 'Hết giờ (Đã chấm)'
                              : 'Đã chấm điểm'}
                          </span>
                        </span>
                      </td>

                      {/* Teacher-only Focus-Loss Count & Detailed Answer Inspection */}
                      {isTeacherOrAdmin && (
                        <>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex flex-col items-center gap-0.5">
                              {focusLossCount === 0 ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums whitespace-nowrap">
                                  0 lần (Tốt)
                                </span>
                              ) : focusLossCount <= 2 ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums whitespace-nowrap">
                                  {focusLossCount} lần
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 tabular-nums whitespace-nowrap">
                                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                  {focusLossCount} lần
                                </span>
                              )}
                              {maxFocusLoss > focusLossCount && (
                                <span className="text-[10px] text-rose-600 font-semibold tabular-nums">
                                  (Cao nhất: {maxFocusLoss})
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            {rawAttempt ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenAttemptInspect(
                                    rawAttempt,
                                    studentRow?.attemptsNewestFirst || [rawAttempt],
                                    'answers'
                                  )
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span>Xem bài làm</span>
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">--</span>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {filteredEntries.length > pageSize && (
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-slate-600">
              Hiển thị{' '}
              <strong>
                {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, filteredEntries.length)}
              </strong>{' '}
              trên tổng số <strong>{filteredEntries.length}</strong> thí sinh
            </div>

            <div className="flex items-center gap-2">
              <select
                value={pageSize}
                onChange={e => setPageSize(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
              >
                <option value={10}>10 / trang</option>
                <option value={15}>15 / trang</option>
                <option value={30}>30 / trang</option>
                <option value={50}>50 / trang</option>
              </select>

              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-slate-700 px-2">
                Trang {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Teacher-only Section for Students With Incomplete / Unsubmitted Attempts (e.g. expired mid-exam) */}
      {isTeacherOrAdmin && teacherIntegrityMetrics.unsubmittedRows.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 bg-amber-50/80 border-b border-amber-200 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Học sinh đã vào làm nhưng chưa nộp bài ({teacherIntegrityMetrics.unsubmittedRows.length} HS)
              </span>
            </div>
            <span className="text-[11px] text-amber-800">
              Không tính vào bảng xếp hạng nhưng vẫn lưu lượt rời tab và đáp án đã chọn
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {teacherIntegrityMetrics.unsubmittedRows.map(row => {
              const targetAtt = row.inProgressAttempt || row.attemptsNewestFirst[0];
              if (!targetAtt) return null;
              const answeredCnt = Object.keys(targetAtt.answers || {}).length;
              return (
                <div
                  key={row.canonicalStudentId}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-slate-50"
                >
                  <div>
                    <div className="font-bold text-slate-900">{row.studentName}</div>
                    <div className="text-[11px] text-slate-500">
                      Đã trả lời {answeredCnt}/{exam.totalQuestions || exam.questions?.length || 0} câu • Bắt đầu:{' '}
                      {new Date(targetAtt.startTime).toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                        row.maxFocusLossCount >= 3
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : row.maxFocusLossCount > 0
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      Rời tab: {row.maxFocusLossCount} lần
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenAttemptInspect(targetAtt, row.attemptsNewestFirst, 'answers')
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Xem đáp án &amp; rời tab</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Teacher-only Detailed Student Answer & Focus-Loss Inspection Sub-Modal */}
      {isTeacherOrAdmin && selectedInspectAttempt && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h3 className="font-bold text-base flex items-center gap-2 truncate">
                  <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="truncate">
                    {selectedInspectAttempt.studentName} — Lượt #{selectedInspectAttempt.attemptNumber || 1}
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                  Điểm:{' '}
                  {typeof selectedInspectAttempt.score === 'number'
                    ? `${selectedInspectAttempt.score} / ${selectedInspectAttempt.maxScore || exam.totalPoints || 10}`
                    : 'Chưa chấm'}{' '}
                  • Rời tab: {selectedInspectAttempt.focusLossCount || 0} lần
                  {selectedInspectAttempt.submitTime
                    ? ` • Nộp lúc: ${new Date(selectedInspectAttempt.submitTime).toLocaleString('vi-VN')}`
                    : ' • Chưa nộp bài'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInspectAttempt(null)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Attempt Switcher if Student Has Multiple Attempts */}
            {selectedInspectStudentAttempts.length > 1 && (
              <div className="px-6 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center gap-2 flex-wrap text-xs">
                <span className="font-bold text-slate-600 inline-flex items-center gap-1">
                  <History className="w-3.5 h-3.5 text-indigo-600" />
                  Chọn lượt làm bài:
                </span>
                {selectedInspectStudentAttempts.map(att => {
                  const isSelected = att.id === selectedInspectAttempt.id;
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => setSelectedInspectAttempt(att)}
                      className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer tabular-nums ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Lượt #{att.attemptNumber || 1} ({typeof att.score === 'number' ? `${att.score}đ` : 'Chưa nộp'} • {att.focusLossCount || 0} rời tab)
                    </button>
                  );
                })}
              </div>
            )}

            {/* Sub-Modal Tabs */}
            <div className="px-6 pt-2 border-b border-slate-200 flex items-center gap-2 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => setInspectTab('answers')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  inspectTab === 'answers'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Chi tiết đáp án học sinh chọn ({Object.keys(selectedInspectAttempt.answers || {}).length} câu)
              </button>
              <button
                type="button"
                onClick={() => {
                  setInspectTab('logs');
                  void ensureMonitoringLogsLoaded();
                }}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  inspectTab === 'logs'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Nhật ký rời tab &amp; giám sát ({inspectedAttemptLogs.length})
              </button>
            </div>

            {/* Sub-Modal Body */}
            <div className="p-6 flex-1 overflow-y-auto space-y-3">
              {inspectTab === 'answers' ? (
                <>
                  <div className="grid grid-cols-3 gap-2.5 text-center text-xs tabular-nums">
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-emerald-700 font-semibold">Câu đúng</div>
                      <div className="text-lg font-black text-emerald-700">
                        {selectedInspectAttempt.correctCount ?? '--'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                      <div className="text-rose-700 font-semibold">Câu sai</div>
                      <div className="text-lg font-black text-rose-700">
                        {selectedInspectAttempt.wrongCount ?? '--'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-200">
                      <div className="text-slate-600 font-semibold">Chưa trả lời</div>
                      <div className="text-lg font-black text-slate-700">
                        {selectedInspectAttempt.unansweredCount ?? '--'}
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
                        const rawAns = selectedInspectAttempt.answers?.[q.id];
                        const gradingRes =
                          selectedInspectAttempt.gradingResults?.[q.id] ||
                          selectedInspectAttempt.questionGradingResults?.find(
                            r => r.questionId === q.id
                          );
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
                                  className={`font-bold tabular-nums ${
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
                            <div className="bg-white/95 px-3 py-2 rounded-lg border border-slate-200/80 text-xs">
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
              ) : isLoadingLogs ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto mb-2" />
                  Đang tải nhật ký rời tab &amp; giám sát...
                </div>
              ) : inspectedAttemptLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 space-y-1.5">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="font-semibold text-slate-700">
                    {(selectedInspectAttempt.focusLossCount || 0) > 0
                      ? `Ghi nhận ${selectedInspectAttempt.focusLossCount} lượt rời tab (không có nhật ký chi tiết theo mốc thời gian).`
                      : 'Không ghi nhận sự kiện vi phạm hoặc rời tab nào trong lượt làm bài này.'}
                  </p>
                </div>
              ) : (
                inspectedAttemptLogs.map(log => {
                  const badge = formatMonitoringEventLabel(log.eventType);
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
                      <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                        {new Date(log.timestamp).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedInspectAttempt(null)}
                className="px-4 py-1.5 text-xs font-bold text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-lg cursor-pointer"
              >
                Đóng chi tiết
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ExamLeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: Examination | null;
  initialAttempts?: ExamAttempt[];
  students?: Student[];
  classes?: ClassRoom[];
  currentStudent?: Student | null;
  currentUserId?: string;
  currentUserRole?: UserRole;
  enrolledClassIds?: string[];
  approvedClassIds?: string[];
  onExamUpdated?: (updates: Partial<Examination>) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ExamLeaderboardModal: React.FC<ExamLeaderboardModalProps> = ({
  isOpen,
  onClose,
  exam,
  initialAttempts = [],
  students = [],
  classes = [],
  currentStudent = null,
  currentUserId,
  currentUserRole,
  enrolledClassIds = [],
  approvedClassIds = [],
  onExamUpdated,
  showToast,
}) => {
  if (!isOpen || !exam) return null;

  const isTeacherModal =
    currentUserRole === 'teacher' || currentUserRole === 'admin';
  const isExamExpired = isExamDeadlinePassed(exam);
  const isMonitoringClosed = isExamMonitoringClosed(exam);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-50 rounded-3xl max-w-6xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
              {isTeacherModal ? <BarChart3 className="w-6 h-6" /> : <Trophy className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold">
                  {isTeacherModal
                    ? `Kết Quả, Thống Kê & Bảng Xếp Hạng: ${exam.title}`
                    : `Bảng Xếp Hạng Điểm Thi: ${exam.title}`}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                  {exam.subjectName}
                </span>
                {isTeacherModal && isMonitoringClosed && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/25 text-rose-200 border border-rose-400/30">
                    <Lock className="w-3 h-3" />
                    {isExamExpired ? 'Đã hết hạn · Đã đóng giám sát' : 'Đã đóng giám sát'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Thang điểm {exam.totalPoints || 10} • Thời lượng {exam.durationMinutes} phút
                {isTeacherModal
                  ? ' • Bao gồm điểm số, thống kê lượt rời tab và chi tiết đáp án từng học sinh'
                  : ' • Xếp hạng tự động từ kết quả chấm chuẩn'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          <ExamLeaderboardView
            exam={exam}
            initialAttempts={initialAttempts}
            students={students}
            classes={classes}
            currentStudent={currentStudent}
            currentUserId={currentUserId}
            currentUserRole={currentUserRole}
            enrolledClassIds={enrolledClassIds}
            approvedClassIds={approvedClassIds}
            onExamUpdated={onExamUpdated}
            showToast={showToast}
          />
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
          >
            {isTeacherModal ? 'Đóng Kết quả & Thống kê' : 'Đóng Bảng xếp hạng'}
          </button>
        </div>
      </div>
    </div>
  );
};
