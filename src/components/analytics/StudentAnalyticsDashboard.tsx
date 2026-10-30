import React, { useState } from 'react';
import {
  Brain,
  Sparkles,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  BookOpen,
  ArrowRight,
  Target,
  BarChart2,
  Layers,
  Award,
  Clock,
  Check
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { StudentTopicStat, StudentWeakness, MasteryStatus, Examination, ExamAttempt, PersonalizedPracticeSet } from '../../types';

interface StudentAnalyticsDashboardProps {
  studentName?: string;
  topicStats: StudentTopicStat[];
  weaknesses: StudentWeakness[];
  examAttempts: ExamAttempt[];
  practiceSets: PersonalizedPracticeSet[];
  onGeneratePractice?: (weakness: StudentWeakness) => void;
  onRequestAiExplanation?: () => void;
  onStartPractice?: (practice: PersonalizedPracticeSet) => void;
  isAiLoading?: boolean;
}

export const StudentAnalyticsDashboard: React.FC<StudentAnalyticsDashboardProps> = ({
  studentName = 'Học sinh',
  topicStats,
  weaknesses,
  examAttempts,
  practiceSets,
  onGeneratePractice,
  onRequestAiExplanation,
  onStartPractice,
  isAiLoading = false
}) => {
  const [activeTab, setActiveTab] = useState<'progress' | 'knowledge_map' | 'practice'>('progress');

  // 1. Score progression over time (from examAttempts and practice sets)
  const progressionData = examAttempts
    .filter(a => a.score !== undefined && a.submitTime)
    .sort((a, b) => new Date(a.submitTime || a.createdAt).getTime() - new Date(b.submitTime || b.createdAt).getTime())
    .map(a => ({
      date: new Date(a.submitTime || a.createdAt).toLocaleDateString('vi-VN', { month: 'numeric', day: 'numeric' }),
      score: a.score || 0,
      maxScore: a.maxScore || 10,
      title: a.examTitle || 'Bài kiểm tra'
    }));

  // Fallback demo score progression if empty
  const displayProgressionData = progressionData.length > 0 ? progressionData : [
    { date: '15/10', score: 6.5, maxScore: 10, title: 'Kỳ thi khởi động' },
    { date: '18/10', score: 7.0, maxScore: 10, title: 'Kiểm tra 15p' },
    { date: '22/10', score: 6.8, maxScore: 10, title: 'Luyện tập tam thức' },
    { date: '25/10', score: 8.2, maxScore: 10, title: 'Sau luyện tập cá nhân' },
    { date: '28/10', score: 9.0, maxScore: 10, title: 'Kiểm tra 1 tiết' }
  ];

  // 2. Average Score by Subject
  const subjectAgg: Record<string, { totalEarned: number; totalPossible: number; count: number; name: string }> = {};
  topicStats.forEach(st => {
    const subName = st.subjectName || 'Toán học';
    if (!subjectAgg[subName]) {
      subjectAgg[subName] = { totalEarned: 0, totalPossible: 0, count: 0, name: subName };
    }
    subjectAgg[subName].totalEarned += (st.averageScore || 0);
    subjectAgg[subName].count += 1;
  });
  const subjectScoreData = Object.values(subjectAgg).map(s => ({
    subject: s.name,
    avgScore: s.count > 0 ? Number((s.totalEarned / s.count).toFixed(1)) : 7.5
  }));

  // 3. Accuracy by Topic
  const topicAccuracyData = topicStats.map(st => ({
    topic: st.topicName.length > 20 ? st.topicName.substring(0, 18) + '...' : st.topicName,
    fullTopic: st.topicName,
    accuracy: st.accuracyRate,
    total: st.totalQuestions,
    status: st.status
  }));

  // 4. Difficulty performance (Easy vs Med vs Hard accuracy aggregate)
  let sumEasyTotal = 0, sumEasyCorr = 0;
  let sumMedTotal = 0, sumMedCorr = 0;
  let sumHardTotal = 0, sumHardCorr = 0;

  topicStats.forEach(st => {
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
    { difficulty: 'Nhận biết (Dễ)', accuracy: sumEasyTotal > 0 ? Math.round((sumEasyCorr / sumEasyTotal) * 100) : 85 },
    { difficulty: 'Thông hiểu (Vừa)', accuracy: sumMedTotal > 0 ? Math.round((sumMedCorr / sumMedTotal) * 100) : 65 },
    { difficulty: 'Vận dụng (Khó)', accuracy: sumHardTotal > 0 ? Math.round((sumHardCorr / sumHardTotal) * 100) : 38 }
  ];

  // Strongest and Weakest topics
  const sortedTopics = [...topicStats].sort((a, b) => b.accuracyRate - a.accuracyRate);
  const strongestTopics = sortedTopics.filter(t => t.status === 'Strong').slice(0, 3);
  const weakestTopics = sortedTopics.filter(t => t.status === 'Needs improvement').slice(0, 3);

  // Status Badge helper
  const renderMasteryBadge = (status: MasteryStatus) => {
    switch (status) {
      case 'Strong':
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Vững vàng (Strong)</span>;
      case 'Developing':
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">Đang tiến bộ (Developing)</span>;
      case 'Needs improvement':
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">Cần củng cố (Needs improvement)</span>;
      case 'Insufficient data':
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Chưa đủ dữ liệu</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white relative overflow-hidden shadow-xl border border-indigo-900/50">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Brain className="w-3.5 h-3.5 text-indigo-400" />
              <span>SmartExam Phase 5: Student Learning Analytics & Knowledge Map</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Tiến Độ Học Tập & Bản Đồ Tri Thức: {studentName}
            </h2>
            <p className="text-xs md:text-sm text-slate-300 max-w-2xl">
              Phân tích độ chính xác theo 4 trạng thái chuẩn hóa, theo dõi biến động điểm số theo thời gian và mức độ cải thiện sau luyện tập cá nhân hóa.
            </p>
          </div>

          {onRequestAiExplanation && (
            <button
              onClick={onRequestAiExplanation}
              disabled={isAiLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 transition disabled:opacity-50 shrink-0"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{isAiLoading ? 'Gemini đang phân tích...' : 'Giải trình AI Gemini'}</span>
            </button>
          )}
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="mt-6 flex border-b border-slate-800 gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('progress')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'progress' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            <span>Biểu đồ tiến độ & Độ khó</span>
            {activeTab === 'progress' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>

          <button
            onClick={() => setActiveTab('knowledge_map')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'knowledge_map' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Brain className="w-4 h-4" />
            <span>Bản đồ tri thức (4 Trạng thái)</span>
            {activeTab === 'knowledge_map' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>

          <button
            onClick={() => setActiveTab('practice')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeTab === 'practice' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Target className="w-4 h-4" />
            <span>Luyện tập thích ứng & Sự tiến bộ</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-500/20 text-indigo-300">
              {practiceSets.length}
            </span>
            {activeTab === 'practice' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>
        </div>
      </div>

      {/* TAB 1: PROGRESS CHARTS */}
      {activeTab === 'progress' && (
        <div className="space-y-6">
          {/* Top highlight metric cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Chuyên đề vững vàng nhất</span>
              <div className="mt-2 font-bold text-slate-900 text-base line-clamp-1">
                {strongestTopics[0]?.topicName || 'Chưa đủ dữ liệu'}
              </div>
              <span className="text-xs text-emerald-600 font-semibold mt-1 block">
                {strongestTopics[0] ? `Chính xác ${strongestTopics[0].accuracyRate}%` : 'Làm thêm bài để đánh giá'}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Chuyên đề cần củng cố</span>
              <div className="mt-2 font-bold text-slate-900 text-base line-clamp-1">
                {weakestTopics[0]?.topicName || 'Không có lỗ hổng lớn'}
              </div>
              <span className="text-xs text-rose-600 font-semibold mt-1 block">
                {weakestTopics[0] ? `Chính xác ${weakestTopics[0].accuracyRate}%` : 'Tất cả chuyên đề đạt chuẩn'}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Độ khó làm tốt nhất</span>
              <div className="mt-2 font-bold text-slate-900 text-base">
                Nhận biết (Dễ)
              </div>
              <span className="text-xs text-indigo-600 font-semibold mt-1 block">
                Tỉ lệ đúng {difficultyData[0].accuracy}%
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Số bài luyện tập hoàn thành</span>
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
                  <h3 className="text-sm font-bold text-slate-900">Biến động điểm số theo thời gian</h3>
                  <p className="text-xs text-slate-500">Tiến trình làm bài qua các kỳ thi và luyện tập</p>
                </div>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                  Hệ số 10
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={displayProgressionData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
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
              </div>
            </div>

            {/* Performance by Difficulty Level BarChart */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Tỉ lệ chính xác theo mức độ khó</h3>
                  <p className="text-xs text-slate-500">Phân tích khả năng giải quyết Nhận biết - Thông hiểu - Vận dụng</p>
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
                      contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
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

      {/* TAB 2: KNOWLEDGE MAP (BẢN ĐỒ TRI THỨC 4 TRẠNG THÁI) */}
      {activeTab === 'knowledge_map' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Bản Đồ Năng Lực & Tri Thức Chuyên Đề</h3>
              <p className="text-xs text-slate-500">
                Hệ thống chuẩn hóa 4 trạng thái năng lực: Vững vàng (&ge;75%), Đang tiến bộ (50-74%), Cần củng cố (&lt;50%), và Chưa đủ dữ liệu (&lt;4 câu hỏi).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              {/* Category 1: Strong */}
              <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-900 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>VỮNG VÀNG ({topicStats.filter(t => t.status === 'Strong').length})</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">&ge; 75%</span>
                </div>
                <div className="space-y-2">
                  {topicStats.filter(t => t.status === 'Strong').length === 0 ? (
                    <p className="text-xs text-emerald-600/70 italic">Chưa có chuyên đề đạt mức này</p>
                  ) : (
                    topicStats.filter(t => t.status === 'Strong').map(t => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-white border border-emerald-100 text-xs space-y-1">
                        <div className="font-bold text-slate-800">{t.topicName}</div>
                        <div className="flex items-center justify-between text-[11px] text-emerald-600 font-semibold">
                          <span>{t.accuracyRate}% đúng</span>
                          <span className="text-slate-400">({t.totalQuestions} câu)</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Category 2: Developing */}
              <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-blue-900 text-xs">
                    <TrendingUp className="w-4 h-4 text-blue-600" />
                    <span>ĐANG TIẾN BỘ ({topicStats.filter(t => t.status === 'Developing').length})</span>
                  </div>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">50 - 74%</span>
                </div>
                <div className="space-y-2">
                  {topicStats.filter(t => t.status === 'Developing').length === 0 ? (
                    <p className="text-xs text-blue-600/70 italic">Chưa có chuyên đề ở mức này</p>
                  ) : (
                    topicStats.filter(t => t.status === 'Developing').map(t => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-white border border-blue-100 text-xs space-y-1">
                        <div className="font-bold text-slate-800">{t.topicName}</div>
                        <div className="flex items-center justify-between text-[11px] text-blue-600 font-semibold">
                          <span>{t.accuracyRate}% đúng</span>
                          <span className="text-slate-400">({t.totalQuestions} câu)</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Category 3: Needs Improvement */}
              <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-rose-900 text-xs">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>CẦN CỦNG CỐ ({topicStats.filter(t => t.status === 'Needs improvement').length})</span>
                  </div>
                  <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">&lt; 50%</span>
                </div>
                <div className="space-y-2">
                  {topicStats.filter(t => t.status === 'Needs improvement').length === 0 ? (
                    <p className="text-xs text-rose-600/70 italic">Tuyệt vời, không có lỗ hổng lớn!</p>
                  ) : (
                    topicStats.filter(t => t.status === 'Needs improvement').map(t => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-white border border-rose-100 text-xs space-y-1">
                        <div className="font-bold text-slate-800">{t.topicName}</div>
                        <div className="flex items-center justify-between text-[11px] text-rose-600 font-semibold">
                          <span>{t.accuracyRate}% đúng</span>
                          <span className="text-slate-400">({t.totalQuestions} câu)</span>
                        </div>
                        {onGeneratePractice && (
                          <button
                            onClick={() => onGeneratePractice({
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
                            })}
                            className="w-full mt-1.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center justify-center gap-1"
                          >
                            <Target className="w-3 h-3" />
                            <span>Luyện tập</span>
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Category 4: Insufficient Data */}
              <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900 text-xs">
                    <HelpCircle className="w-4 h-4 text-amber-600" />
                    <span>CHƯA ĐỦ DỮ LIỆU ({topicStats.filter(t => t.status === 'Insufficient data').length})</span>
                  </div>
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">&lt; 4 câu</span>
                </div>
                <div className="space-y-2">
                  {topicStats.filter(t => t.status === 'Insufficient data').length === 0 ? (
                    <p className="text-xs text-amber-600/70 italic">Tất cả chuyên đề đều có đủ chứng cứ</p>
                  ) : (
                    topicStats.filter(t => t.status === 'Insufficient data').map(t => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-white border border-amber-100 text-xs space-y-1">
                        <div className="font-bold text-slate-800">{t.topicName}</div>
                        <p className="text-[11px] text-slate-500">
                          Mới làm {t.totalQuestions} câu. Cần làm thêm để AI đánh giá chuẩn xác.
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PERSONALIZED PRACTICE PROGRESS */}
      {activeTab === 'practice' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Bộ Đề Luyện Tập Cá Nhân Hóa</h3>
                <p className="text-xs text-slate-500">
                  Được tự động tạo theo mô hình ma trận thích ứng 3 tầng: Khởi động dễ &bull; Thông hiểu &bull; Vận dụng cao.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {practiceSets.length === 0 ? (
                <div className="col-span-2 text-center py-12 text-slate-400 text-xs">
                  Chưa có bài luyện tập thích ứng nào.
                </div>
              ) : (
                practiceSets.map(prac => (
                  <div key={prac.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700">
                          {prac.subjectName}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          prac.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                        }`}>
                          {prac.status === 'completed' ? '✓ Đã hoàn thành' : 'Đang giao bài'}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900">{prac.title}</h4>
                      <p className="text-xs text-slate-500">
                        Chuyên đề mục tiêu: <strong className="text-slate-700">{prac.targetTopicName}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Cấu trúc: {prac.questionDistribution?.easy || 5} Dễ &bull; {prac.questionDistribution?.medium || 5} Vừa &bull; {prac.questionDistribution?.hard || 3} Khó
                      </p>
                    </div>

                    {prac.status === 'completed' ? (
                      <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 flex items-center justify-between text-xs">
                        <span className="text-emerald-800 font-semibold">Kết quả:</span>
                        <strong className="text-sm text-emerald-700 font-bold">{prac.score}/{prac.maxScore} ({prac.percentage}%)</strong>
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
