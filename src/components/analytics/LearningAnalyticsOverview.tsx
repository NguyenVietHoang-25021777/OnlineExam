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
  RefreshCw,
  PlusCircle,
  FileCheck
} from 'lucide-react';
import { StudentTopicStat, StudentWeakness, MasteryStatus, Question, PersonalizedPracticeSet } from '../../types';

interface LearningAnalyticsOverviewProps {
  studentName?: string;
  topicStats: StudentTopicStat[];
  weaknesses: StudentWeakness[];
  practiceSets?: PersonalizedPracticeSet[];
  onGeneratePractice?: (weakness: StudentWeakness) => void;
  onRequestAiExplanation?: () => void;
  isAiLoading?: boolean;
}

export const LearningAnalyticsOverview: React.FC<LearningAnalyticsOverviewProps> = ({
  studentName = 'Học sinh',
  topicStats,
  weaknesses,
  practiceSets = [],
  onGeneratePractice,
  onRequestAiExplanation,
  isAiLoading = false
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Filter topics
  const filteredStats = topicStats.filter(t => {
    const matchSub = selectedSubject === 'all' || t.subjectId === selectedSubject;
    const matchStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchSub && matchStatus;
  });

  const getStatusBadge = (status: MasteryStatus) => {
    switch (status) {
      case 'Strong':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Vững vàng (Strong)
          </span>
        );
      case 'Developing':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
            Đang tiến bộ (Developing)
          </span>
        );
      case 'Needs improvement':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200 animate-pulse">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            Cần củng cố (Needs improvement)
          </span>
        );
      case 'Insufficient data':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
            <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
            Chưa đủ dữ liệu (Insufficient data)
          </span>
        );
    }
  };

  const getTrendIcon = (trend: 'improving' | 'declining' | 'stable') => {
    if (trend === 'improving') {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-semibold">
          <TrendingUp className="w-3.5 h-3.5" /> Tiến bộ
        </span>
      );
    }
    if (trend === 'declining') {
      return (
        <span className="inline-flex items-center gap-1 text-rose-600 text-xs font-semibold">
          <TrendingDown className="w-3.5 h-3.5" /> Giảm sút
        </span>
      );
    }
    return <span className="text-slate-400 text-xs font-medium">— Ổn định</span>;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / AI Advisory */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white relative overflow-hidden shadow-xl border border-indigo-900/50">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Brain className="w-3.5 h-3.5 text-indigo-400" />
              <span>SmartExam Phase 4: Phân Tích Năng Lực & Phát Hiện Lỗ Hổng Bằng AI</span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              Báo cáo năng lực học tập: {studentName}
            </h2>
            <p className="text-xs md:text-sm text-slate-300 max-w-2xl">
              Hệ thống đánh giá độ chuẩn xác qua từng chuyên đề, phân loại độ khó (Nhận biết - Thông hiểu - Vận dụng) và nhận diện các lỗi lặp lại dựa trên chứng cứ thực tế.
            </p>
          </div>

          {onRequestAiExplanation && (
            <button
              onClick={onRequestAiExplanation}
              disabled={isAiLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25 transition disabled:opacity-50 shrink-0"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{isAiLoading ? 'Gemini đang phân tích...' : 'Giải trình chuyên sâu Gemini'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Weakness Detection Highlights */}
      {weaknesses.length > 0 && (
        <div className="p-6 rounded-3xl bg-white border border-rose-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Lỗ hổng kiến thức phát hiện ({weaknesses.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Chỉ kết luận khi có đủ bằng chứng (≥ 4 câu hỏi) và tỉ lệ đúng dưới 50%.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {weaknesses.map(w => (
              <div
                key={w.id}
                className="p-4 rounded-2xl border border-rose-200 bg-rose-50/40 hover:bg-rose-50/70 transition flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-200/80 text-rose-800">
                      {w.subjectName || 'Môn học'}
                    </span>
                    <span className="text-[11px] font-semibold text-rose-600">
                      Độ khó: {w.struggledDifficulty === 'easy' ? 'Nhận biết' : w.struggledDifficulty === 'hard' ? 'Vận dụng' : 'Thông hiểu'}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 line-clamp-1">{w.topicName}</h4>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {w.errorPatternDescription || 'Tỉ lệ mắc lỗi lặp lại cao trong các bài kiểm tra gần đây.'}
                  </p>
                </div>

                {onGeneratePractice && (
                  <button
                    onClick={() => onGeneratePractice(w)}
                    className="mt-4 w-full py-2 px-3 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-1.5 shadow-sm transition"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Tạo bài luyện tập cá nhân hóa</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Topic Mastery Stats Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Chi tiết độ chính xác theo chuyên đề</h3>
            <p className="text-xs text-slate-500">
              Phân tích độ chính xác theo 4 mức độ: Vững vàng, Đang tiến bộ, Cần củng cố và Chưa đủ dữ liệu.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="Strong">Vững vàng (Strong)</option>
              <option value="Developing">Đang tiến bộ (Developing)</option>
              <option value="Needs improvement">Cần củng cố (Needs improvement)</option>
              <option value="Insufficient data">Chưa đủ dữ liệu (Insufficient data)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">Chuyên đề / Chủ đề</th>
                <th className="py-3.5 px-4 text-center">Tổng câu</th>
                <th className="py-3.5 px-4 text-center">Đúng / Sai</th>
                <th className="py-3.5 px-4 text-center">Tỉ lệ đúng (%)</th>
                <th className="py-3.5 px-4 text-center">Nhận biết</th>
                <th className="py-3.5 px-4 text-center">Thông hiểu</th>
                <th className="py-3.5 px-4 text-center">Vận dụng</th>
                <th className="py-3.5 px-4 text-center">Xu hướng</th>
                <th className="py-3.5 px-4 text-center">Đánh giá chuẩn hóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredStats.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Chưa có thống kê chuyên đề nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredStats.map(st => (
                  <tr key={st.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{st.topicName}</div>
                      <div className="text-[11px] text-slate-400">{st.subjectName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800">
                      {st.totalQuestions}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="text-emerald-600 font-bold">{st.correctAnswers}</span> /{' '}
                      <span className="text-rose-500 font-bold">{st.incorrectAnswers}</span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5 font-bold">
                        <span className={st.accuracyRate >= 75 ? 'text-emerald-600' : st.accuracyRate >= 50 ? 'text-blue-600' : 'text-rose-600'}>
                          {st.accuracyRate}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="text-slate-600 font-semibold">{st.easyQuestions?.accuracy || 0}%</span>
                      <span className="text-[10px] text-slate-400 block">({st.easyQuestions?.correct || 0}/{st.easyQuestions?.total || 0})</span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="text-slate-600 font-semibold">{st.mediumQuestions?.accuracy || 0}%</span>
                      <span className="text-[10px] text-slate-400 block">({st.mediumQuestions?.correct || 0}/{st.mediumQuestions?.total || 0})</span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="text-slate-600 font-semibold">{st.hardQuestions?.accuracy || 0}%</span>
                      <span className="text-[10px] text-slate-400 block">({st.hardQuestions?.correct || 0}/{st.hardQuestions?.total || 0})</span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {getTrendIcon(st.trend)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {getStatusBadge(st.status)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
