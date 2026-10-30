import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Edit2,
  Trash2,
  Save,
  ArrowLeft,
  HelpCircle,
  FileText,
  Check,
  X,
  Layers,
  ChevronDown,
  Info
} from 'lucide-react';
import { ExtractedQuestionDraft, Question, Subject, Topic, Skill } from '../../types';
import { MathRenderer } from '../common/MathRenderer';

interface ExtractionReviewProps {
  documentTitle: string;
  sourceDocId?: string;
  sourceFileName?: string;
  initialQuestions: ExtractedQuestionDraft[];
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  onSaveToQuestionBank: (approvedQuestions: Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'usageCount'>[]) => Promise<void>;
  onBack: () => void;
}

export const ExtractionReview: React.FC<ExtractionReviewProps> = ({
  documentTitle,
  sourceDocId,
  sourceFileName,
  initialQuestions,
  subjects,
  topics,
  skills,
  onSaveToQuestionBank,
  onBack
}) => {
  const [questions, setQuestions] = useState<ExtractedQuestionDraft[]>(initialQuestions);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ExtractedQuestionDraft>>({});
  const [saving, setSaving] = useState(false);
  const [targetSubjectId, setTargetSubjectId] = useState<string>(subjects[0]?.id || '');

  const approvedCount = questions.filter(q => q.approved).length;
  const uncertainCount = questions.filter(q => q.isUncertain).length;

  const toggleApprove = (tempId: string) => {
    setQuestions(prev => prev.map(q => q.tempId === tempId ? { ...q, approved: !q.approved } : q));
  };

  const approveAll = () => {
    setQuestions(prev => prev.map(q => ({ ...q, approved: true })));
  };

  const removeQuestion = (tempId: string) => {
    setQuestions(prev => prev.filter(q => q.tempId !== tempId));
  };

  const startEditing = (q: ExtractedQuestionDraft) => {
    setEditingId(q.tempId);
    setEditForm({ ...q });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEditing = () => {
    if (!editingId) return;
    setQuestions(prev => prev.map(q => q.tempId === editingId ? { ...q, ...editForm } as ExtractedQuestionDraft : q));
    setEditingId(null);
    setEditForm({});
  };

  const handleFinalSave = async () => {
    const toSave = questions.filter(q => q.approved);
    if (toSave.length === 0) {
      alert('Vui lòng chọn phê duyệt ít nhất 1 câu hỏi trước khi lưu vào Ngân hàng câu hỏi.');
      return;
    }

    setSaving(true);
    try {
      const selectedSubject = subjects.find(s => s.id === targetSubjectId);

      const payload = toSave.map(q => ({
        questionText: q.questionText,
        subjectId: targetSubjectId,
        subjectName: selectedSubject?.name || 'Môn học chung',
        topicId: q.topicId,
        topicName: q.topicName,
        skillId: q.skillId,
        skillName: q.skillName,
        questionType: q.questionType,
        difficulty: q.difficulty,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        points: q.points || 1,
        explanation: q.explanation || '',
        tags: q.tags || [],
        images: q.images || [],
        sourceDocumentId: sourceDocId,
        sourceFileName: sourceFileName || documentTitle,
        sourcePage: q.sourcePage || 1,
        status: 'approved' as const,
        isUncertain: q.isUncertain,
        uncertaintyReason: q.uncertaintyReason,
        confidenceScore: q.confidenceScore || 0.95
      }));

      await onSaveToQuestionBank(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h1 className="text-xl font-bold text-slate-900">
                  Kiểm Duyệt Câu Hỏi AI Bóc Tách
                </h1>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Tệp nguồn: <strong className="text-slate-800">{documentTitle}</strong> &bull; Tổng cộng{' '}
                <strong>{questions.length} câu hỏi</strong> trích xuất
              </p>
            </div>
          </div>

          {/* Target Subject Selector & Save Button */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetSubjectId}
              onChange={(e) => setTargetSubjectId(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-semibold text-slate-700"
            >
              {subjects.map(s => (
                <option key={s.id} value={s.id}>Lưu vào môn: {s.name}</option>
              ))}
            </select>

            <button
              onClick={handleFinalSave}
              disabled={approvedCount === 0 || saving}
              className="py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-md shadow-emerald-600/20 transition-colors flex items-center space-x-1.5 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving ? 'Đang lưu...' : `Lưu ${approvedCount} câu vào Ngân hàng`}
              </span>
            </button>
          </div>
        </div>

        {/* Security / Quality Guidelines Banner */}
        <div className="mt-5 p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 text-xs text-blue-900 flex items-start space-x-2.5">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="leading-relaxed text-[11px]">
            <strong>Nguyên tắc bảo vệ chất lượng giáo dục:</strong> SmartExam không bao giờ tự động phát hành câu hỏi chưa kiểm chứng. Bạn có thể kiểm tra công thức toán học, sửa đáp án, và bấm <strong>"Phê duyệt"</strong> từng câu trước khi nhập vào ngân hàng chính thức.
          </div>
        </div>

        {/* Quick Batch Bar */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-600 gap-3">
          <div className="flex items-center space-x-3">
            <span className="font-semibold text-slate-900">
              Đã phê duyệt: <strong className="text-emerald-600">{approvedCount}</strong>/{questions.length} câu
            </span>
            {uncertainCount > 0 && (
              <span className="inline-flex items-center space-x-1 text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>{uncertainCount} câu cần xem kỹ</span>
              </span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={approveAll}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs"
            >
              Phê duyệt tất cả
            </button>
          </div>
        </div>
      </div>

      {/* Extracted Questions Cards */}
      <div className="space-y-4">
        {questions.map((q, index) => {
          const isEditing = editingId === q.tempId;

          const typeLabel = {
            single_choice: 'Trắc nghiệm 1 đáp án',
            multiple_choice: 'Trắc nghiệm nhiều đáp án',
            true_false: 'Đúng / Sai',
            fill_in_the_blank: 'Điền khuyết',
            numeric: 'Trả lời số',
            short_answer: 'Trả lời ngắn',
            essay: 'Tự luận'
          }[q.questionType] || q.questionType;

          const diffBadge = {
            easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            medium: 'bg-blue-50 text-blue-700 border-blue-200',
            hard: 'bg-amber-50 text-amber-700 border-amber-200'
          }[q.difficulty] || 'bg-slate-50 text-slate-600';

          return (
            <div
              key={q.tempId}
              className={`bg-white rounded-2xl border transition-all overflow-hidden ${
                q.approved
                  ? 'border-emerald-300 shadow-sm ring-1 ring-emerald-200'
                  : q.isUncertain
                  ? 'border-amber-300 shadow-xs'
                  : 'border-slate-200 shadow-xs'
              }`}
            >
              {/* Card Header Bar */}
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2.5">
                  <button
                    onClick={() => toggleApprove(q.tempId)}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                      q.approved
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border-2 border-slate-300 hover:border-slate-400 bg-white'
                    }`}
                  >
                    {q.approved && <Check className="w-4 h-4" />}
                  </button>

                  <span className="text-xs font-bold text-slate-900">
                    Câu {index + 1}
                  </span>

                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                    {typeLabel}
                  </span>

                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${diffBadge}`}>
                    {q.difficulty === 'easy' ? 'Nhận biết' : q.difficulty === 'medium' ? 'Thông hiểu' : 'Vận dụng cao'}
                  </span>

                  <span className="text-[11px] font-medium text-slate-500">
                    {q.points} điểm
                  </span>

                  {q.sourcePage && (
                    <span className="text-[10px] text-slate-400 font-mono">
                      (Trang {q.sourcePage})
                    </span>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => toggleApprove(q.tempId)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      q.approved
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        : 'bg-slate-200 text-slate-700 hover:bg-emerald-600 hover:text-white'
                    }`}
                  >
                    {q.approved ? 'Đã phê duyệt ✓' : 'Phê duyệt câu này'}
                  </button>

                  {!isEditing ? (
                    <button
                      onClick={() => startEditing(q)}
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-colors"
                      title="Chỉnh sửa nội dung"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  ) : null}

                  <button
                    onClick={() => removeQuestion(q.tempId)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors"
                    title="Bỏ qua câu này"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Uncertainty Warning Banner */}
              {q.isUncertain && (
                <div className="px-5 py-2.5 bg-amber-50/90 border-b border-amber-200 text-amber-800 text-xs flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>Cảnh báo trích xuất không chắc chắn:</strong>{' '}
                    {q.uncertaintyReason || 'Nội dung hoặc công thức có thể bị mờ, vui lòng kiểm tra trước khi lưu.'}
                  </span>
                </div>
              )}

              {/* Card Body */}
              <div className="p-5 space-y-4">
                {isEditing ? (
                  /* Inline Edit Form */
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nội dung câu hỏi (hỗ trợ công thức LaTeX $...$):
                      </label>
                      <textarea
                        rows={3}
                        value={editForm.questionText || ''}
                        onChange={(e) => setEditForm({ ...editForm, questionText: e.target.value })}
                        className="w-full p-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Loại câu hỏi:</label>
                        <select
                          value={editForm.questionType}
                          onChange={(e) => setEditForm({ ...editForm, questionType: e.target.value as any })}
                          className="w-full p-2 text-xs border border-slate-300 rounded-xl"
                        >
                          <option value="single_choice">Trắc nghiệm 1 đáp án</option>
                          <option value="multiple_choice">Trắc nghiệm nhiều đáp án</option>
                          <option value="true_false">Đúng / Sai</option>
                          <option value="fill_in_the_blank">Điền khuyết</option>
                          <option value="numeric">Trả lời số</option>
                          <option value="short_answer">Trả lời ngắn</option>
                          <option value="essay">Tự luận</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Độ khó:</label>
                        <select
                          value={editForm.difficulty}
                          onChange={(e) => setEditForm({ ...editForm, difficulty: e.target.value as any })}
                          className="w-full p-2 text-xs border border-slate-300 rounded-xl"
                        >
                          <option value="easy">Nhận biết</option>
                          <option value="medium">Thông hiểu</option>
                          <option value="hard">Vận dụng cao</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Điểm:</label>
                        <input
                          type="number"
                          step={0.25}
                          value={editForm.points || 1}
                          onChange={(e) => setEditForm({ ...editForm, points: Number(e.target.value) })}
                          className="w-full p-2 text-xs border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    {/* Options Editor */}
                    {['single_choice', 'multiple_choice', 'true_false'].includes(editForm.questionType || '') && (
                      <div className="space-y-2 pt-2">
                        <label className="block text-xs font-semibold text-slate-700">Các phương án lựa chọn:</label>
                        {(editForm.options || []).map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center space-x-2">
                            <input
                              type="text"
                              value={opt.id}
                              onChange={(e) => {
                                const newOpts = [...(editForm.options || [])];
                                newOpts[oIdx].id = e.target.value;
                                setEditForm({ ...editForm, options: newOpts });
                              }}
                              className="w-12 p-1.5 text-center text-xs border border-slate-300 rounded-lg font-bold"
                            />
                            <input
                              type="text"
                              value={opt.text}
                              onChange={(e) => {
                                const newOpts = [...(editForm.options || [])];
                                newOpts[oIdx].text = e.target.value;
                                setEditForm({ ...editForm, options: newOpts });
                              }}
                              className="flex-1 p-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                            />
                            <label className="flex items-center space-x-1 text-xs text-emerald-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(opt.isCorrect)}
                                onChange={(e) => {
                                  const newOpts = [...(editForm.options || [])];
                                  newOpts[oIdx].isCorrect = e.target.checked;
                                  setEditForm({ ...editForm, options: newOpts, correctAnswer: e.target.checked ? opt.id : editForm.correctAnswer });
                                }}
                              />
                              <span>Đúng</span>
                            </label>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-end space-x-2 pt-2">
                      <button
                        onClick={cancelEditing}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Hủy
                      </button>
                      <button
                        onClick={saveEditing}
                        className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                      >
                        Lưu thay đổi
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Display Question View */
                  <>
                    <div className="text-sm font-semibold text-slate-900 leading-relaxed">
                      <MathRenderer content={q.questionText} />
                    </div>

                    {/* Options list */}
                    {q.options && q.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                        {q.options.map((opt) => {
                          const isCorrect = opt.isCorrect || q.correctAnswer === opt.id;
                          return (
                            <div
                              key={opt.id}
                              className={`p-2.5 rounded-xl border text-xs flex items-start space-x-2.5 ${
                                isCorrect
                                  ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950 font-semibold'
                                  : 'bg-slate-50/80 border-slate-200 text-slate-800'
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                                  isCorrect
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {opt.id}
                              </span>
                              <div className="flex-1 min-w-0 pt-0.5">
                                <MathRenderer content={opt.text} />
                              </div>
                              {isCorrect && (
                                <span className="text-[10px] font-bold text-emerald-700 shrink-0 bg-emerald-100 px-1.5 py-0.5 rounded-md">
                                  Đáp án đúng
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Answer Key / Solution / Explanation */}
                    {(q.correctAnswer || q.explanation) && (
                      <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                        {q.correctAnswer && (
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-slate-700">Đáp án chính thức trong đề:</span>
                            <span className="font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                              {typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer)}
                            </span>
                          </div>
                        )}
                        {q.explanation && (
                          <div className="text-slate-600 mt-1">
                            <strong className="text-slate-700">Lời giải chi tiết:</strong>{' '}
                            <MathRenderer content={q.explanation} className="mt-0.5" />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tags */}
                    {q.tags && q.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {q.tags.map((tag, tIdx) => (
                          <span
                            key={tIdx}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
