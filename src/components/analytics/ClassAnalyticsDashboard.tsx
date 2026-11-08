import React, { useState, useMemo } from 'react';
import {
  Brain,
  Sparkles,
  Users,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Target,
  CheckCircle2,
  Download,
  RefreshCw,
  Info,
  FileCheck,
  Clock,
  ShieldAlert,
  BarChart2
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';
import {
  StudentTopicStat,
  StudentWeakness,
  Student,
  ClassRoom,
  Subject,
  Topic,
  Examination,
  Assignment,
  ExamAttempt,
  HomeworkSubmission,
  ClassJoinRequest,
  Question,
  PersonalizedPracticeSet
} from '../../types';
import {
  computeRealAnalytics,
  EMPTY_GRADED_RESULTS_MESSAGE,
  TOPIC_TAGS_UNAVAILABLE_MESSAGE
} from '../../utils/analyticsEngine';

interface ClassAnalyticsDashboardProps {
  students: Student[];
  classes: ClassRoom[];
  subjects: Subject[];
  topics: Topic[];
  examinations: Examination[];
  assignments?: Assignment[];
  examAttempts?: ExamAttempt[];
  homeworkSubmissions?: HomeworkSubmission[];
  joinRequests?: ClassJoinRequest[];
  topicStats: StudentTopicStat[];
  weaknesses: StudentWeakness[];
  practiceSets: PersonalizedPracticeSet[];
  questionBank: Question[];
  viewerRole?: 'teacher' | 'admin' | 'student';
  viewerUserId?: string;
  onRefreshData?: () => Promise<void>;
  onGeneratePractice: (weakness: StudentWeakness) => void;
  onAssignPractice: (practiceId: string) => Promise<void>;
  onRequestGeminiAnalysis: (
    student: Student,
    scopedContext?: { classId?: string; subjectId?: string }
  ) => void;
  onSeedAnalytics?: () => void;
  isSeeding?: boolean;
}

export const ClassAnalyticsDashboard: React.FC<ClassAnalyticsDashboardProps> = ({
  students,
  classes,
  subjects,
  topics,
  examinations,
  assignments = [],
  examAttempts = [],
  homeworkSubmissions = [],
  joinRequests = [],
  practiceSets,
  questionBank,
  viewerRole = 'teacher',
  viewerUserId,
  onRefreshData,
  onGeneratePractice,
  onAssignPractice,
  onRequestGeminiAnalysis
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<
    'overview' | 'difficult_topics' | 'support_needed' | 'practices'
  >('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filter available subjects & exams based on selected class so teachers see relevant options
  const availableSubjects = useMemo(() => {
    if (selectedClassId === 'all') return subjects;
    const cls = classes.find(c => c.id === selectedClassId);
    if (!cls) return subjects;
    const classSubIds = new Set<string>(cls.subjectIds || []);
    examinations.forEach(e => {
      if (e.classId === selectedClassId || e.classIds?.includes(selectedClassId)) {
        if (e.subjectId) classSubIds.add(e.subjectId);
      }
    });
    assignments.forEach(a => {
      if (a.classId === selectedClassId || a.classIds?.includes(selectedClassId)) {
        if (a.subjectId) classSubIds.add(a.subjectId);
      }
    });
    if (classSubIds.size === 0) return subjects;
    return subjects.filter(s => classSubIds.has(s.id));
  }, [subjects, classes, examinations, assignments, selectedClassId]);

  const availableExams = useMemo(() => {
    return examinations.filter(e => {
      if (e.status === 'draft') return false;
      const matchClass =
        selectedClassId === 'all' ||
        e.classId === selectedClassId ||
        e.classIds?.includes(selectedClassId);
      const matchSubject = selectedSubjectId === 'all' || e.subjectId === selectedSubjectId;
      return matchClass && matchSubject;
    });
  }, [examinations, selectedClassId, selectedSubjectId]);

  const availableTopics = useMemo(() => {
    if (selectedSubjectId === 'all') return topics;
    return topics.filter(t => t.subjectId === selectedSubjectId);
  }, [topics, selectedSubjectId]);

  // Compute 100% real-data analytics scoped to selectedClassId + selectedSubjectId + selectedExamId + dateRange
  const analytics = useMemo(() => {
    return computeRealAnalytics({
      classes,
      students,
      subjects,
      topics,
      questions: questionBank,
      examinations,
      assignments,
      examAttempts,
      homeworkSubmissions,
      joinRequests,
      selectedClassId,
      selectedSubjectId,
      selectedTopicId,
      selectedExamId,
      dateRange,
      viewerRole,
      viewerUserId
    });
  }, [
    classes,
    students,
    subjects,
    topics,
    questionBank,
    examinations,
    assignments,
    examAttempts,
    homeworkSubmissions,
    joinRequests,
    selectedClassId,
    selectedSubjectId,
    selectedTopicId,
    selectedExamId,
    dateRange,
    viewerRole,
    viewerUserId
  ]);

  const { scopeMetadata } = analytics;

  const scopedPracticeSets = useMemo(() => {
    const enrolledIds = new Set(
      analytics.enrolledStudents.flatMap(s => [s.id, ...(s.userId ? [s.userId] : [])])
    );
    return practiceSets.filter(p => {
      const matchStudent = enrolledIds.has(p.studentId);
      const matchSubject = selectedSubjectId === 'all' || p.subjectId === selectedSubjectId;
      return matchStudent && matchSubject;
    });
  }, [practiceSets, analytics.enrolledStudents, selectedSubjectId]);

  const handleManualRefresh = async () => {
    if (!onRefreshData) return;
    setIsRefreshing(true);
    try {
      await onRefreshData();
    } finally {
      setIsRefreshing(false);
    }
  };

  // CSV Export functionality using strictly real computed student performance
  const handleExportCSV = () => {
    if (!analytics.hasGradedResults) return;

    const headers = [
      'Mã Học Sinh',
      'Tên Học Sinh',
      'Lớp Học',
      'Môn Học Lọc',
      'Số Đề Thi Đã Chấm',
      'Số BTVN Đã Chấm',
      'Điểm Trung Bình (Hệ 10)',
      'Xu Hướng',
      'Cần Hỗ Trợ',
      'Chứng Cứ Dữ Liệu'
    ];
    const rows = analytics.studentPerformanceList.map(sp => [
      sp.student.studentCode || sp.student.id,
      `"${sp.student.fullName}"`,
      `"${sp.classNames.join('; ') || scopeMetadata.selectedClassName}"`,
      `"${scopeMetadata.selectedSubjectName}"`,
      sp.gradedExamCount,
      sp.gradedHomeworkCount,
      sp.averageScore !== null ? sp.averageScore.toFixed(2) : 'Chưa có điểm',
      `"${
        sp.trend === 'improving'
          ? 'Tiến bộ'
          : sp.trend === 'declining'
          ? 'Giảm sút'
          : sp.trend === 'stable'
          ? 'Ổn định'
          : 'Chưa đủ dữ liệu'
      }"`,
      sp.needsSupport ? 'Có' : 'Không',
      `"${sp.supportReasons.join(' | ')}"`
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `SmartExam_PhanTichThucTe_${selectedClassId}_${selectedSubjectId}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-slate-900 text-white relative overflow-hidden shadow-xl border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Brain className="w-3.5 h-3.5 text-indigo-400" />
              <span>SmartExam Real-Time Analytics & Evidence-Backed Diagnosis</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Phân Tích Năng Lực Lớp Học & Chẩn Đoán Dựa Trên Dữ Liệu Thực Tế
            </h2>
            <p className="text-xs md:text-sm text-slate-400 max-w-2xl">
              Toàn bộ chỉ số điểm trung bình, phổ điểm, câu hỏi sai nhiều và chẩn đoán sư phạm được tính toán trực tiếp từ kết quả bài kiểm tra và bài tập đã chấm điểm của lớp học và môn học đã chọn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onRefreshData && (
              <button
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Đang đồng bộ...' : 'Làm mới dữ liệu'}</span>
              </button>
            )}

            <button
              onClick={handleExportCSV}
              disabled={!analytics.hasGradedResults}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-white text-slate-900 hover:bg-slate-100 transition shadow-md flex items-center gap-1.5 disabled:opacity-40"
            >
              <Download className="w-4 h-4 text-slate-700" />
              <span>Xuất Báo Cáo CSV</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex border-b border-slate-800 gap-6 text-xs font-semibold overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-3 transition relative shrink-0 ${
              activeTab === 'overview'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tổng quan điểm thực tế & Chẩn đoán
            {activeTab === 'overview' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('difficult_topics')}
            className={`pb-3 transition relative shrink-0 ${
              activeTab === 'difficult_topics'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Chuyên đề & Câu hỏi học sinh hay sai ({analytics.commonMistakesList.length})
            {activeTab === 'difficult_topics' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('support_needed')}
            className={`pb-3 transition relative shrink-0 flex items-center gap-1.5 ${
              activeTab === 'support_needed'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Bảng điểm học sinh & Cần bồi dưỡng</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300">
              {analytics.studentsNeedingSupport.length}
            </span>
            {activeTab === 'support_needed' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('practices')}
            className={`pb-3 transition relative shrink-0 flex items-center gap-1.5 ${
              activeTab === 'practices'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Bộ đề luyện tập cá nhân hóa ({scopedPracticeSets.length})</span>
            {activeTab === 'practices' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>
        </div>
      </div>

      {/* Multi-Dimensional Filter Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs shadow-xs">
        {/* Class Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
            1. Lớp học:
          </label>
          <select
            value={selectedClassId}
            onChange={e => {
              setSelectedClassId(e.target.value);
              setSelectedExamId('all');
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả các lớp ({classes.length})</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>
        </div>

        {/* Subject Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
            2. Môn học:
          </label>
          <select
            value={selectedSubjectId}
            onChange={e => {
              setSelectedSubjectId(e.target.value);
              setSelectedTopicId('all');
              setSelectedExamId('all');
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả môn học ({availableSubjects.length})</option>
            {availableSubjects.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Topic Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
            3. Chuyên đề:
          </label>
          <select
            value={selectedTopicId}
            onChange={e => setSelectedTopicId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả chuyên đề</option>
            {availableTopics.map(t => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        {/* Examination Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
            4. Bài kiểm tra:
          </label>
          <select
            value={selectedExamId}
            onChange={e => setSelectedExamId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả bài kiểm tra ({availableExams.length})</option>
            {availableExams.map(e => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </div>

        {/* Date Range Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">
            5. Khoảng thời gian:
          </label>
          <select
            value={dateRange}
            onChange={e => setDateRange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Toàn bộ thời gian</option>
            <option value="7d">7 ngày gần nhất</option>
            <option value="30d">30 ngày gần nhất</option>
            <option value="90d">Học kỳ (90 ngày)</option>
          </select>
        </div>
      </div>

      {/* EXPLAINABILITY & DATA TRANSPARENCY BANNER (REQUIRED BY PART 2.6) */}
      <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-slate-900 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Phạm vi đang phân tích: <strong className="text-indigo-700">{scopeMetadata.selectedClassName}</strong>
              </span>
              <span>•</span>
              <span>
                Môn học: <strong className="text-indigo-700">{scopeMetadata.selectedSubjectName}</strong>
              </span>
              <span>•</span>
              <span>
                Thời gian: <strong>{scopeMetadata.dateRangeLabel}</strong>
              </span>
            </div>
            <p className="text-slate-600">
              Dữ liệu tổng hợp từ:{' '}
              <strong>{scopeMetadata.enrolledStudentCount} học sinh chính thức</strong> trong lớp ({scopeMetadata.scoredStudentCount} HS đã có điểm) •{' '}
              <strong>{scopeMetadata.includedGradedExamsCount} đề kiểm tra</strong> &{' '}
              <strong>{scopeMetadata.includedGradedHomeworkCount} bài tập đã chấm điểm</strong> ({scopeMetadata.totalGradedSubmissionsCount} bài nộp hợp lệ).
              {scopeMetadata.ungradedSubmissionsExcludedCount > 0 && (
                <span className="text-amber-700 font-medium">
                  {' '}Đã loại trừ {scopeMetadata.ungradedSubmissionsExcludedCount} bài đang làm/chưa chấm.
                </span>
              )}
              {scopeMetadata.duplicateSubmissionsDeduplicatedCount > 0 && (
                <span className="text-slate-500">
                  {' '}Đã chuẩn hóa {scopeMetadata.duplicateSubmissionsDeduplicatedCount} lượt nộp trùng.
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="text-[11px] text-slate-500 shrink-0 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          <span>
            Cập nhật lúc:{' '}
            <strong className="text-slate-700">
              {new Date(scopeMetadata.computedAt).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
              })}
            </strong>
          </span>
        </div>
      </div>

      {/* UNAUTHORIZED GUARD */}
      {analytics.isUnauthorized && (
        <div className="p-8 rounded-3xl bg-rose-50 border border-rose-200 text-center space-y-2">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" />
          <h3 className="text-base font-bold text-rose-900">Không có quyền truy cập</h3>
          <p className="text-xs text-rose-700">{analytics.unauthorizedMessage}</p>
        </div>
      )}

      {/* EMPTY GRADED RESULTS STATE (REQUIRED BY PART 2.1 & 2.4) */}
      {!analytics.isUnauthorized && !analytics.hasGradedResults && activeTab !== 'practices' && (
        <div className="p-10 rounded-3xl bg-white border border-slate-200 shadow-xs text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <FileCheck className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {EMPTY_GRADED_RESULTS_MESSAGE}
          </h3>
          <p className="text-xs text-slate-500 max-w-xl mx-auto leading-relaxed">
            Phạm vi đang chọn (<strong>{scopeMetadata.selectedClassName}</strong> •{' '}
            <strong>{scopeMetadata.selectedSubjectName}</strong>) hiện có{' '}
            <strong>{scopeMetadata.enrolledStudentCount} học sinh</strong> nhưng chưa có bài kiểm tra hoặc bài tập nào đã được chấm điểm hoàn tất.
            Hệ thống không tạo số liệu giả định hoặc chẩn đoán tự động khi chưa có kết quả chấm điểm thực tế.
          </p>
        </div>
      )}

      {/* SUBTAB 1: OVERVIEW, SCORE DISTRIBUTION, TRENDS & EVIDENCE-BACKED DIAGNOSIS */}
      {!analytics.isUnauthorized && analytics.hasGradedResults && activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Stat Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Điểm trung bình thực tế
              </span>
              <div className="mt-2 text-3xl font-black text-indigo-600">
                {analytics.classAverageScore !== null
                  ? analytics.classAverageScore.toFixed(2)
                  : '—'}{' '}
                <span className="text-xs text-slate-400 font-normal">/ 10.0</span>
              </div>
              <span className="text-xs text-emerald-600 font-semibold mt-1 block">
                {scopeMetadata.scoredStudentCount}/{scopeMetadata.enrolledStudentCount} HS có điểm • Tỉ lệ đạt (&ge;5.0): {analytics.passRate ?? 0}%
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Số học sinh cần hỗ trợ
              </span>
              <div className="mt-2 text-3xl font-black text-rose-600">
                {analytics.studentsNeedingSupport.length}
              </div>
              <span className="text-xs text-rose-500 font-semibold mt-1 block">
                {analytics.studentsNeedingSupport.length > 0
                  ? 'Dựa trên điểm < 5.0, giảm điểm hoặc chuyên đề < 50%'
                  : 'Chưa phát hiện học sinh dưới chuẩn'}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Chuyên đề khó nhất trong phạm vi
              </span>
              <div className="mt-2 font-bold text-slate-900 text-sm line-clamp-1">
                {!analytics.hasTopicTags
                  ? 'Chưa gắn nhãn chuyên đề'
                  : analytics.mostDifficultTopics[0]?.topicName ||
                    analytics.topicPerformanceList[0]?.topicName ||
                    'Không có chuyên đề yếu'}
              </div>
              <span className="text-xs text-rose-600 font-semibold mt-1 block">
                {!analytics.hasTopicTags
                  ? 'Câu hỏi trong đề thi chưa có nhãn chuyên đề'
                  : analytics.mostDifficultTopics[0]
                  ? `Đúng ${analytics.mostDifficultTopics[0].correctAnswers}/${analytics.mostDifficultTopics[0].totalQuestions} câu (${analytics.mostDifficultTopics[0].accuracy}%)`
                  : analytics.topicPerformanceList[0]
                  ? `Đúng ${analytics.topicPerformanceList[0].correctAnswers}/${analytics.topicPerformanceList[0].totalQuestions} câu (${analytics.topicPerformanceList[0].accuracy}%)`
                  : 'Tất cả chuyên đề đều đạt chuẩn'}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Tổng lượt bài đã chấm
              </span>
              <div className="mt-2 text-3xl font-black text-slate-900">
                {scopeMetadata.totalGradedSubmissionsCount}
              </div>
              <span className="text-xs text-slate-500 font-semibold mt-1 block">
                {scopeMetadata.includedGradedExamsCount} đề thi &bull; {scopeMetadata.includedGradedHomeworkCount} bài tập
              </span>
            </div>
          </div>

          {/* Evidence-Backed Pedagogical Diagnoses */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>Chẩn Đoán Sư Phạm Có Dẫn Chứng Số Liệu Thực Tế</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Mọi nhận định dưới đây đều trích xuất trực tiếp từ điểm bài thi, bài tập và câu trả lời của học sinh trong lớp.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {analytics.dataBackedDiagnoses.map(diag => (
                <div
                  key={diag.id}
                  className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                    diag.severity === 'high'
                      ? 'bg-rose-50/50 border-rose-200'
                      : diag.severity === 'medium'
                      ? 'bg-amber-50/50 border-amber-200'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">{diag.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                        diag.category === 'weakness' || diag.category === 'decline' || diag.category === 'support'
                          ? 'bg-rose-100 text-rose-700'
                          : diag.category === 'strength'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-indigo-100 text-indigo-700'
                      }`}
                    >
                      {diag.category === 'weakness'
                        ? 'Điểm yếu'
                        : diag.category === 'decline'
                        ? 'Giảm sút'
                        : diag.category === 'support'
                        ? 'Cần hỗ trợ'
                        : diag.category === 'strength'
                        ? 'Điểm mạnh'
                        : 'Thông tin'}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{diag.description}</p>
                  <div className="pt-1 text-[11px] font-mono text-slate-500 border-t border-slate-200/60">
                    <strong className="text-slate-700">Chứng cứ:</strong> {diag.evidenceCitation}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Score Distribution & Performance Trend Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Phổ điểm phân bổ thực tế của học sinh
                  </h3>
                  <p className="text-xs text-slate-500">
                    Giỏi (&ge;8.0), Khá (6.5-7.9), Trung bình (5.0-6.4), Cần cố gắng (&lt;5.0)
                  </p>
                </div>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                  {scopeMetadata.scoredStudentCount} HS có điểm
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.scoreDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '12px'
                      }}
                      formatter={(val: any, _name: any, props: any) => [
                        `${val} học sinh (${props?.payload?.percentage ?? 0}%)`,
                        'Số lượng'
                      ]}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                      {analytics.scoreDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Performance Trends Over Time */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Xu hướng điểm trung bình qua các bài đánh giá
                  </h3>
                  <p className="text-xs text-slate-500">
                    Điểm trung bình (thang 10) của lớp theo trình tự thời gian các bài thi & bài tập
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  {analytics.performanceTrends.length} đợt đánh giá
                </span>
              </div>
              <div className="h-64">
                {analytics.performanceTrends.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                    Chưa có chuỗi thời gian bài kiểm tra
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.performanceTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="title" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          border: 'none',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '12px'
                        }}
                        formatter={(val: any, _name: any, props: any) => [
                          `${val}/10 (${props?.payload?.participantCount || 0} HS nộp)`,
                          'Điểm TB'
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="averageScore10"
                        stroke="#4f46e5"
                        strokeWidth={3}
                        dot={{ r: 5, fill: '#4f46e5', stroke: '#fff', strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: DIFFICULT TOPICS & QUESTION-LEVEL COMMON MISTAKES */}
      {!analytics.isUnauthorized && analytics.hasGradedResults && activeTab === 'difficult_topics' && (
        <div className="space-y-6">
          {!analytics.hasTopicTags ? (
            <div className="p-6 rounded-3xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-amber-900">
                  Chưa có nhãn chuyên đề trên các câu hỏi đã chấm
                </h3>
                <p className="text-amber-800 leading-relaxed">
                  {TOPIC_TAGS_UNAVAILABLE_MESSAGE} Hệ thống đã chấm{' '}
                  <strong>{analytics.totalQuestionsEvaluated} lượt câu hỏi</strong> và hiển thị phân tích độ chính xác từng câu hỏi cụ thể ngay bên dưới.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Most Difficult Topics */}
              <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Các chuyên đề cần củng cố (Độ chính xác &lt; 60%)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tính toán trực tiếp từ các câu hỏi có gắn nhãn chuyên đề trong đề thi
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {analytics.mostDifficultTopics.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-6 text-center">
                      Không có chuyên đề nào có độ chính xác dưới 60% trong phạm vi lọc.
                    </p>
                  ) : (
                    analytics.mostDifficultTopics.map(top => (
                      <div
                        key={top.topicId}
                        className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{top.topicName}</div>
                          <span className="text-[11px] text-slate-500">
                            {top.subjectName} &bull; Đúng {top.correctAnswers}/{top.totalQuestions} câu ({top.studentCount} HS)
                          </span>
                        </div>
                        <span className="font-black text-rose-600 text-sm">
                          {top.accuracy}% đúng
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Strong Topics */}
              <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-100 text-emerald-600">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Các chuyên đề học sinh nắm vững (&ge; 70%)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Chuyên đề có tỉ lệ trả lời đúng cao từ kết quả thực tế
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {analytics.strongestTopics.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-6 text-center">
                      Chưa có chuyên đề nào đạt từ 70% trở lên trong phạm vi lọc.
                    </p>
                  ) : (
                    analytics.strongestTopics.map(top => (
                      <div
                        key={top.topicId}
                        className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{top.topicName}</div>
                          <span className="text-[11px] text-slate-500">
                            {top.subjectName} &bull; Đúng {top.correctAnswers}/{top.totalQuestions} câu ({top.studentCount} HS)
                          </span>
                        </div>
                        <span className="font-black text-emerald-600 text-sm">
                          {top.accuracy}% đúng
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Question-Level Accuracy & Common Mistakes Spotlight */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Phân Tích Độ Chính Xác Từng Câu Hỏi & Lỗi Sai Phổ Biến
                </h3>
                <p className="text-xs text-slate-500">
                  Thống kê từ bài làm thực tế của học sinh trong lớp học và môn học đã chọn (sắp xếp từ câu sai nhiều nhất).
                </p>
              </div>
              <span className="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1 rounded-xl border border-rose-200">
                {analytics.commonMistakesList.length} câu có học sinh làm sai
              </span>
            </div>

            {analytics.questionAccuracyList.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Chưa có dữ liệu chi tiết từng câu hỏi cho các bài nộp trong phạm vi này.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analytics.questionAccuracyList.slice(0, 10).map((q, idx) => (
                  <div
                    key={q.questionId}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                          q.errorRate >= 50
                            ? 'bg-rose-100 text-rose-700'
                            : q.errorRate > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        #{idx + 1} &bull; Tỉ lệ sai: {q.errorRate}% ({q.incorrectCount}/{q.totalResponses} HS sai)
                      </span>
                      <span className="text-slate-500 text-[11px] font-medium truncate">
                        {q.examTitle} {q.topicName ? `• ${q.topicName}` : ''}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800 line-clamp-3">
                      {q.questionText}
                    </p>
                    {q.explanation && (
                      <p className="text-[11px] text-slate-500 bg-white p-2 rounded-lg border border-slate-100">
                        <strong>Giải thích / Đáp án:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 3: STUDENTS PERFORMANCE & SUPPORT NEEDED */}
      {!analytics.isUnauthorized && analytics.hasGradedResults && activeTab === 'support_needed' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Bảng Tổng Hợp Điểm Thực Tế & Học Sinh Cần Bồi Dưỡng ({analytics.studentPerformanceList.length} HS)
              </h3>
              <p className="text-xs text-slate-500">
                Chỉ hiển thị học sinh chính thức thuộc lớp đang chọn và điểm số từ các bài kiểm tra / bài tập đã chấm trong phạm vi lọc.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Học sinh</th>
                  <th className="py-3.5 px-4 text-center">Lớp</th>
                  <th className="py-3.5 px-4 text-center">Số bài đã chấm</th>
                  <th className="py-3.5 px-4 text-center">Điểm TB (Hệ 10)</th>
                  <th className="py-3.5 px-4 text-center">Xu hướng</th>
                  <th className="py-3.5 px-4">Chẩn đoán & Bằng chứng dữ liệu</th>
                  <th className="py-3.5 px-4 text-right">Hành động sư phạm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {analytics.studentPerformanceList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Không có học sinh nào trong lớp học đã chọn.
                    </td>
                  </tr>
                ) : (
                  analytics.studentPerformanceList.map(sp => {
                    const stuWeaknesses = analytics.computedWeaknesses.filter(
                      w => w.studentId === sp.student.id
                    );

                    return (
                      <tr key={sp.student.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{sp.student.fullName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {sp.student.studentCode}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-slate-600">
                          {sp.classNames.join(', ') || scopeMetadata.selectedClassName}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="font-bold text-slate-800">{sp.totalGradedCount}</span> bài
                          <span className="block text-[10px] text-slate-400">
                            ({sp.gradedExamCount} đề thi, {sp.gradedHomeworkCount} BTVN)
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {sp.averageScore !== null ? (
                            <span
                              className={`text-sm font-black ${
                                sp.averageScore >= 8.0
                                  ? 'text-emerald-600'
                                  : sp.averageScore >= 5.0
                                  ? 'text-indigo-600'
                                  : 'text-rose-600'
                              }`}
                            >
                              {sp.averageScore.toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa có điểm</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {sp.trend === 'improving' && sp.trendDelta !== null ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                              <TrendingUp className="w-3 h-3" />+{sp.trendDelta.toFixed(1)}
                            </span>
                          ) : sp.trend === 'declining' && sp.trendDelta !== null ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">
                              <TrendingDown className="w-3 h-3" />
                              {sp.trendDelta.toFixed(1)}
                            </span>
                          ) : sp.trend === 'stable' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700">
                              Ổn định
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Chưa đủ chuỗi</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          {sp.totalGradedCount === 0 ? (
                            <span className="text-slate-400 italic">
                              Chưa có bài kiểm tra / bài tập đã chấm
                            </span>
                          ) : sp.needsSupport ? (
                            <div className="space-y-1">
                              {sp.supportReasons.map((reason, idx) => (
                                <div
                                  key={idx}
                                  className="text-[11px] text-rose-700 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200"
                                >
                                  • {reason}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Đạt yêu cầu ({sp.averageScore?.toFixed(2)}/10)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() =>
                              onRequestGeminiAnalysis(sp.student, {
                                classId: selectedClassId,
                                subjectId: selectedSubjectId
                              })
                            }
                            disabled={sp.totalGradedCount === 0}
                            title={
                              sp.totalGradedCount === 0
                                ? 'Học sinh chưa có bài đã chấm điểm để AI phân tích'
                                : 'Phân tích bằng chứng thực tế với Gemini AI'
                            }
                            className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs inline-flex items-center gap-1 transition disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                            <span>AI Giải trình</span>
                          </button>

                          {stuWeaknesses[0] && (
                            <button
                              onClick={() => onGeneratePractice(stuWeaknesses[0])}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-1 shadow-sm transition"
                            >
                              <Target className="w-3.5 h-3.5" />
                              <span>Sinh bài luyện tập</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 4: PRACTICES */}
      {!analytics.isUnauthorized && activeTab === 'practices' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Các Bộ Đề Luyện Tập Thích Ứng ({scopedPracticeSets.length})
              </h3>
              <p className="text-xs text-slate-500">
                Giáo viên phê duyệt để giao bài tự động đến tài khoản học sinh thuộc lớp đang chọn.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {scopedPracticeSets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                Chưa có bài luyện tập cá nhân hóa nào cho học sinh trong phạm vi lọc này.
              </div>
            ) : (
              scopedPracticeSets.map(prac => (
                <div
                  key={prac.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-slate-900 text-sm">{prac.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          prac.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : prac.status === 'assigned'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {prac.status === 'completed'
                          ? 'Đã nộp bài'
                          : prac.status === 'assigned'
                          ? 'Đã giao'
                          : 'Chờ duyệt'}
                      </span>
                    </div>
                    <p className="text-slate-500">
                      Học sinh: <strong className="text-slate-700">{prac.studentName}</strong> &bull; Chuyên đề:{' '}
                      {prac.targetTopicName}
                    </p>
                  </div>

                  {prac.status === 'draft' && (
                    <button
                      onClick={() => onAssignPractice(prac.id)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition"
                    >
                      Duyệt & Giao cho học sinh
                    </button>
                  )}
                  {prac.status === 'completed' && (
                    <div className="text-emerald-700 font-bold text-sm">
                      Điểm: {prac.score}/{prac.maxScore} ({prac.percentage}%)
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
