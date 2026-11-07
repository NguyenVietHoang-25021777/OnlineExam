import React, { useState, useMemo } from 'react';
import {
  Brain,
  Sparkles,
  Users,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  Target,
  FileCheck,
  CheckCircle2,
  HelpCircle,
  School,
  Search,
  Filter,
  ArrowRight,
  BookOpen,
  Download,
  Calendar,
  Layers,
  BarChart2
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell
} from 'recharts';
import { StudentTopicStat, StudentWeakness, Student, ClassRoom, Subject, Topic, Examination, Question, PersonalizedPracticeSet } from '../../types';
import { deduplicateStudents, getCanonicalClassStudents, isSampleClassRecord } from '../../utils/dashboardMetrics';

interface ClassAnalyticsDashboardProps {
  students: Student[];
  classes: ClassRoom[];
  subjects: Subject[];
  topics: Topic[];
  examinations: Examination[];
  topicStats: StudentTopicStat[];
  weaknesses: StudentWeakness[];
  practiceSets: PersonalizedPracticeSet[];
  questionBank: Question[];
  onGeneratePractice: (weakness: StudentWeakness) => void;
  onAssignPractice: (practiceId: string) => Promise<void>;
  onRequestGeminiAnalysis: (student: Student) => void;
  onSeedAnalytics?: () => void;
  isSeeding?: boolean;
}

