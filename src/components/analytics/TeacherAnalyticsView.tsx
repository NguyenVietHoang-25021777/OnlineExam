import React, { useState, useMemo } from 'react';
import {
  Brain,
  Sparkles,
  AlertTriangle,
  Target,
  CheckCircle2,
  Search,
  Filter,
  ArrowRight,
  Info,
  FileCheck,
  RefreshCw,
  Clock,
  TrendingDown,
  TrendingUp
} from 'lucide-react';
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

interface TeacherAnalyticsViewProps {
  students: Student[];
  classes: ClassRoom[];
  subjects?: Subject[];
  topics?: Topic[];
  examinations?: Examination[];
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
  onOpenManualGrading?: () => void;
  onSeedAnalytics?: () => void;
  isSeeding?: boolean;
}

export const TeacherAnalyticsView: React.FC<TeacherAnalyticsViewProps> = ({
  students,
  classes,
  subjects = [],
  topics = [],
  examinations = [],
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
  const [searchStudent, setSearchStudent] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'students_support' | 'practices'>(
    'overview'
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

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
    viewerRole,
    viewerUserId
  ]);

  const { scopeMetadata } = analytics;

  const filteredStudentPerf = useMemo(() => {
    const q = searchStudent.trim().toLowerCase();
    if (!q) return analytics.studentPerformanceList;
    return analytics.studentPerformanceList.filter(
      sp =>
        sp.student.fullName.toLowerCase().includes(q) ||
        (sp.student.studentCode || '').toLowerCase().includes(q)
    );
  }, [analytics.studentPerformanceList, searchStudent]);

  const scopedPracticeSets = useMemo(() => {
    const enrolledIds = new Set(
      analytics.enrolledStudents.flatMap(s => [s.id, ...(s.userId ? [s.userId] : [])])
    );
    return practiceSets.filter(p => {
      const matchStu = enrolledIds.has(p.studentId);
      const matchSub = selectedSubjectId === 'all' || p.subjectId === selectedSubjectId;
      return matchStu && matchSub;
    });
  }, [practiceSets, analytics.enrolledStudents, selectedSubjectId]);

  const handleRefresh = async () => {
    if (!onRefreshData) return;
    setIsRefreshing(true);
    try {
      await onRefreshData();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-3xl bg-slate-900 text-white relative overflow-hidden shadow-xl border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Brain className="w-3.5 h-3.5 text-indigo-400" />
              <span>SmartExam: Trung Tâm Chẩn Đoán Lỗ Hổng & Hỗ Trợ Học Tập Thực Tế</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Bảng Giám Sát Năng Lực Học Sinh & Lỗ Hổng Kiến Thức Theo Lớp
            </h2>
            <p className="text-xs md:text-sm text-slate-400 max-w-2xl">
              Phát hiện học sinh cần hỗ trợ, chuyên đề còn yếu và lỗi sai phổ biến dựa hoàn toàn trên bài kiểm tra và bài tập đã chấm điểm của lớp học đã chọn.
            </p>
          </div>

          {onRefreshData && (
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Đang tải...' : 'Làm mới dữ liệu'}</span>
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex border-b border-slate-800 gap-6 text-xs font-semibold">
          <button
            onClick={() => setActiveSubTab('overview')}
            className={`pb-3 transition relative ${
              activeSubTab === 'overview'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tổng quan lớp học & Chuyên đề yếu
            {activeSubTab === 'overview' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>

          <button
            onClick={() => setActiveSubTab('students_support')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeSubTab === 'students_support'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Học sinh cần bồi dưỡng</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/30">
              {analytics.studentsNeedingSupport.length}
            </span>
            {activeSubTab === 'students_support' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>

          <button
            onClick={() => setActiveSubTab('practices')}
            className={`pb-3 transition relative flex items-center gap-1.5 ${
              activeSubTab === 'practices'
                ? 'text-indigo-400 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Bộ đề luyện tập cá nhân hóa</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              {scopedPracticeSets.length}
            </span>
            {activeSubTab === 'practices' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-400" />
            )}
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-slate-500 font-semibold">
            <Filter className="w-4 h-4 text-slate-400" />
            <span>Lọc theo lớp:</span>
          </div>
          <select
            value={selectedClassId}
            onChange={e => setSelectedClassId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả lớp học ({classes.length})</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-slate-500 font-semibold ml-1">
            <span>Môn học:</span>
          </div>
          <select
            value={selectedSubjectId}
            onChange={e => setSelectedSubjectId(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Tất cả môn học ({subjects.length})</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Tìm theo tên hoặc mã HS..."
            value={searchStudent}
            onChange={e => setSearchStudent(e.target.value)}
            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs w-64 focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Explainability Banner */}
      <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2">
          <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-slate-900">
              Phạm vi: {scopeMetadata.selectedClassName} &bull; {scopeMetadata.selectedSubjectName}
            </span>{' '}
            — Tổng hợp từ <strong>{scopeMetadata.enrolledStudentCount} học sinh</strong> trong lớp ({scopeMetadata.scoredStudentCount} HS đã có điểm),{' '}
            <strong>{scopeMetadata.includedGradedExamsCount} đề thi</strong> và{' '}
            <strong>{scopeMetadata.includedGradedHomeworkCount} bài tập đã chấm điểm</strong>.
          </div>
        </div>
        <div className="text-[11px] text-slate-500 flex items-center gap-1 shrink-0">
          <Clock className="w-3.5 h-3.5" />
          <span>{new Date(scopeMetadata.computedAt).toLocaleTimeString('vi-VN')}</span>
        </div>
      </div>

      {/* Empty State Guard */}
      {!analytics.hasGradedResults && activeSubTab !== 'practices' && (
        <div className="p-10 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto">
            <FileCheck className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900">{EMPTY_GRADED_RESULTS_MESSAGE}</h3>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Chưa có bài kiểm tra hoặc bài tập nào đã chấm điểm cho lớp và môn học đang chọn. Vui lòng tổ chức bài kiểm tra hoặc chấm bài nộp của học sinh để xem chẩn đoán thực tế.
          </p>
        </div>
      )}

      {/* SubTab 1: Overview & Class-wide weak topics */}
      {analytics.hasGradedResults && activeSubTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Class Weak Topics */}
          <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Chuyên đề cần củng cố theo lớp ({scopeMetadata.selectedClassName})
                </h3>
                <p className="text-xs text-slate-500">
                  Tổng hợp tỉ lệ làm đúng trên toàn bộ các câu hỏi đã chấm của học sinh trong lớp.
                </p>
              </div>
            </div>

            {!analytics.hasTopicTags ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
                <strong>Lưu ý:</strong> {TOPIC_TAGS_UNAVAILABLE_MESSAGE}
              </div>
            ) : (
              <div className="space-y-3">
                {analytics.topicPerformanceList.map(top => (
                  <div
                    key={top.topicId}
                    className="p-4 rounded-2xl border border-slate-100 bg-slate-50/60 flex items-center justify-between hover:bg-slate-50 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{top.topicName}</span>
                        {top.accuracy < 50 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                            Dưới 50%
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {top.subjectName} &bull; Đúng {top.correctAnswers}/{top.totalQuestions} câu ({top.studentCount} HS làm bài)
                      </p>
                    </div>

                    <div className="text-right">
                      <div
                        className={`text-xl font-black ${
                          top.accuracy >= 75
                            ? 'text-emerald-600'
                            : top.accuracy >= 50
                            ? 'text-blue-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {top.accuracy}%
                      </div>
                      <span className="text-[11px] text-slate-400">Độ chính xác</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
                Các học sinh có điểm trung bình dưới 5.0, giảm điểm hoặc có chuyên đề đạt dưới 50%.
              </p>

              <div className="space-y-2.5">
                {analytics.studentsNeedingSupport.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-4 text-center">
                    Chưa có học sinh nào dưới ngưỡng đạt trong phạm vi lọc.
                  </p>
                ) : (
                  analytics.studentsNeedingSupport.slice(0, 5).map(sp => (
                    <div
                      key={sp.student.id}
                      className="p-3 rounded-xl border border-rose-100 bg-rose-50/50 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-slate-900">{sp.student.fullName}</div>
                          <span className="text-[11px] text-slate-500">
                            Điểm TB: {sp.averageScore !== null ? `${sp.averageScore.toFixed(2)}/10` : 'N/A'}
                          </span>
                        </div>
                        <button
                          onClick={() =>
                            onRequestGeminiAnalysis(sp.student, {
                              classId: selectedClassId,
                              subjectId: selectedSubjectId
                            })
                          }
                          disabled={sp.totalGradedCount === 0}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-[11px] flex items-center gap-1 shadow-xs transition disabled:opacity-40"
                        >
                          <Sparkles className="w-3 h-3 text-amber-300" />
                          <span>AI Phân tích</span>
                        </button>
                      </div>
                      {sp.supportReasons[0] && (
                        <p className="text-[11px] text-rose-700">{sp.supportReasons[0]}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              onClick={() => setActiveSubTab('students_support')}
              className="w-full mt-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition flex items-center justify-center gap-1.5"
            >
              <span>Xem danh sách đầy đủ ({analytics.studentsNeedingSupport.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* SubTab 2: Individual Students Analysis & Support */}
      {analytics.hasGradedResults && activeSubTab === 'students_support' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Danh sách học sinh & Tình trạng năng lực thực tế
              </h3>
              <p className="text-xs text-slate-500">
                Theo dõi điểm trung bình thực tế, xu hướng điểm số, chứng cứ lỗ hổng kiến thức và kích hoạt giải trình Gemini AI.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Học sinh</th>
                  <th className="py-3.5 px-4 text-center">Lớp</th>
                  <th className="py-3.5 px-4 text-center">Điểm TB (Hệ 10)</th>
                  <th className="py-3.5 px-4 text-center">Xu hướng</th>
                  <th className="py-3.5 px-4">Chẩn đoán & Bằng chứng thực tế</th>
                  <th className="py-3.5 px-4 text-right">Thao tác sư phạm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredStudentPerf.map(sp => {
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
                      <td className="py-3.5 px-4 text-center font-bold text-indigo-600">
                        {sp.averageScore !== null ? (
                          <span>
                            {sp.averageScore.toFixed(2)}{' '}
                            <span className="text-[10px] text-slate-400 font-normal">
                              ({sp.totalGradedCount} bài)
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal italic">Chưa có điểm</span>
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
                          <span className="text-[11px] text-blue-700 font-semibold">Ổn định</span>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        {sp.totalGradedCount === 0 ? (
                          <span className="text-slate-400 italic">Chưa có bài đã chấm</span>
                        ) : sp.needsSupport ? (
                          <div className="space-y-1">
                            {sp.supportReasons.map((r, i) => (
                              <div key={i} className="text-[11px] text-rose-700">
                                • {r}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            Vững vàng ({sp.averageScore?.toFixed(2)}/10)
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
                          className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs inline-flex items-center gap-1 transition disabled:opacity-40"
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
              <h3 className="text-base font-bold text-slate-900">
                Các bộ đề luyện tập cá nhân hóa ({scopedPracticeSets.length})
              </h3>
              <p className="text-xs text-slate-500">
                Giáo viên xem xét số lượng câu hỏi, cấu trúc độ khó và phê duyệt trước khi giao cho học sinh.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {scopedPracticeSets.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                Chưa có bộ đề luyện tập cá nhân hóa nào được tạo trong phạm vi lọc.
              </div>
            ) : (
              scopedPracticeSets.map(prac => (
                <div
                  key={prac.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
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
                          ? 'Đã hoàn thành'
                          : prac.status === 'assigned'
                          ? 'Đã giao'
                          : 'Chờ giáo viên duyệt'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Học sinh: <strong className="text-slate-700">{prac.studentName}</strong> • Chuyên đề:{' '}
                      {prac.targetTopicName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Phân bổ độ khó: {prac.questionDistribution?.easy || 5} Dễ &bull;{' '}
                      {prac.questionDistribution?.medium || 5} Vừa &bull;{' '}
                      {prac.questionDistribution?.hard || 3} Khó ({prac.questions?.length || 0} câu)
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {prac.status === 'completed' && (
                      <div className="text-right">
                        <span className="text-xs text-slate-400 block">Kết quả làm bài:</span>
                        <span className="text-lg font-black text-emerald-600">
                          {prac.score}/{prac.maxScore} ({prac.percentage}%)
                        </span>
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
