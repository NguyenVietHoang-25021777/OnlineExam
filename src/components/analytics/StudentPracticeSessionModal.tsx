import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Award,
  Send,
  Loader2,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import { PersonalizedPracticeSet, Question } from '../../types';
import { completePracticeSet } from '../../services/dbService';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';

interface StudentPracticeSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  practiceSet: PersonalizedPracticeSet;
  onPracticeFinished: (updated: PersonalizedPracticeSet) => void;
}

export const StudentPracticeSessionModal: React.FC<StudentPracticeSessionModalProps> = ({
  isOpen,
  onClose,
  practiceSet,
  onPracticeFinished
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [result, setResult] = useState<PersonalizedPracticeSet | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const questions = practiceSet.questions || [];
  const currentQ = questions[currentIndex] || questions[0];

  const handleSelectOption = (optId: string) => {
    if (completed) return;
    setAnswers(prev => ({
      ...prev,
      [currentQ.id]: optId
    }));
  };

  const handleTextChange = (val: string) => {
    if (completed) return;
    setAnswers(prev => ({
      ...prev,
      [currentQ.id]: val
    }));
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await completePracticeSet(practiceSet.id, answers);
      setResult(res);
      setCompleted(true);
      onPracticeFinished(res);
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Lỗi khi nộp bài luyện tập.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">
              Luyện Tập Cá Nhân Hóa (Adaptive Practice)
            </span>
            <h3 className="text-base font-bold text-white">{practiceSet.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700 font-bold">✕</button>
            </div>
          )}
          {completed && result ? (
            <div className="text-center py-10 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <Award className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Hoàn Thành Bài Luyện Tập Cá Nhân Hóa!</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Thành tích luyện tập đã được ghi nhận và cập nhật vào thống kê chuyên đề của bạn.
              </p>

              <div className="max-w-xs mx-auto p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-center">
                <span className="text-xs font-semibold text-indigo-700 uppercase">Điểm số đạt được</span>
                <div className="text-4xl font-black text-indigo-600 my-1">
                  {result.score} / {result.maxScore}
                </div>
                <div className="text-xs font-bold text-indigo-900">
                  Tỉ lệ chính xác: {result.percentage}%
                </div>
              </div>

              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-md transition"
              >
                Đóng & Xem Thống Kê Năng Lực Mới
              </button>
            </div>
          ) : questions.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              Bài luyện tập chưa có câu hỏi nào.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Progress & Difficulty bar */}
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-500">
                  Câu hỏi {currentIndex + 1} / {questions.length}
                </span>
                <span className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] ${
                  currentQ.difficulty === 'easy'
                    ? 'bg-emerald-100 text-emerald-700'
                    : currentQ.difficulty === 'hard'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-blue-100 text-blue-700'
                }`}>
                  Độ khó: {currentQ.difficulty === 'easy' ? 'Nhận biết (Dễ)' : currentQ.difficulty === 'hard' ? 'Vận dụng (Khó)' : 'Thông hiểu (Vừa)'}
                </span>
              </div>

              {/* Question Text & Images */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 leading-relaxed space-y-3">
                <MathRenderer content={currentQ.questionText || currentQ.content || ''} />
                <DiagramRenderer
                  diagrams={currentQ.diagrams}
                  images={currentQ.images}
                  compact
                />
              </div>

              {/* Options or Answer Input */}
              {currentQ.options && currentQ.options.length > 0 ? (
                <div className="space-y-2.5">
                  {currentQ.options.map((opt) => {
                    const isSelected = answers[currentQ.id] === opt.id;
                    return (
                      <div
                        key={opt.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectOption(opt.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectOption(opt.id);
                          }
                        }}
                        className={`w-full p-3.5 rounded-2xl border text-left text-xs font-medium transition flex items-start justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-900 shadow-sm'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {opt.id}
                          </span>
                          <div className="flex-1 min-w-0 space-y-1.5 pt-0.5">
                            {(opt.text || opt.content) && (
                              <MathRenderer content={opt.text || opt.content || ''} />
                            )}
                            {opt.diagrams && opt.diagrams.length > 0 && (
                              <DiagramRenderer
                                diagrams={opt.diagrams}
                                compact
                                variant="option"
                              />
                            )}
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Nhập câu trả lời của bạn:
                  </label>
                  <input
                    type="text"
                    value={String(answers[currentQ.id] || '')}
                    onChange={(e) => handleTextChange(e.target.value)}
                    placeholder="Nhập kết quả số hoặc đáp án ngắn..."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer controls */}
        {!completed && questions.length > 0 && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <button
              onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-200 transition disabled:opacity-30 flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Câu trước</span>
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                onClick={() => setCurrentIndex(currentIndex + 1)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition flex items-center gap-1.5 shadow-sm"
              >
                <span>Câu tiếp theo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition flex items-center gap-1.5 shadow-md disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Nộp bài & Chấm điểm</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
