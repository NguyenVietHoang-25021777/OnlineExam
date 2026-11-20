import React, { useState, useEffect } from 'react';
import {
  X,
  FileQuestion,
  Plus,
  Trash2,
  AlertCircle,
  Eye,
} from 'lucide-react';
import {
  Question,
  QuestionType,
  DifficultyLevel,
  Subject,
  Topic,
  Skill,
  QuestionOption,
  QuestionDiagram,
  TrueFalseStatementKey,
} from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import {
  OptionImageInput,
  PasteableQuestionTextarea,
} from '../common/PasteableQuestionFields';
import {
  TRUE_FALSE_STATEMENT_KEYS,
  validateShortAnswerInput,
} from '../../utils/examStandard';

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
    { id: 'A', label: 'A', text: '', content: '', isCorrect: true },
    { id: 'B', label: 'B', text: '', content: '', isCorrect: false },
    { id: 'C', label: 'C', text: '', content: '', isCorrect: false },
    { id: 'D', label: 'D', text: '', content: '', isCorrect: false }
  ]);
  const [statementAnswers, setStatementAnswers] = useState<Record<TrueFalseStatementKey, boolean>>({
    a: true,
    b: false,
    c: true,
    d: false,
  });
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [acceptedAnswersInput, setAcceptedAnswersInput] = useState('');
  const [points, setPoints] = useState(0.25);
  const [explanation, setExplanation] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [diagrams, setDiagrams] = useState<QuestionDiagram[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [status, setStatus] = useState<'approved' | 'draft' | 'archived'>('approved');
  const [showMathPreview, setShowMathPreview] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (question) {
      setQuestionText(question.questionText || question.content || '');
      setSubjectId(question.subjectId);
      setTopicId(question.topicId || '');
      setSkillId(question.skillId || '');
      const qType = question.questionType || question.type || 'single_choice';
      setQuestionType(qType);
      setDifficulty(question.difficulty || 'medium');

      if (qType === 'true_false') {
        const stmts: Record<TrueFalseStatementKey, boolean> = {
          a: question.statementAnswers?.a ?? Boolean(question.options?.[0]?.isCorrect),
          b: question.statementAnswers?.b ?? Boolean(question.options?.[1]?.isCorrect),
          c: question.statementAnswers?.c ?? Boolean(question.options?.[2]?.isCorrect),
          d: question.statementAnswers?.d ?? Boolean(question.options?.[3]?.isCorrect),
        };
        setStatementAnswers(stmts);
        setOptions(
          TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
            const existing = question.options?.[idx];
            const txt = existing?.text ?? existing?.content ?? '';
            return {
              id: key,
              label: key,
              text: txt,
              content: txt,
              isCorrect: stmts[key],
              ...(existing?.diagrams && existing.diagrams.length > 0
                ? { diagrams: existing.diagrams }
                : {}),
            };
          })
        );
      } else {
        setOptions(
          question.options?.length
            ? question.options.map((o) => ({
                ...o,
                text: o.text ?? o.content ?? '',
                content: o.content ?? o.text ?? '',
              }))
            : [
                { id: 'A', label: 'A', text: '', content: '', isCorrect: true },
                { id: 'B', label: 'B', text: '', content: '', isCorrect: false },
                { id: 'C', label: 'C', text: '', content: '', isCorrect: false },
                { id: 'D', label: 'D', text: '', content: '', isCorrect: false },
              ]
        );
      }

      setCorrectAnswer(
        typeof question.correctAnswer === 'string'
          ? question.correctAnswer
          : Array.isArray(question.correctAnswer)
          ? question.correctAnswer[0] || ''
          : ''
      );
      setAcceptedAnswersInput((question.acceptedAnswers || []).join(', '));
      setPoints(question.points || (qType === 'true_false' ? 1.0 : 0.25));
      setExplanation(question.explanation || '');
      setTagsInput(question.tags?.join(', ') || '');
      setDiagrams(Array.isArray(question.diagrams) ? question.diagrams : []);
      setImages(Array.isArray(question.images) ? question.images : []);
      setStatus(question.status || 'approved');
    } else {
      setQuestionText('');
      setSubjectId(subjects[0]?.id || '');
      setTopicId('');
      setSkillId('');
      setQuestionType('single_choice');
      setDifficulty('medium');
      setOptions([
        { id: 'A', label: 'A', text: '', content: '', isCorrect: true },
        { id: 'B', label: 'B', text: '', content: '', isCorrect: false },
        { id: 'C', label: 'C', text: '', content: '', isCorrect: false },
        { id: 'D', label: 'D', text: '', content: '', isCorrect: false }
      ]);
      setStatementAnswers({ a: true, b: false, c: true, d: false });
      setCorrectAnswer('A');
      setAcceptedAnswersInput('');
      setPoints(0.25);
      setExplanation('');
      setTagsInput('');
      setDiagrams([]);
      setImages([]);
      setStatus('approved');
    }
    setError('');
  }, [question, isOpen, subjects]);

  if (!isOpen) return null;

  const filteredTopics = topics.filter(t => t.subjectId === subjectId);
  const filteredSkills = skills.filter(s => s.subjectId === subjectId);

  const handleQuestionTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType);
    if (nextType === 'true_false') {
      setPoints(1.0);
      setOptions(
        TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
          const existing = options[idx];
          const existingTxt = existing?.text ?? existing?.content ?? '';
          return {
            id: key,
            label: key,
            text: existingTxt,
            content: existingTxt,
            isCorrect: statementAnswers[key],
            ...(existing?.diagrams && existing.diagrams.length > 0
              ? { diagrams: existing.diagrams }
              : {}),
          };
        })
      );
    } else if (nextType === 'single_choice' || nextType === 'multiple_choice') {
      setPoints(0.25);
      const labels = ['A', 'B', 'C', 'D'];
      setOptions(
        labels.map((lbl, idx) => {
          const existing = options[idx];
          const existingTxt = existing?.text ?? existing?.content ?? '';
          return {
            id: lbl,
            label: lbl,
            text: existingTxt,
            content: existingTxt,
            isCorrect: idx === 0,
            ...(existing?.diagrams && existing.diagrams.length > 0
              ? { diagrams: existing.diagrams }
              : {}),
          };
        })
      );
      setCorrectAnswer('A');
    } else if (nextType === 'short_answer' || nextType === 'numeric' || nextType === 'fill_in_the_blank') {
      setPoints(0.25);
      setCorrectAnswer('');
    }
  };

  const addOption = () => {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const nextId = letters[options.length] || `opt_${options.length + 1}`;
    setOptions([...options, { id: nextId, label: nextId, text: '', content: '', isCorrect: false }]);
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
    if (questionType === 'single_choice' || questionType === 'multiple_choice') {
      const updated = options.map((opt, i) => ({
        ...opt,
        isCorrect: i === idx
      }));
      setOptions(updated);
      setCorrectAnswer(options[idx].id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim() && diagrams.length === 0 && images.length === 0) {
      setError('Vui lòng nhập nội dung câu hỏi hoặc dán ít nhất 1 hình ảnh minh họa.');
      return;
    }

    if (questionType === 'short_answer' || questionType === 'numeric' || questionType === 'fill_in_the_blank') {
      const valRes = validateShortAnswerInput(correctAnswer, true);
      if (!valRes.valid) {
        setError(valRes.error || 'Đáp án trả lời ngắn phải từ 1 đến 4 ký tự.');
        return;
      }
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

      const acceptedAnswers = acceptedAnswersInput
        .split(',')
        .map(a => a.trim())
        .filter(Boolean);

      const normalizedOptions =
        questionType === 'true_false'
          ? TRUE_FALSE_STATEMENT_KEYS.map((key, idx) => {
              const existing = options[idx];
              const txt = (existing?.text ?? existing?.content ?? '').trim();
              return {
                id: key,
                label: key,
                text: txt,
                content: txt,
                isCorrect: statementAnswers[key],
                ...(existing?.diagrams && existing.diagrams.length > 0
                  ? { diagrams: existing.diagrams }
                  : {}),
              };
            })
          : ['single_choice', 'multiple_choice'].includes(questionType)
          ? options.map((o) => {
              const txt = (o.text ?? o.content ?? '').trim();
              return {
                ...o,
                label: o.label || o.id,
                text: txt,
                content: txt,
                ...(o.diagrams && o.diagrams.length > 0 ? { diagrams: o.diagrams } : {}),
              };
            })
          : [];

      const tfCorrectStr =
        questionType === 'true_false'
          ? TRUE_FALSE_STATEMENT_KEYS.map(
              (k) => `${k}: ${statementAnswers[k] ? 'Đúng' : 'Sai'}`
            ).join(', ')
          : correctAnswer.trim();

      const sectionId =
        questionType === 'true_false'
          ? 'part_2_tf'
          : ['short_answer', 'numeric', 'fill_in_the_blank'].includes(questionType)
          ? 'part_3_short'
          : 'part_1_mcq';

      const payload = {
        questionText: questionText.trim(),
        content: questionText.trim(),
        sectionId,
        subjectId,
        subjectName: selectedSubject?.name || 'Môn học chung',
        topicId: topicId || undefined,
        topicName: selectedTopic?.name || undefined,
        skillId: skillId || undefined,
        skillName: selectedSkill?.name || undefined,
        questionType,
        type: questionType === 'single_choice' ? 'multiple_choice' : questionType,
        difficulty,
        options: normalizedOptions,
        statementAnswers: questionType === 'true_false' ? statementAnswers : undefined,
        correctAnswer: tfCorrectStr,
        acceptedAnswers: acceptedAnswers.length > 0 ? acceptedAnswers : undefined,
        maxLength: ['short_answer', 'numeric', 'fill_in_the_blank'].includes(questionType) ? 4 : undefined,
        points: Number(points) || (questionType === 'true_false' ? 1.0 : 0.25),
        explanation: explanation.trim(),
        tags,
        diagrams: diagrams.length > 0 ? diagrams : undefined,
        images,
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

  const shortVal =
    ['short_answer', 'numeric', 'fill_in_the_blank'].includes(questionType)
      ? validateShortAnswerInput(correctAnswer, true)
      : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 to-indigo-800 p-5 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <FileQuestion className="w-5 h-5 text-blue-200" />
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                {question ? 'Chỉnh Sửa Câu Hỏi & Đáp Án Chuẩn' : 'Thêm Câu Hỏi Mới Vào Ngân Hàng'}
              </h2>
              <p className="text-xs text-blue-100">
                Hỗ trợ LaTeX/KaTeX, Phần I (Trắc nghiệm 0.25đ), Phần II (Đúng/Sai 4 ý a-b-c-d 1.0đ), Phần III (Trả lời ngắn 1–4 ký tự 0.25đ)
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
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
                onChange={(e) => handleQuestionTypeChange(e.target.value as QuestionType)}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="single_choice">Phần I — Trắc nghiệm 1 đáp án (A,B,C,D)</option>
                <option value="true_false">Phần II — Đúng / Sai (4 mệnh đề a,b,c,d)</option>
                <option value="short_answer">Phần III — Trả lời ngắn (1–4 ký tự)</option>
                <option value="multiple_choice">Trắc nghiệm nhiều lựa chọn</option>
                <option value="essay">Tự luận</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mức độ khó *</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full p-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium"
              >
                <option value="easy">Nhận biết (Dễ)</option>
                <option value="medium">Thông hiểu (Vừa)</option>
                <option value="hard">Vận dụng cao (Khó)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Điểm số chuẩn</label>
              <input
                type="number"
                step={0.05}
                min={0.1}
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
                Nội dung câu hỏi (Hỗ trợ LaTeX $...$ và $$...$$) <span className="text-rose-500">*</span>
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

            <PasteableQuestionTextarea
              rows={3}
              required={diagrams.length === 0 && images.length === 0}
              value={questionText}
              onChange={setQuestionText}
              diagrams={diagrams}
              images={images}
              onMediaChange={(nextDiagrams, nextImageUrls) => {
                setDiagrams(nextDiagrams);
                setImages(nextImageUrls);
              }}
              placeholder="VD: Cho hàm số $y = f(x) = x^3 - 3x^2 + 2$. Có thể nhấn Ctrl+V để dán trực tiếp ảnh chụp đề bài..."
              className="w-full p-3 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-mono"
            />

            {showMathPreview && questionText && (
              <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Xem trước công thức Toán học (KaTeX):
                </span>
                <MathRenderer content={questionText} showWarnings />
              </div>
            )}

            {/* Mathematical Diagrams & Attached Images */}
            <div className="mt-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80">
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Hình vẽ Toán học (TikZ / PGFPlots) & Ảnh minh họa:
              </label>
              <DiagramRenderer
                diagrams={diagrams}
                images={images}
                editable
                onChange={(nextDiagrams, nextImageUrls) => {
                  setDiagrams(nextDiagrams);
                  setImages(nextImageUrls);
                }}
              />
            </div>
          </div>

          {/* Part I: Multiple Choice Options */}
          {['single_choice', 'multiple_choice'].includes(questionType) && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-800">
                  Các phương án lựa chọn & Đánh dấu 1 đáp án đúng (Click vào nhãn A/B/C/D):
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
                <div key={idx} className="space-y-1.5">
                  <div className="flex items-start space-x-2">
                    <button
                      type="button"
                      onClick={() => toggleOptionCorrect(idx)}
                      className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition-colors mt-0.5 ${
                        opt.isCorrect
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                      title="Đánh dấu đáp án đúng"
                    >
                      {opt.id}
                    </button>

                    <OptionImageInput
                      required
                      optionLabel={opt.id}
                      value={opt.text ?? opt.content ?? ''}
                      onChange={(nextVal) => {
                        const updated = [...options];
                        updated[idx] = {
                          ...updated[idx],
                          text: nextVal,
                          content: nextVal,
                        };
                        setOptions(updated);
                      }}
                      diagrams={opt.diagrams}
                      onDiagramsChange={(nextDiagrams) => {
                        setOptions((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  diagrams: nextDiagrams.length > 0 ? nextDiagrams : undefined,
                                }
                              : item
                          )
                        );
                      }}
                      placeholder={`Nội dung phương án ${opt.id} (hỗ trợ LaTeX hoặc Ctrl+V dán ảnh)...`}
                      inputClassName="flex-1 p-2 text-xs border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-blue-500"
                    />

                    {options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg mt-0.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {showMathPreview && (opt.text || opt.content) && (
                    <div className="pl-10 text-xs text-slate-600">
                      <MathRenderer content={opt.text || opt.content || ''} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Part II: 4-Statement True/False (a, b, c, d) */}
          {questionType === 'true_false' && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800">
                  Cấu hình 4 mệnh đề a), b), c), d) và Đáp án Đúng/Sai:
                </label>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                  Quy tắc điểm: 1 ý đúng = 0.1đ | 2 ý = 0.25đ | 3 ý = 0.5đ | 4 ý = 1.0đ
                </span>
              </div>

              {TRUE_FALSE_STATEMENT_KEYS.map((stmtKey, idx) => {
                const opt = options[idx] || { id: stmtKey, text: '', content: '' };
                const isTrue = statementAnswers[stmtKey];

                return (
                  <div
                    key={stmtKey}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start gap-2">
                      <span className="w-7 h-7 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {stmtKey})
                      </span>
                      <OptionImageInput
                        required
                        optionLabel={`mệnh đề ${stmtKey})`}
                        value={opt.text ?? opt.content ?? ''}
                        onChange={(nextVal) => {
                          setOptions((prev) => {
                            const updated = [...prev];
                            const cur = updated[idx] || { id: stmtKey, label: stmtKey, text: '', content: '' };
                            updated[idx] = {
                              ...cur,
                              id: stmtKey,
                              label: stmtKey,
                              text: nextVal,
                              content: nextVal,
                              isCorrect: statementAnswers[stmtKey],
                            };
                            return updated;
                          });
                        }}
                        diagrams={opt.diagrams}
                        onDiagramsChange={(nextDiagrams) => {
                          setOptions((prev) => {
                            const updated = [...prev];
                            const cur = updated[idx] || {
                              id: stmtKey,
                              label: stmtKey,
                              text: '',
                              content: '',
                              isCorrect: statementAnswers[stmtKey],
                            };
                            updated[idx] = {
                              ...cur,
                              id: stmtKey,
                              label: stmtKey,
                              diagrams: nextDiagrams.length > 0 ? nextDiagrams : undefined,
                            };
                            return updated;
                          });
                        }}
                        placeholder={`Nhập nội dung mệnh đề ${stmtKey}) (Ctrl+V để dán ảnh)...`}
                        inputClassName="flex-1 p-2 text-xs border border-slate-300 rounded-lg font-mono bg-white"
                      />
                      <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setStatementAnswers((prev) => ({ ...prev, [stmtKey]: true }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            isTrue
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          Đúng
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setStatementAnswers((prev) => ({ ...prev, [stmtKey]: false }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            !isTrue
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          Sai
                        </button>
                      </div>
                    </div>
                    {showMathPreview && (opt.text || opt.content) && (
                      <div className="pl-9 text-xs text-slate-700">
                        <MathRenderer content={opt.text || opt.content || ''} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Part III: Short Answer (1–4 characters) */}
          {['short_answer', 'numeric', 'fill_in_the_blank'].includes(questionType) && (
            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-800">
                  Đáp án chuẩn Phần III — Trả lời ngắn (Bắt buộc từ 1 đến 4 ký tự):
                </label>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded ${
                    shortVal?.valid
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {correctAnswer.trim().length}/4 ký tự
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <input
                    type="text"
                    value={correctAnswer}
                    onChange={(e) => setCorrectAnswer(e.target.value)}
                    placeholder="VD: 12, -3, 1.5, 2,5 (tối đa 4 ký tự)"
                    className={`w-full p-2 text-sm border rounded-xl font-mono font-bold bg-white ${
                      shortVal?.valid ? 'border-slate-300' : 'border-rose-400'
                    }`}
                  />
                  {!shortVal?.valid && shortVal?.error && (
                    <p className="mt-1 text-[11px] text-rose-600 font-medium">{shortVal.error}</p>
                  )}
                </div>
                <div>
                  <input
                    type="text"
                    value={acceptedAnswersInput}
                    onChange={(e) => setAcceptedAnswersInput(e.target.value)}
                    placeholder="Đáp án tương đương (cách nhau dấu phẩy, VD: 1,5, 3/2)"
                    className="w-full p-2 text-xs border border-slate-300 rounded-xl font-mono bg-white"
                  />
                  <p className="mt-1 text-[10px] text-slate-500">
                    Hệ thống tự động chuẩn hóa dấu phẩy/chấm thập phân (1,5 = 1.5).
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Explanation */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lời giải chi tiết / Hướng dẫn chấm (Hỗ trợ LaTeX)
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
                placeholder="VD: Parabol, Cực trị, Tích phân"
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
