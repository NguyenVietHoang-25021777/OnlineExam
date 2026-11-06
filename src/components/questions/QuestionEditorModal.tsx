import React, { useState, useEffect } from 'react';
import {
  X,
  FileQuestion,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Eye,
  Sparkles,
  HelpCircle
} from 'lucide-react';
import { Question, QuestionType, DifficultyLevel, Subject, Topic, Skill, QuestionOption } from '../../types';
import { MathRenderer } from '../common/MathRenderer';

interface QuestionEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  question?: Question | null;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
}

export const QuestionEditorModal: React.FC<QuestionEditorModalProps> = ({
  isOpen,
  onClose,
  onSave,
  question,
  subjects,
  topics,
  skills
}) => {
  const [questionText, setQuestionText] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [skillId, setSkillId] = useState('');
  const [questionType, setQuestionType] = useState<QuestionType>('single_choice');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [options, setOptions] = useState<QuestionOption[]>([
    { id: 'A', text: '', isCorrect: true },
    { id: 'B', text: '', isCorrect: false },
    { id: 'C', text: '', isCorrect: false },
    { id: 'D', text: '', isCorrect: false }
  ]);
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [points, setPoints] = useState(1);
  const [explanation, setExplanation] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [status, setStatus] = useState<'approved' | 'draft' | 'archived'>('approved');
  const [showMathPreview, setShowMathPreview] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (question) {
      setQuestionText(question.questionText);
      setSubjectId(question.subjectId);
      setTopicId(question.topicId || '');
      setSkillId(question.skillId || '');
      setQuestionType(question.questionType);
      setDifficulty(question.difficulty);
      setOptions(question.options?.length ? question.options : [
        { id: 'A', text: '', isCorrect: true },
        { id: 'B', text: '', isCorrect: false },
        { id: 'C', text: '', isCorrect: false },
        { id: 'D', text: '', isCorrect: false }
      ]);
      setCorrectAnswer(typeof question.correctAnswer === 'string' ? question.correctAnswer : JSON.stringify(question.correctAnswer || ''));
      setPoints(question.points || 1);
      setExplanation(question.explanation || '');
      setTagsInput(question.tags?.join(', ') || '');
      setStatus(question.status || 'approved');
    } else {
      setQuestionText('');
      setSubjectId(subjects[0]?.id || '');
      setTopicId('');
      setSkillId('');
      setQuestionType('single_choice');
      setDifficulty('medium');
      setOptions([
        { id: 'A', text: '', isCorrect: true },
        { id: 'B', text: '', isCorrect: false },
        { id: 'C', text: '', isCorrect: false },
        { id: 'D', text: '', isCorrect: false }
      ]);
      setCorrectAnswer('A');
      setPoints(1);
      setExplanation('');
      setTagsInput('');
      setStatus('approved');
    }
    setError('');
  }, [question, isOpen, subjects]);

  if (!isOpen) return null;

  const filteredTopics = topics.filter(t => t.subjectId === subjectId);
  const filteredSkills = skills.filter(s => s.subjectId === subjectId);

  const addOption = () => {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const nextId = letters[options.length] || `opt_${options.length + 1}`;
    setOptions([...options, { id: nextId, text: '', isCorrect: false }]);
  };

  const removeOption = (idx: number) => {
    if (options.length <= 2) {
      setError('Câu hỏi trắc nghiệm cần tối thiểu 2 phương án lựa chọn.');
      return;
    }
    setError('');
    setOptions(options.filter((_, i) => i !== idx));
  };

  const toggleOptionCorrect = (idx: number) => {
    if (questionType === 'single_choice') {
      const updated = options.map((opt, i) => ({
        ...opt,
        isCorrect: i === idx
      }));
      setOptions(updated);
      setCorrectAnswer(options[idx].id);
    } else {
      const updated = [...options];
      updated[idx].isCorrect = !updated[idx].isCorrect;
      setOptions(updated);
      const correctIds = updated.filter(o => o.isCorrect).map(o => o.id);
      setCorrectAnswer(JSON.stringify(correctIds));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) {
      setError('Vui lòng nhập nội dung câu hỏi.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const selectedSubject = subjects.find(s => s.id === subjectId);
      const selectedTopic = topics.find(t => t.id === topicId);
      const selectedSkill = skills.find(s => s.id === skillId);

      const tags = tagsInput
        .split(',')
        .map(t => t.trim())
        .filter(Boolean);

      const payload = {
        questionText: questionText.trim(),
        subjectId,
        subjectName: selectedSubject?.name || 'Môn học chung',
        topicId: topicId || undefined,
        topicName: selectedTopic?.name || undefined,
        skillId: skillId || undefined,
        skillName: selectedSkill?.name || undefined,
        questionType,
        difficulty,
        options: ['single_choice', 'multiple_choice', 'true_false'].includes(questionType) ? options : [],
        correctAnswer: correctAnswer.trim(),
        points: Number(points) || 1,
        explanation: explanation.trim(),
        tags,
        images: question?.images || [],
        status
      };

      await onSave(payload);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Lỗi khi lưu câu hỏi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 to-indigo-800 p-5 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileQuestion className="w-5 h-5 text-blue-200" />
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                {question ? 'Chỉnh Sửa Câu Hỏi' : 'Thêm Câu Hỏi Mới Vào Ngân Hàng'}
              </h2>
              <p className="text-xs text-blue-100">
                Hỗ trợ công thức toán học LaTeX, nhiều dạng câu hỏi và chuẩn hóa đáp án
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-blue-200 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Subject, Topic, Skill selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Môn học *</label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setTopicId('');
                  setSkillId('');
                }}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Chủ đề / Chương</label>
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Chọn chủ đề --</option>
                {filteredTopics.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kỹ năng mục tiêu</label>
              <select
                value={skillId}
                onChange={(e) => setSkillId(e.target.value)}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Chọn kỹ năng --</option>
                {filteredSkills.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Type, Difficulty, Points */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dạng câu hỏi *</label>
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value as any)}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="single_choice">Trắc nghiệm 1 đáp án (A,B,C,D)</option>
                <option value="multiple_choice">Trắc nghiệm nhiều đáp án</option>
                <option value="true_false">Đúng / Sai</option>
                <option value="fill_in_the_blank">Điền khuyết</option>
                <option value="numeric">Trả lời số thực / nguyên</option>
                <option value="short_answer">Trả lời ngắn</option>
                <option value="essay">Tự luận</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mức độ khó *</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="easy">Nhận biết (Dễ)</option>
                <option value="medium">Thông hiểu (Vừa)</option>
                <option value="hard">Vận dụng cao (Khó)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Điểm số</label>
              <input
                type="number"
                step={0.25}
                min={0.25}
                max={10}
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Question Text Area with Formula Preview toggle */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Nội dung câu hỏi <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowMathPreview(!showMathPreview)}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center space-x-1"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showMathPreview ? 'Ẩn xem trước' : 'Xem trước công thức LaTeX ($)'}</span>
              </button>
            </div>

            <textarea
              rows={4}
              required
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="VD: Cho parabol $(P): y = ax^2 + bx + c$. Tìm tọa độ đỉnh của $(P)$ biết..."
              className="w-full p-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono"
            />

            {showMathPreview && questionText && (
              <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Kết quả hiển thị công thức:
                </span>
                <MathRenderer content={questionText} />
              </div>
            )}
          </div>

          {/* Dynamic Options for Choices */}
          {['single_choice', 'multiple_choice', 'true_false'].includes(questionType) && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">
                  Các phương án lựa chọn & Đánh dấu đáp án đúng:
                </label>
                <button
                  type="button"
                  onClick={addOption}
                  className="text-xs text-blue-600 font-semibold hover:text-blue-800 flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm phương án</span>
                </button>
              </div>

              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => toggleOptionCorrect(idx)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                      opt.isCorrect
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                    title="Đánh dấu đáp án đúng"
                  >
                    {opt.id}
                  </button>

                  <input
                    type="text"
                    required
                    value={opt.text}
                    onChange={(e) => {
                      const updated = [...options];
                      updated[idx].text = e.target.value;
                      setOptions(updated);
                    }}
                    placeholder={`Nội dung phương án ${opt.id}...`}
                    className="flex-1 p-2 text-xs border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                  />

                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Numeric / Text Answer Key for non-choice questions */}
          {!['single_choice', 'multiple_choice', 'true_false'].includes(questionType) && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Đáp án chuẩn (Chỉ giáo viên thấy, được bảo vệ riêng):
              </label>
              <input
                type="text"
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
                placeholder="VD: 5.25 hoặc kết quả chuẩn..."
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono"
              />
            </div>
          )}

          {/* Explanation */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lời giải chi tiết / Hướng dẫn chấm
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Giải thích từng bước..."
              className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono"
            />
          </div>

          {/* Tags & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Thẻ từ khóa (Tags, phân cách bằng dấu phẩy)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="VD: Parabol, Cực trị, Python"
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái phát hành</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="approved">Đã duyệt (Sẵn sàng tạo đề thi)</option>
                <option value="draft">Bản nháp (Đang biên soạn)</option>
                <option value="archived">Lưu trữ</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="py-2 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 disabled:opacity-60"
            >
              {loading ? 'Đang lưu...' : question ? 'Cập nhật câu hỏi' : 'Lưu vào Ngân hàng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
