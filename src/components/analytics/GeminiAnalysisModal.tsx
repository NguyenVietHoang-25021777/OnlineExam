import React from 'react';
import {
  Sparkles,
  Brain,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  BookOpen,
  ArrowRight,
  TrendingUp,
  FileText,
  UserCheck
} from 'lucide-react';
import { GeminiLearningAnalysis } from '../../types';

interface GeminiAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: GeminiLearningAnalysis | null;
  loading: boolean;
}

export const GeminiAnalysisModal: React.FC<GeminiAnalysisModalProps> = ({
  isOpen,
  onClose,
  analysis,
  loading
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-amber-400 to-indigo-500 text-white rounded-2xl shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Báo Cáo Sư Phạm Trực Tuyến Gemini AI</h3>
              <p className="text-xs text-indigo-200">
                Học sinh: <strong className="text-white">{analysis?.studentName || 'Học sinh'}</strong> • Mô hình: Gemini 3.8 Flash
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto" />
              <h4 className="text-sm font-bold text-slate-800">Gemini đang phân tích bằng chứng học tập thực tế...</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Hệ thống tổng hợp tỉ lệ chính xác, tần suất sai lầm và xu hướng làm bài từ cơ sở dữ liệu để đưa ra giải trình sư phạm khách quan.
              </p>
            </div>
          ) : !analysis ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              Chưa có dữ liệu phân tích học tập.
            </div>
          ) : (
            <>
              {/* Overall Summary */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50/50 border border-indigo-100 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                  <Brain className="w-4 h-4 text-indigo-600" />
                  Đánh giá tổng quan năng lực
                </span>
                <p className="text-sm text-slate-800 leading-relaxed font-medium">
                  {analysis.overallSummary}
                </p>
              </div>

              {/* Knowledge Gaps & Evidence */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  Lỗ hổng kiến thức & Bằng chứng thực tế
                </h4>
                <div className="space-y-2.5">
                  {analysis.knowledgeGaps?.map((gap, i) => (
                    <div key={i} className="p-3.5 rounded-xl border border-rose-200 bg-rose-50/40 text-xs space-y-1">
                      <div className="font-bold text-rose-900">{gap.topicName}</div>
                      <div className="text-slate-700"><strong>Nguyên nhân:</strong> {gap.reason}</div>
                      <div className="text-slate-500 font-mono text-[11px]"><strong>Chứng cứ cơ sở dữ liệu:</strong> {gap.evidence}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recurring Mistakes */}
              {analysis.recurringMistakes && analysis.recurringMistakes.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-amber-500" />
                    Các dạng sai sót lặp lại thường xuyên
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {analysis.recurringMistakes.map((mis, i) => (
                      <div key={i} className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 text-xs space-y-1">
                        <div className="font-bold text-amber-900">{mis.topicName}</div>
                        <div className="text-slate-700">{mis.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Improvements */}
              {analysis.improvements && analysis.improvements.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                    Điểm sáng & Tiến bộ đáng ghi nhận
                  </h4>
                  <div className="space-y-2">
                    {analysis.improvements.map((imp, i) => (
                      <div key={i} className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs text-slate-800 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <strong>{imp.topicName}:</strong> {imp.progress}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Revision recommendations */}
              {analysis.revisionRecommendations && analysis.revisionRecommendations.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-indigo-500" />
                    Chiến lược ôn tập đề xuất
                  </h4>
                  <div className="space-y-2.5">
                    {analysis.revisionRecommendations.map((rec, i) => (
                      <div key={i} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-center justify-between gap-3">
                        <div>
                          <span className="font-bold text-slate-900 block">{rec.topicName}</span>
                          <span className="text-slate-600">{rec.suggestedStrategy}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                          rec.priority === 'high' ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-700'
                        }`}>
                          Ưu tiên {rec.priority}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Teacher Summary */}
              {analysis.teacherSummary && (
                <div className="p-4 rounded-2xl bg-slate-900 text-white text-xs space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-indigo-300">
                    <UserCheck className="w-4 h-4" />
                    <span>Tóm lược sư phạm dành riêng cho Giáo viên:</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {analysis.teacherSummary}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shadow-sm transition"
          >
            Đóng báo cáo
          </button>
        </div>
      </div>
    </div>
  );
};
