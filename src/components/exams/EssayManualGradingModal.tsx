import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Award,
  BookOpen,
  Send,
  Loader2,
  FileText,
  UserCheck
} from 'lucide-react';
import { Question, ExamAttempt } from '../../types';
import { auth } from '../../firebase/config';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';

interface EssayManualGradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  examTitle: string;
  studentName: string;
  attempt: ExamAttempt;
  questions: Question[];
  onSaveGrading: (attemptId: string, updatedScores: Record<string, number>, teacherFeedback: string) => Promise<void>;
}

export const EssayManualGradingModal: React.FC<EssayManualGradingModalProps> = ({
  isOpen,
  onClose,
  examTitle,
  studentName,
  attempt,
  questions,
  onSaveGrading
}) => {
  const essayQuestions = questions.filter(q => (q.questionType || q.type) === 'essay');

  const [scores, setScores] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<string>(attempt?.feedback || '');
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, {
    suggestedScore: number;
    criteriaMet: string[];
    criteriaMissing: string[];
    strengths: string;
    weaknesses: string;
    feedbackForStudent: string;
    teacherNote: string;
  }>>({});
  const [loadingAi, setLoadingAi] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !attempt) return;
    const initialScores: Record<string, number> = {};
    for (const q of questions) {
      if ((q.questionType || q.type) !== 'essay') continue;
      const existing =
        attempt.gradingResults?.[q.id] ||
        attempt.questionGradingResults?.find(r => r.questionId === q.id);
      const existingPts = existing?.earnedPoints ?? existing?.score;
      if (typeof existingPts === 'number' && Number.isFinite(existingPts)) {
        initialScores[q.id] = existingPts;
      }
    }
    setScores(initialScores);
    setFeedback(attempt.feedback || '');
    setAiSuggestions({});
    setErrorMsg(null);
  }, [isOpen, attempt?.id]);

  if (!isOpen) return null;

  const handleRequestAiSuggestion = async (q: Question) => {
    setErrorMsg(null);
    const studentAns = attempt.answers?.[q.id]?.answer || '';
    if (!studentAns) {
      setErrorMsg('Học sinh chưa điền bài làm cho câu hỏi này.');
      return;
    }

    setLoadingAi(prev => ({ ...prev, [q.id]: true }));
    try {
      const token = await auth.currentUser?.getIdToken().catch(() => null);
      const res = await fetch('/api/grading/essay-ai-suggestion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          questionText: q.questionText,
          studentAnswer: studentAns,
          maxScore: q.points || 2,
          essayRubric: q.explanation || 'Chấm điểm tính đúng đắn và lập luận logic.',
          sampleSolution: q.correctAnswer || ''
        })
      });

      const data = await res.json();
      if (data.success) {
        setAiSuggestions(prev => ({
          ...prev,
          [q.id]: data
        }));
      } else {
        setErrorMsg(data.error || 'Không thể lấy gợi ý từ AI.');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Lỗi kết nối khi gọi AI chấm tự luận.');
    } finally {
      setLoadingAi(prev => ({ ...prev, [q.id]: false }));
    }
  };

  const applySuggestedScore = (questionId: string, score: number) => {
    setScores(prev => ({
      ...prev,
      [questionId]: score
    }));
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await onSaveGrading(attempt.id, scores, feedback);
      onClose();
    } catch (e: any) {
      console.error(e);
      setErrorMsg('Lỗi khi lưu điểm chấm.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600/30 text-indigo-400 rounded-xl border border-indigo-500/30">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Chấm Tự Luận & Đánh Giá Giáo Viên</h3>
              <p className="text-xs text-slate-400">
                Bài thi: <span className="text-slate-200 font-medium">{examTitle}</span> • Học sinh:{' '}
                <span className="text-indigo-300 font-medium">{studentName}</span>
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

        {/* Notice on AI Role */}
        <div className="px-6 py-2.5 bg-amber-50 border-b border-amber-200/60 flex items-center gap-2 text-xs text-amber-800">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Lưu ý nghiệp vụ:</strong> Gemini AI chỉ hỗ trợ đưa ra điểm số và nhận xét <strong>gợi ý tham khảo</strong> dựa theo rubric. Giáo viên luôn là người quyết định và xác nhận điểm số cuối cùng.
          </span>
        </div>

        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700 font-bold">✕</button>
          </div>
        )}

        {/* Content list of essay questions */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {essayQuestions.length === 0 ? (
            <div className="text-center py-12 text-slate-500">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
              <p className="font-semibold text-slate-700">Đề thi này không có câu hỏi tự luận cần chấm thủ công.</p>
              <p className="text-xs text-slate-400">Tất cả các câu hỏi trắc nghiệm đã được máy chủ chấm tự động chuẩn xác.</p>
            </div>
          ) : (
            essayQuestions.map((q, idx) => {
              const maxPoints = q.points || 2;
              const studentAns = String(attempt.answers?.[q.id]?.answer || 'Chưa có bài làm.');
              const aiData = aiSuggestions[q.id];
              const isAiLoading = loadingAi[q.id];
              const currentScore = scores[q.id] !== undefined ? scores[q.id] : 0;

              return (
                <div key={q.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-700">
                      Câu {idx + 1} (Tự luận - Tối đa {maxPoints} điểm)
                    </span>
                    <button
                      onClick={() => handleRequestAiSuggestion(q)}
                      disabled={isAiLoading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-sm transition disabled:opacity-50"
                    >
                      {isAiLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Gemini đang phân tích rubric...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>Gemini gợi ý điểm</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Question content */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Nội dung câu hỏi:</h4>
                    <div className="text-sm font-medium text-slate-800 bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                      <MathRenderer content={q.questionText || q.content || ''} />
                      <DiagramRenderer diagrams={q.diagrams} images={q.images} compact />
                    </div>
                  </div>

                  {/* Rubric */}
                  {q.explanation && (
                    <div className="text-xs bg-amber-50/60 border border-amber-200/60 p-3 rounded-xl text-amber-900">
                      <strong className="text-amber-800">Hướng dẫn chấm / Rubric của giáo viên:</strong>{' '}
                      <MathRenderer content={q.explanation} />
                    </div>
                  )}

                  {/* Student Answer */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Bài làm của học sinh:</h4>
                    <div className="text-sm text-slate-900 bg-white p-3.5 rounded-xl border border-slate-200 whitespace-pre-wrap">
                      <MathRenderer content={studentAns} />
                    </div>
                  </div>

                  {/* AI Suggestion Box */}
                  {aiData && (
                    <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-50/80 to-purple-50/80 border border-indigo-200 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-bold text-indigo-900">
                          <Sparkles className="w-4 h-4 text-indigo-600" />
                          <span>Gợi ý từ Gemini 3.8 Flash: {aiData.suggestedScore} / {maxPoints} điểm</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => applySuggestedScore(q.id, aiData.suggestedScore)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-xs text-[11px]"
                        >
                          Áp dụng mức điểm này
                        </button>
                      </div>

                      {aiData.criteriaMet && aiData.criteriaMet.length > 0 && (
                        <p className="text-emerald-700">
                          <strong>✓ Ý đạt:</strong> {aiData.criteriaMet.join('; ')}
                        </p>
                      )}
                      {aiData.criteriaMissing && aiData.criteriaMissing.length > 0 && (
                        <p className="text-rose-700">
                          <strong>✗ Ý còn thiếu:</strong> {aiData.criteriaMissing.join('; ')}
                        </p>
                      )}
                      {aiData.teacherNote && (
                        <p className="text-slate-600 italic">
                          <strong>Ghi chú sư phạm:</strong> {aiData.teacherNote}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Teacher final score confirmation */}
                  <div className="flex items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
                    <label className="text-xs font-bold text-slate-700">
                      Điểm giáo viên xác nhận (0 - {maxPoints}):
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={maxPoints}
                      step={0.25}
                      value={currentScore}
                      onChange={(e) => setScores({ ...scores, [q.id]: parseFloat(e.target.value) || 0 })}
                      className="w-24 px-3 py-1.5 text-sm font-bold text-indigo-600 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <span className="text-xs text-slate-400">/ {maxPoints} điểm</span>
                  </div>
                </div>
              );
            })
          )}

          {/* Overall teacher feedback */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Nhận xét chung của giáo viên cho bài thi này:
            </label>
            <textarea
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Nhập lời khen ngợi, nhắc nhở hoặc hướng dẫn học sinh cải thiện..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Học sinh sẽ nhận thông báo điểm tự luận và nhận xét sau khi giáo viên lưu.
          </p>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800"
            >
              Đóng
            </button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md transition disabled:opacity-50 flex items-center gap-1.5"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
              <span>Xác nhận & Lưu điểm chấm</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
