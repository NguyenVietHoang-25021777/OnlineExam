import React, { useState } from 'react';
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
  BookOpen
} from 'lucide-react';
import { StudentTopicStat, StudentWeakness, Student, ClassRoom, Question, PersonalizedPracticeSet } from '../../types';

interface TeacherAnalyticsViewProps {
  students: Student[];
  classes: ClassRoom[];
  topicStats: StudentTopicStat[];
  weaknesses: StudentWeakness[];
  practiceSets: PersonalizedPracticeSet[];
  questionBank: Question[];
  onGeneratePractice: (weakness: StudentWeakness) => void;
  onAssignPractice: (practiceId: string) => Promise<void>;
  onRequestGeminiAnalysis: (student: Student) => void;
  onOpenManualGrading?: () => void;
  onSeedAnalytics?: () => void;
  isSeeding?: boolean;
}

export const TeacherAnalyticsView: React.FC<TeacherAnalyticsViewProps> = ({
  students,
  classes,
  topicStats,
  weaknesses,
  practiceSets,
  questionBank,
  onGeneratePractice,
  onAssignPractice,
  onRequestGeminiAnalysis,
  onOpenManualGrading,
  onSeedAnalytics,
  isSeeding = false
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [searchStudent, setSearchStudent] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'students_support' | 'practices'>('overview');

  // Filter students based on class & search
  const filteredStudents = students.filter(s => {
    const matchClass = selectedClassId === 'all' || s.classIds?.includes(selectedClassId);
    const matchQuery = !searchStudent || s.fullName.toLowerCase().includes(searchStudent.toLowerCase()) || s.studentCode.toLowerCase().includes(searchStudent.toLowerCase());
    return matchClass && matchQuery;
  });

  // Students needing support (have >= 1 weakness detected)
  const studentsWithWeakness = filteredStudents.filter(s =>
    weaknesses.some(w => w.studentId === s.id)
  );

  // Class-wide topic accuracy aggregation
  const topicMap: Record<string, { topicName: string; totalQuestions: number; correctAnswers: number; count: number }> = {};
  topicStats.forEach(st => {
    if (!topicMap[st.topicName]) {
      topicMap[st.topicName] = { topicName: st.topicName, totalQuestions: 0, correctAnswers: 0, count: 0 };
    }
    topicMap[st.topicName].totalQuestions += st.totalQuestions;
    topicMap[st.topicName].correctAnswers += st.correctAnswers;
    topicMap[st.topicName].count++;
  });

  const classWeakTopics = Object.values(topicMap).map(t => {
    const acc = t.totalQuestions > 0 ? Math.round((t.correctAnswers / t.totalQuestions) * 100) : 0;
    return {
      topicName: t.topicName,
      accuracy: acc,
      totalQuestions: t.totalQuestions,
      isLow: acc < 50 && t.totalQuestions >= 5
    };
  }).sort((a, b) => a.accuracy - b.accuracy);

  return (
    <div className="space-y-6">
      {/* Top Banner with Action Controls */}
      <div className="p-6 rounded-3xl bg-slate-900 text-white relative overflow-hidden shadow-xl border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Brain className="w-3.5 h-3.5 text-indigo-400" />
              <span>SmartExam Phase 4: Trung Tâm Phân Tích & Hỗ Trợ Học Tập</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Bảng Giám Sát Năng Lực Học Sinh & Lỗ Hổng Kiến Thức
            </h2>
            <p className="text-xs md:text-sm text-slate-400 max-w-2xl">
              Phát hiện sớm học sinh cần hỗ trợ, chuyên đề cả lớp còn yếu, và sinh bài luyện tập thích ứng 3 tầng độ khó.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onSeedAnalytics && (
              <button
                onClick={onSeedAnalytics}
                disabled={isSeeding}
                className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow-md flex items-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isSeeding ? 'Đang nạp...' : 'Nạp dữ liệu mẫu Phase 4'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex border-b border-slate-800 gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveSubTab('overview')}
            className={`pb-3 transition relative ${
              activeSubTab === 'overview' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tổng quan lớp học & Chuyên đề yếu
            {activeSubTab === 'overview' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>

          <button
            onClick={() => setActiveSubTab('students_support')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeSubTab === 'students_support' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Học sinh cần bồi dưỡng</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30">
              {studentsWithWeakness.length}
            </span>
            {activeSubTab === 'students_support' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>

          <button
            onClick={() => setActiveSubTab('practices')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeSubTab === 'practices' ? 'text-indigo-400 font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Bộ đề luyện tập cá nhân hóa</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              {practiceSets.length}
            </span>
            {activeSubTab === 'practices' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />}
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-slate-500 font-semibold">
            <Filter className="w-4 h-4 text-slate-400" />
            <span>Lọc theo lớp:</span>
          </div>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả lớp học</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Tìm theo tên hoặc mã HS..."
            value={searchStudent}
            onChange={(e) => setSearchStudent(e.target.value)}
            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs w-64 focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* SubTab 1: Overview & Class-wide weak topics */}
      {activeSubTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Class Weak Topics */}
          <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Chuyên đề cần củng cố theo lớp</h3>
                <p className="text-xs text-slate-500">
                  Tổng hợp tỉ lệ làm đúng trên toàn bộ các bài thi và bài tập của học sinh.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {classWeakTopics.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Chưa có dữ liệu thống kê chuyên đề.
                </div>
              ) : (
                classWeakTopics.map((top, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl border border-slate-100 bg-slate-50/60 flex items-center justify-between hover:bg-slate-50 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{top.topicName}</span>
                        {top.isLow && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                            Dưới 50%
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        Số câu đã kiểm tra qua hệ thống: {top.totalQuestions} câu
                      </p>
                    </div>

                    <div className="text-right">
                      <div className={`text-xl font-black ${
                        top.accuracy >= 75 ? 'text-emerald-600' : top.accuracy >= 50 ? 'text-blue-600' : 'text-rose-600'
                      }`}>
                        {top.accuracy}%
                      </div>
                      <span className="text-[11px] text-slate-400">Độ chính xác</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Support Spotlight */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Học sinh cần lưu ý đặc biệt</h3>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Các học sinh có lỗ hổng kiến thức được xác nhận từ nhiều lần làm bài kiểm tra.
              </p>

              <div className="space-y-2.5">
                {studentsWithWeakness.slice(0, 4).map(s => (
                  <div key={s.id} className="p-3 rounded-xl border border-rose-100 bg-rose-50/50 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{s.fullName}</div>
                      <span className="text-[11px] text-slate-500">{s.studentCode}</span>
                    </div>
                    <button
                      onClick={() => onRequestGeminiAnalysis(s)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-[11px] flex items-center gap-1 shadow-xs transition"
                    >
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>AI Phân tích</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => setActiveSubTab('students_support')}
              className="w-full mt-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition flex items-center justify-center gap-1.5"
            >
              <span>Xem danh sách đầy đủ ({studentsWithWeakness.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* SubTab 2: Individual Students Analysis & Support */}
      {activeSubTab === 'students_support' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Danh sách học sinh & Tình trạng năng lực</h3>
              <p className="text-xs text-slate-500">
                Theo dõi chi tiết số lỗ hổng kiến thức, kích hoạt giải trình Gemini AI và giao bài luyện tập khắc phục.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Học sinh</th>
                  <th className="py-3.5 px-4 text-center">Lớp</th>
                  <th className="py-3.5 px-4 text-center">Điểm TB</th>
                  <th className="py-3.5 px-4 text-center">Lỗ hổng phát hiện</th>
                  <th className="py-3.5 px-4 text-center">Bài tập đã giao</th>
                  <th className="py-3.5 px-4 text-right">Thao tác sư phạm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredStudents.map(stu => {
                  const stuWeaknesses = weaknesses.filter(w => w.studentId === stu.id);
                  const stuPractices = practiceSets.filter(p => p.studentId === stu.id);
                  const studentClass = classes.find(c => stu.classIds?.includes(c.id));

                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{stu.fullName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{stu.studentCode}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-600">
                        {studentClass?.name || 'Lớp 10A1'}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-indigo-600">
                        {stu.averageScore !== undefined ? stu.averageScore : '7.5'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {stuWeaknesses.length > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">
                            <AlertTriangle className="w-3 h-3" />
                            {stuWeaknesses.length} lỗ hổng
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            Vững vàng
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="font-bold text-slate-800">{stuPractices.length}</span> bộ đề
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          onClick={() => onRequestGeminiAnalysis(stu)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs inline-flex items-center gap-1 transition"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Gemini Phân Tích</span>
                        </button>

                        {stuWeaknesses.length > 0 && (
                          <button
                            onClick={() => onGeneratePractice(stuWeaknesses[0])}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-1 shadow-sm transition"
                          >
                            <Target className="w-3.5 h-3.5" />
                            <span>Tạo bài luyện tập</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SubTab 3: Practice Sets Management */}
      {activeSubTab === 'practices' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Các bộ đề luyện tập cá nhân hóa</h3>
              <p className="text-xs text-slate-500">
                Giáo viên xem xét số lượng câu hỏi, cấu trúc độ khó và phê duyệt trước khi giao cho học sinh.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {practiceSets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                Chưa có bộ đề luyện tập cá nhân hóa nào được tạo.
              </div>
            ) : (
              practiceSets.map((prac) => (
                <div
                  key={prac.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{prac.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        prac.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : prac.status === 'assigned'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {prac.status === 'completed' ? 'Đã hoàn thành' : prac.status === 'assigned' ? 'Đã giao' : 'Chờ giáo viên duyệt'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Học sinh: <strong className="text-slate-700">{prac.studentName}</strong> • Chuyên đề: {prac.targetTopicName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Phân bổ độ khó: {prac.questionDistribution?.easy || 5} Dễ &bull; {prac.questionDistribution?.medium || 5} Vừa &bull; {prac.questionDistribution?.hard || 3} Khó ({prac.questions?.length || 0} câu)
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {prac.status === 'completed' && (
                      <div className="text-right">
                        <span className="text-xs text-slate-400 block">Kết quả làm bài:</span>
                        <span className="text-lg font-black text-emerald-600">{prac.score}/{prac.maxScore} ({prac.percentage}%)</span>
                      </div>
                    )}

                    {prac.status === 'draft' && (
                      <button
                        onClick={() => onAssignPractice(prac.id)}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition"
                      >
                        Phê duyệt & Giao cho học sinh
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
