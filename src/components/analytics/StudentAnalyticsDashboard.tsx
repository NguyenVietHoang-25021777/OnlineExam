import React, { useState, useMemo } from 'react';
import {
  Brain,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Target,
  BarChart2,
  Clock,
  FileCheck,
  Info
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import {
  StudentTopicStat,
  StudentWeakness,
  Examination,
  Assignment,
  HomeworkSubmission,
  Subject,
  Topic,
  Question,
  ClassRoom,
  ClassJoinRequest,
  Student,
  ExamAttempt,
  PersonalizedPracticeSet
} from '../../types';
import {
  computeRealAnalytics,
  EMPTY_GRADED_RESULTS_MESSAGE,
  TOPIC_TAGS_UNAVAILABLE_MESSAGE
} from '../../utils/analyticsEngine';

interface StudentAnalyticsDashboardProps {
  student?: Student;
  studentName?: string;
  classes?: ClassRoom[];
  subjects?: Subject[];
  topics?: Topic[];
  questions?: Question[];
  examinations?: Examination[];
  assignments?: Assignment[];
  homeworkSubmissions?: HomeworkSubmission[];
  joinRequests?: ClassJoinRequest[];
  topicStats: StudentTopicStat[];
  weaknesses: StudentWeakness[];
  examAttempts: ExamAttempt[];
  practiceSets: PersonalizedPracticeSet[];
  onGeneratePractice?: (weakness: StudentWeakness) => void;
  onRequestAiExplanation?: (scopedContext?: { classId?: string; subjectId?: string }) => void;
  onStartPractice?: (practice: PersonalizedPracticeSet) => void;
  isAiLoading?: boolean;
}

export const StudentAnalyticsDashboard: React.FC<StudentAnalyticsDashboardProps> = ({
  student,
  studentName = 'Học sinh',
  classes = [],
  subjects = [],
  topics = [],
  questions = [],
  examinations = [],
  assignments = [],
  homeworkSubmissions = [],
  joinRequests = [],
  topicStats,
  examAttempts,
  practiceSets,
  onGeneratePractice,
  onRequestAiExplanation,
  onStartPractice,
  isAiLoading = false
}) => {
  const [activeTab, setActiveTab] = useState<'progress' | 'knowledge_map' | 'practice'>('progress');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');

  const analytics = useMemo(() => {
    if (!student) return null;
    return computeRealAnalytics({
      classes,
      students: [student],
      subjects,
      topics,
      questions,
      examinations,
      assignments,
      examAttempts,
      homeworkSubmissions,
      joinRequests,
      selectedClassId: 'all',
      selectedSubjectId,
      viewerRole: 'student',
      viewerStudentId: student.id,
      viewerUserId: student.userId || student.id
    });
  }, [
    student,
    classes,
    subjects,
    topics,
    questions,
    examinations,
    assignments,
    examAttempts,
    homeworkSubmissions,
    joinRequests,
    selectedSubjectId
  ]);

  // Use strictly computed topic stats for this student (never fall back to other students' stats!)
  const realStudentTopicStats = useMemo(() => {
    if (analytics && analytics.computedTopicStats.length > 0) {
      return analytics.computedTopicStats;
    }
    if (!student) return [];
    return topicStats.filter(
      t =>
        (t.studentId === student.id || (student.userId && t.studentId === student.userId)) &&
        !t.id.startsWith('stat_demo_') &&
        (selectedSubjectId === 'all' || t.subjectId === selectedSubjectId)
    );
  }, [analytics, topicStats, student, selectedSubjectId]);

  const studentSummary = analytics?.studentPerformanceList[0] || null;
  const hasGradedResults = Boolean(
    analytics ? analytics.hasGradedResults : examAttempts.some(a => typeof a.score === 'number')
  );

  // 1. Score progression over time strictly from this student's graded assessments
  const progressionData = useMemo(() => {
    if (studentSummary && studentSummary.recentScores.length > 0) {
      return studentSummary.recentScores.map(rs => ({
        date: new Date(rs.date).toLocaleDateString('vi-VN', { month: 'numeric', day: 'numeric' }),
        score: rs.score10,
        maxScore: 10,
        title: rs.title
      }));
    }
    return examAttempts
      .filter(a => typeof a.score === 'number' && !Number.isNaN(a.score) && (a.submitTime || a.createdAt))
      .sort(
        (a, b) =>
          new Date(a.submitTime || a.createdAt).getTime() -
          new Date(b.submitTime || b.createdAt).getTime()
      )
      .map(a => {
        const max = a.maxScore && a.maxScore > 0 ? a.maxScore : 10;
        return {
          date: new Date(a.submitTime || a.createdAt).toLocaleDateString('vi-VN', {
            month: 'numeric',
            day: 'numeric'
          }),
          score: Number(((Number(a.score || 0) / max) * 10).toFixed(2)),
          maxScore: 10,
          title: a.examTitle || 'Bài kiểm tra'
        };
      });
  }, [studentSummary, examAttempts]);

  // Difficulty performance (Easy vs Med vs Hard accuracy aggregate)
  let sumEasyTotal = 0,
    sumEasyCorr = 0;
  let sumMedTotal = 0,
    sumMedCorr = 0;
  let sumHardTotal = 0,
    sumHardCorr = 0;

  realStudentTopicStats.forEach(st => {
    if (st.easyQuestions) {
      sumEasyTotal += st.easyQuestions.total || 0;
      sumEasyCorr += st.easyQuestions.correct || 0;
    }
    if (st.mediumQuestions) {
      sumMedTotal += st.mediumQuestions.total || 0;
      sumMedCorr += st.mediumQuestions.correct || 0;
    }
    if (st.hardQuestions) {
      sumHardTotal += st.hardQuestions.total || 0;
      sumHardCorr += st.hardQuestions.correct || 0;
    }
  });

  const difficultyData = [
    {
      difficulty: 'Nhận biết (Dễ)',
      accuracy: sumEasyTotal > 0 ? Math.round((sumEasyCorr / sumEasyTotal) * 100) : 0
    },
    {
      difficulty: 'Thông hiểu (Vừa)',
      accuracy: sumMedTotal > 0 ? Math.round((sumMedCorr / sumMedTotal) * 100) : 0
    },
    {
      difficulty: 'Vận dụng (Khó)',
      accuracy: sumHardTotal > 0 ? Math.round((sumHardCorr / sumHardTotal) * 100) : 0
    }
  ];

  const sortedTopics = [...realStudentTopicStats].sort((a, b) => b.accuracyRate - a.accuracyRate);
  const strongestTopics = sortedTopics.filter(t => t.status === 'Strong').slice(0, 3);
  const weakestTopics = sortedTopics.filter(t => t.status === 'Needs improvement').slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white relative overflow-hidden shadow-xl border border-indigo-900/50">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Brain className="w-3.5 h-3.5 text-indigo-400" />
              <span>SmartExam: Phân Tích Kết Quả Học Tập Cá Nhân Thực Tế</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Tiến Độ Học Tập & Bản Đồ Tri Thức: {studentName}
            </h2>
            <p className="text-xs md:text-sm text-slate-300 max-w-2xl">
              Dữ liệu được tổng hợp trực tiếp từ các bài kiểm tra và bài tập đã chấm điểm của riêng bạn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {subjects.length > 0 && (
              <select
                value={selectedSubjectId}
                onChange={e => setSelectedSubjectId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-800 text-white border border-slate-700 text-xs font-bold"
              >
                <option value="all">Tất cả môn học</option>
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}

            {onRequestAiExplanation && (
              <button
                onClick={() => onRequestAiExplanation({ subjectId: selectedSubjectId })}
                disabled={isAiLoading || !hasGradedResults}
                title={
                  !hasGradedResults
                    ? 'Cần có ít nhất 1 bài kiểm tra hoặc bài tập đã chấm điểm để AI phân tích'
                    : 'Giải trình kết quả thực tế bằng Gemini AI'
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{isAiLoading ? 'Gemini đang phân tích...' : 'Giải trình AI Gemini'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="mt-6 flex border-b border-slate-800 gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('progress')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'progress'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            <span>Biểu đồ tiến độ & Điểm số thực tế</span>
            {activeTab === 'progress' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('knowledge_map')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'knowledge_map'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Brain className="w-4 h-4" />
            <span>Bản đồ tri thức theo chuyên đề</span>
            {activeTab === 'knowledge_map' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('practice')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'practice'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Target className="w-4 h-4" />
            <span>Luyện tập thích ứng & Sự tiến bộ</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-500/20 text-indigo-300">
              {practiceSets.length}
            </span>
            {activeTab === 'practice' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>
        </div>
      </div>

      {/* Transparency Info */}
      {analytics && (
        <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              Dữ liệu cá nhân của <strong>{studentName}</strong> ({analytics.scopeMetadata.selectedSubjectName}):{' '}
              <strong>{analytics.scopeMetadata.includedGradedExamsCount} đề kiểm tra</strong> &{' '}
              <strong>{analytics.scopeMetadata.includedGradedHomeworkCount} bài tập đã chấm điểm</strong>.
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Điểm TB: <strong>{studentSummary?.averageScore !== null && studentSummary?.averageScore !== undefined ? `${studentSummary.averageScore.toFixed(2)}/10` : 'Chưa có điểm'}</strong>
          </span>
        </div>
      )}

      {/* Empty Graded Results State */}
      {!hasGradedResults && activeTab !== 'practice' && (
        <div className="p-10 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <FileCheck className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">{EMPTY_GRADED_RESULTS_MESSAGE}</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Bạn chưa có bài kiểm tra hoặc bài tập nào đã được chấm điểm trong môn học này. Hãy hoàn thành các bài kiểm tra được giao để hệ thống phân tích năng lực thực tế.
          </p>
        </div>
      )}

      {/* TAB 1: PROGRESS CHARTS */}
      {hasGradedResults && activeTab === 'progress' && (
        <div className="space-y-6">
          {/* Top highlight metric cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Điểm trung bình thực tế
              </span>
              <div className="mt-2 font-black text-indigo-600 text-2xl">
                {studentSummary?.averageScore !== null && studentSummary?.averageScore !== undefined
                  ? `${studentSummary.averageScore.toFixed(2)} / 10`
                  : 'Chưa có'}
              </div>
              <span className="text-xs text-slate-500 font-semibold mt-1 block">
                Qua {studentSummary?.totalGradedCount || progressionData.length} bài đã chấm
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Chuyên đề vững vàng nhất
              </span>
              <div className="mt-2 font-bold text-slate-900 text-base line-clamp-1">
                {strongestTopics[0]?.topicName || 'Chưa có nhãn chuyên đề'}
              </div>
              <span className="text-xs text-emerald-600 font-semibold mt-1 block">
                {strongestTopics[0]
                  ? `Đúng ${strongestTopics[0].correctAnswers}/${strongestTopics[0].totalQuestions} câu (${strongestTopics[0].accuracyRate}%)`
                  : 'Cần câu hỏi gắn nhãn chuyên đề'}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Chuyên đề cần củng cố
              </span>
              <div className="mt-2 font-bold text-slate-900 text-base line-clamp-1">
                {weakestTopics[0]?.topicName || 'Không phát hiện lỗ hổng'}
              </div>
              <span className="text-xs text-rose-600 font-semibold mt-1 block">
                {weakestTopics[0]
                  ? `Đúng ${weakestTopics[0].correctAnswers}/${weakestTopics[0].totalQuestions} câu (${weakestTopics[0].accuracyRate}%)`
                  : 'Đạt chuẩn trên các câu đã làm'}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">
                Số bài luyện tập hoàn thành
              </span>
              <div className="mt-2 font-bold text-slate-900 text-2xl">
                {practiceSets.filter(p => p.status === 'completed').length} / {practiceSets.length}
              </div>
              <span className="text-xs text-slate-400 mt-1 block">Đã hoàn thành</span>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Score Progression LineChart */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Biến động điểm số theo thời gian
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tiến trình làm bài qua các kỳ thi và bài tập đã chấm
                  </p>
                </div>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                  Thang điểm 10
                </span>
              </div>
              <div className="h-64">
                {progressionData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progressionData}>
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
                        formatter={(val: any) => [`${val} điểm`, 'Điểm số']}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#4f46e5"
                        strokeWidth={3}
                        dot={{ r: 5, fill: '#4f46e5', stroke: '#fff', strokeWidth: 2 }}
                        activeDot={{ r: 7 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                    <Clock className="w-8 h-8 text-slate-300 mb-2" />
                    <p>Chưa có dữ liệu biến động điểm số</p>
                  </div>
                )}
              </div>
            </div>

            {/* Performance by Difficulty Level BarChart */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Tỉ lệ chính xác theo mức độ khó
                  </h3>
                  <p className="text-xs text-slate-500">
                    Phân tích khả năng giải quyết Nhận biết - Thông hiểu - Vận dụng
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  % Chính xác
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={difficultyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="difficulty" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1e293b',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '12px'
                      }}
                      formatter={(val: any) => [`${val}%`, 'Độ chính xác']}
                    />
                    <Bar dataKey="accuracy" fill="#10b981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KNOWLEDGE MAP */}
      {hasGradedResults && activeTab === 'knowledge_map' && (
        <div className="space-y-6">
          {analytics && !analytics.hasTopicTags && realStudentTopicStats.length === 0 ? (
            <div className="p-6 rounded-3xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              <strong>Lưu ý:</strong> {TOPIC_TAGS_UNAVAILABLE_MESSAGE}
            </div>
          ) : (
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Bản Đồ Năng Lực & Tri Thức Chuyên Đề Cá Nhân
                </h3>
                <p className="text-xs text-slate-500">
                  Phân loại thực tế từ các câu hỏi bạn đã làm: Vững vàng (&ge;75%), Đang tiến bộ (50-74%), Cần củng cố (&lt;50%), và Chưa đủ dữ liệu (&lt;2 câu).
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                {/* Category 1: Strong */}
                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-900 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        VỮNG VÀNG ({realStudentTopicStats.filter(t => t.status === 'Strong').length})
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      &ge; 75%
                    </span>
                  </div>
                  <div className="space-y-2">
                    {realStudentTopicStats.filter(t => t.status === 'Strong').map(t => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded-xl bg-white border border-emerald-100 text-xs space-y-1"
                      >
                        <div className="font-bold text-slate-800">{t.topicName}</div>
                        <div className="flex items-center justify-between text-[11px] text-emerald-600 font-semibold">
                          <span>{t.accuracyRate}% đúng</span>
                          <span className="text-slate-400">
                            ({t.correctAnswers}/{t.totalQuestions} câu)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Category 2: Developing */}
                <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-blue-900 text-xs">
                      <TrendingUp className="w-4 h-4 text-blue-600" />
                      <span>
                        ĐANG TIẾN BỘ (
                        {realStudentTopicStats.filter(t => t.status === 'Developing').length})
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                      50 - 74%
                    </span>
                  </div>
                  <div className="space-y-2">
                    {realStudentTopicStats.filter(t => t.status === 'Developing').map(t => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded-xl bg-white border border-blue-100 text-xs space-y-1"
                      >
                        <div className="font-bold text-slate-800">{t.topicName}</div>
                        <div className="flex items-center justify-between text-[11px] text-blue-600 font-semibold">
                          <span>{t.accuracyRate}% đúng</span>
                          <span className="text-slate-400">
                            ({t.correctAnswers}/{t.totalQuestions} câu)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Category 3: Needs Improvement */}
                <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-rose-900 text-xs">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>
                        CẦN CỦNG CỐ (
                        {realStudentTopicStats.filter(t => t.status === 'Needs improvement').length})
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                      &lt; 50%
                    </span>
                  </div>
                  <div className="space-y-2">
                    {realStudentTopicStats
                      .filter(t => t.status === 'Needs improvement')
                      .map(t => (
                        <div
                          key={t.id}
                          className="p-2.5 rounded-xl bg-white border border-rose-100 text-xs space-y-1"
                        >
                          <div className="font-bold text-slate-800">{t.topicName}</div>
                          <div className="flex items-center justify-between text-[11px] text-rose-600 font-semibold">
                            <span>{t.accuracyRate}% đúng</span>
                            <span className="text-slate-400">
                              ({t.correctAnswers}/{t.totalQuestions} câu)
                            </span>
                          </div>
                          {onGeneratePractice && (
                            <button
                              onClick={() =>
                                onGeneratePractice({
                                  id: `wk_${t.studentId}_${t.topicId}`,
                                  studentId: t.studentId,
                                  studentName: t.studentName,
                                  subjectId: t.subjectId,
                                  subjectName: t.subjectName,
                                  topicId: t.topicId,
                                  topicName: t.topicName,
                                  status: t.status,
                                  trend: t.trend,
                                  evidenceCount: t.evidenceCount,
                                  detectedAt: t.lastEvaluatedAt,
                                  updatedAt: t.updatedAt
                                })
                              }
                              className="w-full mt-1.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center justify-center gap-1"
                            >
                              <Target className="w-3 h-3" />
                              <span>Luyện tập</span>
                            </button>
                          )}
                        </div>
                      ))}
                  </div>
                </div>

                {/* Category 4: Insufficient Data */}
                <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900 text-xs">
                      <HelpCircle className="w-4 h-4 text-amber-600" />
                      <span>
                        CHƯA ĐỦ DỮ LIỆU (
                        {realStudentTopicStats.filter(t => t.status === 'Insufficient data').length})
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {realStudentTopicStats
                      .filter(t => t.status === 'Insufficient data')
                      .map(t => (
                        <div
                          key={t.id}
                          className="p-2.5 rounded-xl bg-white border border-amber-100 text-xs space-y-1"
                        >
                          <div className="font-bold text-slate-800">{t.topicName}</div>
                          <p className="text-[11px] text-slate-500">
                            Mới làm {t.totalQuestions} câu. Cần làm thêm để đánh giá chính xác.
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PERSONALIZED PRACTICE PROGRESS */}
      {activeTab === 'practice' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Bộ Đề Luyện Tập Cá Nhân Hóa</h3>
              <p className="text-xs text-slate-500">
                Được tự động tạo theo mô hình ma trận thích ứng 3 tầng: Khởi động dễ &bull; Thông hiểu &bull; Vận dụng cao.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {practiceSets.length === 0 ? (
                <div className="col-span-2 text-center py-12 text-slate-400 text-xs">
                  Chưa có bài luyện tập thích ứng nào.
                </div>
              ) : (
                practiceSets.map(prac => (
                  <div
                    key={prac.id}
                    className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700">
                          {prac.subjectName}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            prac.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {prac.status === 'completed' ? '✓ Đã hoàn thành' : 'Đang giao bài'}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{prac.title}</h4>
                      <p className="text-xs text-slate-500">
                        Chuyên đề mục tiêu:{' '}
                        <strong className="text-slate-700">{prac.targetTopicName}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Cấu trúc: {prac.questionDistribution?.easy || 5} Dễ &bull;{' '}
                        {prac.questionDistribution?.medium || 5} Vừa &bull;{' '}
                        {prac.questionDistribution?.hard || 3} Khó
                      </p>
                    </div>

                    {prac.status === 'completed' ? (
                      <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 flex items-center justify-between text-xs">
                        <span className="text-emerald-800 font-semibold">Kết quả:</span>
                        <strong className="text-sm text-emerald-700 font-bold">
                          {prac.score}/{prac.maxScore} ({prac.percentage}%)
                        </strong>
                      </div>
                    ) : onStartPractice ? (
                      <button
                        onClick={() => onStartPractice(prac)}
                        className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition"
                      >
                        Bắt đầu làm bài luyện tập
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
