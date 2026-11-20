import React, { useState } from 'react';
import {
  X,
  Eye,
  ShieldCheck,
  BookOpen,
  Award,
  FileText,
  Tag,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { Question } from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';

interface QuestionPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  question: Question | null;
}

export const QuestionPreviewModal: React.FC<QuestionPreviewModalProps> = ({
  isOpen,
  onClose,
  question
}) => {
  const [viewMode, setViewMode] = useState<'teacher' | 'student'>('teacher');
  const [selectedStudentOption, setSelectedStudentOption] = useState<string | null>(null);

  if (!isOpen || !question) return null;

  const typeLabel = {
    single_choice: 'Trắc nghiệm 1 đáp án',
    multiple_choice: 'Trắc nghiệm nhiều đáp án',
    true_false: 'Đúng / Sai',
    fill_in_the_blank: 'Điền khuyết',
    numeric: 'Trả lời số',
    short_answer: 'Trả lời ngắn',
    essay: 'Tự luận'
  }[question.questionType] || question.questionType;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header with View Mode Switcher */}
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <h2 className="text-base font-bold">Xem Trước Câu Hỏi</h2>
            <div className="flex bg-slate-800 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setViewMode('teacher')}
                className={`px-3 py-1 rounded-lg transition-colors flex items-center space-x-1.5 ${
                  viewMode === 'teacher'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Góc nhìn Giáo viên (Kèm đáp án)</span>
              </button>
              <button
                onClick={() => setViewMode('student')}
                className={`px-3 py-1 rounded-lg transition-colors flex items-center space-x-1.5 ${
                  viewMode === 'student'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Góc nhìn Học sinh (Đề thi)</span>
              </button>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Question Metadata Bar */}
          <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pb-3 border-b border-slate-100 gap-2">
            <div className="flex items-center space-x-2">
              <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">
                {question.subjectName}
              </span>
              <span className="font-semibold text-slate-600">
                {typeLabel}
              </span>
              <span>&bull;</span>
              <span className="font-semibold text-indigo-600">
                {question.points} điểm
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  question.difficulty === 'easy'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : question.difficulty === 'medium'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {question.difficulty === 'easy' ? 'Mức: Nhận biết' : question.difficulty === 'medium' ? 'Mức: Thông hiểu' : 'Mức: Vận dụng cao'}
              </span>

              {viewMode === 'teacher' && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                  Sử dụng: {question.usageCount || 0} lần
                </span>
              )}
            </div>
          </div>

          {/* Question Text */}
          <div className="text-sm font-semibold text-slate-900 leading-relaxed bg-slate-50/60 p-4 rounded-xl border border-slate-200/60 space-y-3">
            <MathRenderer content={question.questionText || question.content || ''} />
            <DiagramRenderer diagrams={question.diagrams} images={question.images} />
          </div>

          {/* Options List */}
          {['single_choice', 'multiple_choice', 'true_false'].includes(question.questionType) && (
            <div className="space-y-2.5">
              {question.options.map((opt) => {
                const isCorrect = opt.isCorrect || question.correctAnswer === opt.id;
                const isSelectedByStudent = selectedStudentOption === opt.id;

                return (
                  <div
                    key={opt.id}
                    onClick={() => {
                      if (viewMode === 'student') setSelectedStudentOption(opt.id);
                    }}
                    className={`p-3 rounded-xl border text-xs flex items-start space-x-3 transition-all ${
                      viewMode === 'teacher' && isCorrect
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold ring-1 ring-emerald-200'
                        : viewMode === 'student' && isSelectedByStudent
                        ? 'bg-blue-50 border-blue-500 text-blue-900 font-semibold'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                    } ${viewMode === 'student' ? 'cursor-pointer' : ''}`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                        viewMode === 'teacher' && isCorrect
                          ? 'bg-emerald-600 text-white'
                          : viewMode === 'student' && isSelectedByStudent
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {opt.id}
                    </span>
                    <div className="flex-1 min-w-0 pt-0.5 space-y-1.5">
                      {(opt.text || opt.content) && (
                        <MathRenderer content={opt.text || opt.content || ''} />
                      )}
                      {opt.diagrams && opt.diagrams.length > 0 && (
                        <DiagramRenderer diagrams={opt.diagrams} compact variant="option" />
                      )}
                    </div>
                    {viewMode === 'teacher' && isCorrect && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md shrink-0">
                        Đáp án đúng
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Student interactive prompt for non-choice questions */}
          {viewMode === 'student' && !['single_choice', 'multiple_choice', 'true_false'].includes(question.questionType) && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <label className="block text-slate-600 font-semibold mb-2">Nhập câu trả lời của bạn vào đây:</label>
              <textarea
                rows={3}
                placeholder="Nhập kết quả hoặc bài làm tự luận..."
                className="w-full p-2.5 text-xs border border-slate-300 rounded-xl bg-white"
              />
            </div>
          )}

          {/* Teacher Only: Answer Key & Explanation */}
          {viewMode === 'teacher' && (
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-2 text-xs">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
                <span className="font-bold text-indigo-950">Đáp án chính thức (Bảo mật giáo viên):</span>
                <span className="font-mono font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-md border border-indigo-200">
                  {typeof question.correctAnswer === 'string'
                    ? question.correctAnswer
                    : JSON.stringify(question.correctAnswer || 'Chưa cung cấp')}
                </span>
              </div>

              {question.explanation && (
                <div className="pt-2 text-slate-700">
                  <strong className="text-indigo-950">Lời giải chi tiết:</strong>
                  <div className="mt-1 p-2.5 bg-white rounded-xl border border-indigo-100">
                    <MathRenderer content={question.explanation} />
                  </div>
                </div>
              )}

              {question.sourceFileName && (
                <p className="text-[11px] text-slate-500 pt-1">
                  Nguồn tệp gốc: <strong className="text-slate-700">{question.sourceFileName}</strong>{' '}
                  {question.sourcePage && `(Trang ${question.sourcePage})`}
                </p>
              )}
            </div>
          )}

          {/* Tags */}
          {question.tags && question.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {question.tags.map((t, idx) => (
                <span key={idx} className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition-colors"
          >
            Đóng xem trước
          </button>
        </div>
      </div>
    </div>
  );
};