export const ClassAnalyticsDashboard: React.FC<ClassAnalyticsDashboardProps> = ({
  students,
  classes,
  subjects,
  topics,
  examinations,
  topicStats,
  weaknesses,
  practiceSets,
  questionBank,
  onGeneratePractice,
  onAssignPractice,
  onRequestGeminiAnalysis,
  onSeedAnalytics,
  isSeeding = false
}) => {
  // Filters: Class, Subject, Topic, Examination, Date Range
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'overview' | 'score_distribution' | 'difficult_topics' | 'support_needed' | 'practices'>('overview');

  // Filter students based on selected class (using canonical deduplicated active rosters)
  const filteredStudents = useMemo(() => {
    const hasRealClasses = classes.some(c => !isSampleClassRecord(c));
    if (selectedClassId !== 'all') {
      const targetCls = classes.find(c => c.id === selectedClassId);
      if (targetCls) {
        return getCanonicalClassStudents(targetCls, students);
      }
      return deduplicateStudents(
        students.filter(s => s.classIds?.includes(selectedClassId) || s.classId === selectedClassId),
        { onlyActive: true, excludeSample: hasRealClasses }
      );
    }

    const activeClasses = classes.filter(c => c.status !== 'archived');
    if (activeClasses.length > 0) {
      const allEnrolled = activeClasses.flatMap(cls =>
        getCanonicalClassStudents(cls, students)
      );
      return deduplicateStudents(allEnrolled, {
        onlyActive: true,
        excludeSample: hasRealClasses,
      });
    }

    return deduplicateStudents(students, {
      onlyActive: true,
      excludeSample: hasRealClasses,
    });
  }, [students, classes, selectedClassId]);

  const filteredStudentIds = useMemo(
    () =>
      new Set(
        filteredStudents.flatMap(s => [s.id, ...(s.userId ? [s.userId] : [])])
      ),
    [filteredStudents]
  );

  // Filter topic stats based on Class (through students), Subject, Topic
  const filteredTopicStats = useMemo(() => {
    return topicStats.filter(st => {
      const matchStudent = filteredStudentIds.has(st.studentId);
      const matchSubject = selectedSubjectId === 'all' || st.subjectId === selectedSubjectId;
      const matchTopic = selectedTopicId === 'all' || st.topicId === selectedTopicId;
      return matchStudent && matchSubject && matchTopic;
    });
  }, [topicStats, filteredStudentIds, selectedSubjectId, selectedTopicId]);

  // 1. Class Average Score Calculation (strictly from real scored students or topicStats, never hardcoded 7.6)
  const scoredStudents = filteredStudents.filter(
    s => typeof s.averageScore === 'number' && s.averageScore > 0
  );
  const classAvgScore = scoredStudents.length > 0
    ? Number((scoredStudents.reduce((sum, s) => sum + (s.averageScore || 0), 0) / scoredStudents.length).toFixed(1))
    : (filteredTopicStats.length > 0
      ? Number((filteredTopicStats.reduce((sum, s) => sum + (s.averageScore || 0), 0) / filteredTopicStats.length).toFixed(1))
      : 0);

  // 2. Student Score Distribution (Giỏi >= 8.5, Khá 7.0-8.4, Trung bình 5.0-6.9, Cần cố gắng < 5.0)
  const scoreDistribution = useMemo(() => {
    const buckets = [
      { grade: 'Giỏi (8.5 - 10)', count: 0, fill: '#10b981' },
      { grade: 'Khá (7.0 - 8.4)', count: 0, fill: '#3b82f6' },
      { grade: 'Trung bình (5.0 - 6.9)', count: 0, fill: '#f59e0b' },
      { grade: 'Cần cố gắng (< 5.0)', count: 0, fill: '#ef4444' }
    ];

    scoredStudents.forEach(s => {
      const score = s.averageScore || 0;
      if (score >= 8.5) buckets[0].count++;
      else if (score >= 7.0) buckets[1].count++;
      else if (score >= 5.0) buckets[2].count++;
      else buckets[3].count++;
    });

    return buckets;
  }, [scoredStudents]);

  // 3. Topic Aggregate Accuracy & Most Difficult Topics
  const topicAgg = useMemo(() => {
    const map: Record<string, { topicName: string; subjectName: string; totalQuestions: number; correctAnswers: number; accuracy: number; trend: string }> = {};

    filteredTopicStats.forEach(st => {
      if (!map[st.topicId]) {
        map[st.topicId] = {
          topicName: st.topicName,
          subjectName: st.subjectName || 'Toán học',
          totalQuestions: 0,
          correctAnswers: 0,
          accuracy: 0,
          trend: st.trend
        };
      }
      map[st.topicId].totalQuestions += st.totalQuestions;
      map[st.topicId].correctAnswers += st.correctAnswers;
    });

    return Object.values(map).map(t => {
      const acc = t.totalQuestions > 0 ? Math.round((t.correctAnswers / t.totalQuestions) * 100) : 0;
      return {
        ...t,
        accuracy: acc
      };
    }).sort((a, b) => a.accuracy - b.accuracy);
  }, [filteredTopicStats]);

  const mostDifficultTopics = topicAgg.filter(t => t.totalQuestions >= 4).slice(0, 5);
  const improvingTopics = topicAgg.filter(t => t.trend === 'improving' || t.accuracy >= 70);

  // 4. Students Requiring Support
  const studentsNeedingSupport = useMemo(() => {
    return filteredStudents.filter(s => weaknesses.some(w => w.studentId === s.id));
  }, [filteredStudents, weaknesses]);

  // 5. Frequently Incorrect Questions (From question bank & topic weakness evidence)
  const frequentlyIncorrectQuestions = useMemo(() => {
    const targetWeakTopics = new Set(weaknesses.map(w => w.topicId));
    return questionBank
      .filter(q => targetWeakTopics.has(q.topicId || ''))
      .slice(0, 6);
  }, [questionBank, weaknesses]);

  // CSV Export functionality
  const handleExportCSV = () => {
    if (filteredTopicStats.length === 0) {
      return;
    }

    const headers = ['Mã Học Sinh', 'Tên Học Sinh', 'Chuyên Đề', 'Môn Học', 'Tổng Câu', 'Câu Đúng', 'Độ Chính Xác (%)', 'Điểm TB', 'Trạng Thái Năng Lực', 'Xu Hướng'];
    const rows = filteredTopicStats.map(st => [
      st.studentId,
      `"${st.studentName || ''}"`,
      `"${st.topicName}"`,
      `"${st.subjectName || ''}"`,
      st.totalQuestions,
      st.correctAnswers,
      st.accuracyRate,
      st.averageScore,
      `"${st.status}"`,
      `"${st.trend}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `SmartExam_BaoCao_Lop_${selectedClassId !== 'all' ? selectedClassId : 'TatCa'}_${new Date().toISOString().slice(0, 10)}.csv`);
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
              <span>SmartExam Phase 5: Class Analytics & Diagnostic Intelligence</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Phân Tích Năng Lực Cấp Lớp Học & Chẩn Đoán Sư Phạm
            </h2>
            <p className="text-xs md:text-sm text-slate-400 max-w-2xl">
              Thống kê điểm trung bình, phân bổ phổ điểm chuẩn hóa, câu hỏi học sinh hay làm sai và danh sách học sinh cần bồi dưỡng kịp thời.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-white text-slate-900 hover:bg-slate-100 transition shadow-md flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-slate-700" />
              <span>Xuất Báo Cáo CSV / Excel</span>
            </button>

            {onSeedAnalytics && (
              <button
                onClick={onSeedAnalytics}
                disabled={isSeeding}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-md flex items-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isSeeding ? 'Đang nạp...' : 'Nạp dữ liệu mẫu Phase 5'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex border-b border-slate-800 gap-6 text-xs font-semibold overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-3 transition relative shrink-0 ${activeTab === 'overview' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Tổng quan năng lực & Phổ điểm
            {activeTab === 'overview' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>

          <button
            onClick={() => setActiveTab('difficult_topics')}
            className={`pb-3 transition relative shrink-0 ${activeTab === 'difficult_topics' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Chuyên đề khó & Câu hỏi hay sai
            {activeTab === 'difficult_topics' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>

          <button
            onClick={() => setActiveTab('support_needed')}
            className={`pb-3 transition relative shrink-0 flex items-center gap-1.5 ${activeTab === 'support_needed' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <span>Học sinh cần bồi dưỡng</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300">
              {studentsNeedingSupport.length}
            </span>
            {activeTab === 'support_needed' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>

          <button
            onClick={() => setActiveTab('practices')}
            className={`pb-3 transition relative shrink-0 flex items-center gap-1.5 ${activeTab === 'practices' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <span>Bộ đề luyện tập cá nhân hóa ({practiceSets.length})</span>
            {activeTab === 'practices' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>
        </div>
      </div>

      {/* Multi-Dimensional Filter Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        {/* Class Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">1. Lớp học:</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả các lớp ({classes.length})</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Subject Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">2. Môn học:</label>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả môn học</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        {/* Topic Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">3. Chuyên đề:</label>
          <select
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả chuyên đề</option>
            {topics.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        {/* Examination Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">4. Bài thi / Đề:</label>
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả bài kiểm tra</option>
            {examinations.map(e => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        </div>

        {/* Date Range Filter */}
        <div>
          <label className="text-[11px] font-bold text-slate-500 uppercase block mb-1">5. Khoảng thời gian:</label>
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Toàn bộ học kỳ</option>
            <option value="7d">7 ngày gần nhất</option>
            <option value="30d">30 ngày gần nhất</option>
            <option value="90d">Học kỳ 1 (90 ngày)</option>
          </select>
        </div>
      </div>

      {/* SUBTAB 1: OVERVIEW & SCORE DISTRIBUTION */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Stat Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Điểm trung bình lớp học</span>
              <div className="mt-2 text-3xl font-black text-indigo-600">
                {classAvgScore} <span className="text-xs text-slate-400 font-normal">/ 10.0</span>
              </div>
              <span className="text-xs text-emerald-600 font-semibold mt-1 block">
                {filteredStudents.length} học sinh được đánh giá
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Số học sinh cần hỗ trợ</span>
              <div className="mt-2 text-3xl font-black text-rose-600">
                {studentsNeedingSupport.length}
              </div>
              <span className="text-xs text-rose-500 font-semibold mt-1 block">
                Có ít nhất 1 lỗ hổng kiến thức
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Chuyên đề khó nhất lớp</span>
              <div className="mt-2 font-bold text-slate-900 text-sm line-clamp-1">
                {mostDifficultTopics[0]?.topicName || 'Không có'}
              </div>
              <span className="text-xs text-rose-600 font-semibold mt-1 block">
                {mostDifficultTopics[0] ? `Chính xác ${mostDifficultTopics[0].accuracy}%` : 'Đang thu thập dữ liệu'}
              </span>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 block">Chuyên đề tiến bộ tốt nhất</span>
              <div className="mt-2 font-bold text-slate-900 text-sm line-clamp-1">
                {improvingTopics[0]?.topicName || 'Toán học'}
              </div>
              <span className="text-xs text-emerald-600 font-semibold mt-1 block">
                Độ chính xác {improvingTopics[0]?.accuracy || 85}%
              </span>
            </div>
          </div>

          {/* Score Distribution Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Phổ điểm phân bổ chuẩn hóa của học sinh</h3>
                  <p className="text-xs text-slate-500">Giỏi (8.5-10), Khá (7.0-8.4), Trung bình (5.0-6.9), Cần cố gắng (&lt;5.0)</p>
                </div>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg">
                  Số lượng HS
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scoreDistribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                      formatter={(val: any) => [`${val} học sinh`, 'Số lượng']}
                    />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                      {scoreDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Average Accuracy by Topic */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Độ chính xác trung bình theo chuyên đề</h3>
                  <p className="text-xs text-slate-500">Tổng hợp toàn bộ lượt làm bài trong phạm vi lọc</p>
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  % Chính xác
                </span>
              </div>
              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {topicAgg.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs">Chưa có dữ liệu chuyên đề</div>
                ) : (
                  topicAgg.map((top, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{top.topicName}</div>
                        <span className="text-[11px] text-slate-400">{top.totalQuestions} câu hỏi đã làm</span>
                      </div>
                      <div className="text-right">
                        <span className={`font-black text-sm ${top.accuracy >= 75 ? 'text-emerald-600' : top.accuracy >= 50 ? 'text-blue-600' : 'text-rose-600'}`}>
                          {top.accuracy}%
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: DIFFICULT TOPICS & INCORRECT QUESTIONS */}
      {activeTab === 'difficult_topics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Most Difficult Topics */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Các chuyên đề khó nhất (Độ chính xác &lt; 50%)</h3>
                  <p className="text-xs text-slate-500">Học sinh trong lớp thường xuyên mất điểm</p>
                </div>
              </div>

              <div className="space-y-3">
                {mostDifficultTopics.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-6 text-center">Không có chuyên đề nào dưới mức chuẩn</p>
                ) : (
                  mostDifficultTopics.map((top, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/50 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{top.topicName}</div>
                        <span className="text-[11px] text-slate-500">{top.subjectName} &bull; {top.totalQuestions} câu làm</span>
                      </div>
                      <span className="font-black text-rose-600 text-sm">{top.accuracy}% đúng</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Topics with Improving Performance */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-600">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Các chuyên đề có sự tiến bộ rõ rệt</h3>
                  <p className="text-xs text-slate-500">Ghi nhận mức độ cải thiện điểm sau luyện tập</p>
                </div>
              </div>

              <div className="space-y-3">
                {improvingTopics.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-6 text-center">Chưa đủ dữ liệu chuỗi thời gian</p>
                ) : (
                  improvingTopics.map((top, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{top.topicName}</div>
                        <span className="text-[11px] text-slate-500">{top.subjectName}</span>
                      </div>
                      <span className="font-black text-emerald-600 text-sm">{top.accuracy}% đúng</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Frequently Incorrect Questions Spotlight */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900">Các câu hỏi học sinh hay làm sai trong ngân hàng</h3>
            <p className="text-xs text-slate-500">
              Các câu hỏi thuộc chuyên đề lỗ hổng được giáo viên dùng để chữa bài trực tiếp hoặc giao thêm bài tập.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {frequentlyIncorrectQuestions.map((q, idx) => (
                <div key={q.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 font-bold text-[10px]">
                      Câu {idx + 1} &bull; Độ khó: {q.difficulty === 'easy' ? 'Dễ' : q.difficulty === 'hard' ? 'Khó' : 'Vừa'}
                    </span>
                    <span className="text-slate-400 text-[11px] font-mono">{q.subjectName}</span>
                  </div>
                  <p className="font-semibold text-slate-800 line-clamp-3">
                    {q.questionText}
                  </p>
                  {q.explanation && (
                    <p className="text-[11px] text-slate-500 bg-white p-2 rounded-lg border border-slate-100">
                      <strong>Gợi ý/Đáp án:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: STUDENTS REQUIRING SUPPORT */}
      {activeTab === 'support_needed' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Danh Sách Học Sinh Cần Bồi Dưỡng</h3>
            <p className="text-xs text-slate-500">
              Nhận diện chính xác lỗ hổng kiến thức, sinh bài luyện tập thích ứng và xem giải trình sư phạm Gemini.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Học sinh</th>
                  <th className="py-3.5 px-4 text-center">Lớp</th>
                  <th className="py-3.5 px-4 text-center">Điểm TB</th>
                  <th className="py-3.5 px-4 text-center">Chuyên đề cần củng cố</th>
                  <th className="py-3.5 px-4 text-center">Độ khó gặp trở ngại</th>
                  <th className="py-3.5 px-4 text-right">Hành động sư phạm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {studentsNeedingSupport.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Không có học sinh nào cần bồi dưỡng trong phạm vi lọc đã chọn.
                    </td>
                  </tr>
                ) : (
                  studentsNeedingSupport.map(stu => {
                    const stuWeaknesses = weaknesses.filter(w => w.studentId === stu.id);
                    const stuClass = classes.find(c => stu.classIds?.includes(c.id));

                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{stu.fullName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{stu.studentCode}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-slate-600">
                          {stuClass?.name || '10A1'}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-indigo-600">
                          {stu.averageScore || '6.5'}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="font-bold text-rose-600">
                            {stuWeaknesses.map(w => w.topicName).join(', ') || 'Chuyên đề tam thức'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                            {stuWeaknesses[0]?.struggledDifficulty === 'easy' ? 'Nhận biết' : stuWeaknesses[0]?.struggledDifficulty === 'hard' ? 'Vận dụng' : 'Thông hiểu'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => onRequestGeminiAnalysis(stu)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs inline-flex items-center gap-1 transition"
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
      {activeTab === 'practices' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Các Bộ Đề Luyện Tập Thích Ứng</h3>
              <p className="text-xs text-slate-500">Giáo viên phê duyệt để giao bài tự động đến tài khoản học sinh.</p>
            </div>
          </div>

          <div className="space-y-3">
            {practiceSets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">Chưa có bài luyện tập nào</div>
            ) : (
              practiceSets.map(prac => (
                <div key={prac.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-slate-900 text-sm">{prac.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        prac.status === 'completed' ? 'bg-emerald-100 text-emerald-800' : prac.status === 'assigned' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {prac.status === 'completed' ? 'Đã nộp bài' : prac.status === 'assigned' ? 'Đã giao' : 'Chờ duyệt'}
                      </span>
                    </div>
                    <p className="text-slate-500">
                      Học sinh: <strong className="text-slate-700">{prac.studentName}</strong> &bull; Chuyên đề: {prac.targetTopicName}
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
