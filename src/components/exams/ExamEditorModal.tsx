import React, { useState, useMemo } from 'react';
import {
  X,
  FileCheck,
  Search,
  CheckCircle,
  Clock,
  Layers,
  Award,
  AlertCircle,
  HelpCircle,
  Filter
} from 'lucide-react';
import { Examination, Subject, Topic, Skill, ClassRoom, Question } from '../../types';

interface ExamEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam?: Examination | null;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  classes: ClassRoom[];
  bankQuestions: Question[];
  onSave: (examData: any) => Promise<void>;
  isSaving?: boolean;
}

export const ExamEditorModal: React.FC<ExamEditorModalProps> = ({
  isOpen,
  onClose,
  exam,
  subjects,
  topics,
  skills,
  classes,
  bankQuestions,
  onSave,
  isSaving = false
}) => {
  const [title, setTitle] = useState(exam?.title || '');
  const [description, setDescription] = useState(exam?.description || '');
  const [subjectId, setSubjectId] = useState(exam?.subjectId || subjects[0]?.id || '');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(
    exam?.classIds || (classes.length > 0 ? [classes[0].id] : [])
  );
  const [durationMinutes, setDurationMinutes] = useState(exam?.durationMinutes || 45);
  const [totalPoints, setTotalPoints] = useState(exam?.totalPoints || 10);
  const [status, setStatus] = useState<'draft' | 'active' | 'scheduled' | 'published'>(
    exam?.status === 'archived' || exam?.status === 'completed' ? 'active' : exam?.status || 'active'
  );
  const [deadline, setDeadline] = useState(exam?.deadline || '');
  const [shuffleQuestions, setShuffleQuestions] = useState(exam?.shuffleQuestions ?? true);
  const [shuffleOptions, setShuffleOptions] = useState(exam?.shuffleOptions ?? true);
  const [allowNavigation, setAllowNavigation] = useState(exam?.allowNavigation ?? true);

  // Selected question IDs for the exam
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>(
    exam?.questions ? exam.questions.map(q => q.id) : []
  );

  // Question bank picker filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState<string>('all');
  const [filterTopic, setFilterTopic] = useState<string>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter bank questions
  const availableQuestions = useMemo(() => {
    return bankQuestions.filter(q => {
      if (q.status !== 'approved') return false;
      if (q.subjectId !== subjectId) return false;
      if (filterDifficulty !== 'all' && q.difficulty !== filterDifficulty) return false;
      if (filterTopic !== 'all' && q.topicId !== filterTopic) return false;
      if (searchTerm) {
        const text = (q.questionText || q.content || '').toLowerCase();
        if (!text.includes(searchTerm.toLowerCase())) return false;
      }
      return true;
    });
  }, [bankQuestions, subjectId, filterDifficulty, filterTopic, searchTerm]);

  const toggleSelectQuestion = (qId: string) => {
    setSelectedQuestionIds(prev =>
      prev.includes(qId) ? prev.filter(id => id !== qId) : [...prev, qId]
    );
  };

  const handleSelectAllFiltered = () => {
    const ids = availableQuestions.map(q => q.id);
    setSelectedQuestionIds(prev => Array.from(new Set([...prev, ...ids])));
  };

  const handleDeselectAllFiltered = () => {
    const ids = new Set(availableQuestions.map(q => q.id));
    setSelectedQuestionIds(prev => prev.filter(id => !ids.has(id)));
  };

  const selectedQuestionsObjects = useMemo(() => {
    // Look first in bank, then if editing an existing exam, look in exam.questions
    const map = new Map<string, Question>();
    bankQuestions.forEach(q => map.set(q.id, q));
    if (exam?.questions) {
      exam.questions.forEach(q => map.set(q.id, q));
    }
    return selectedQuestionIds
      .map(id => map.get(id))
      .filter((q): q is Question => q !== undefined);
  }, [selectedQuestionIds, bankQuestions, exam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim() || !subjectId || selectedClassIds.length === 0) return;
    if (selectedQuestionIds.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 câu hỏi cho kỳ thi.');
      return;
    }

    const sub = subjects.find(s => s.id === subjectId);
    const classNames = selectedClassIds.map(
      cid => classes.find(c => c.id === cid)?.name || 'Lớp học'
    );

    // Build immutable question snapshot with normalized points
    const pointsPerQuestion = Number((totalPoints / selectedQuestionsObjects.length).toFixed(2));
    const finalQuestionsSnapshot: Question[] = selectedQuestionsObjects.map((q, idx) => ({
      ...q,
      points: pointsPerQuestion || 1
    }));

    await onSave({
      title: title.trim(),
      description: description.trim(),
      subjectId,
      subjectName: sub?.name || 'Môn học',
      classIds: selectedClassIds,
      classNames,
      durationMinutes,
      totalQuestions: finalQuestionsSnapshot.length,
      totalPoints,
      status,
      deadline: deadline || undefined,
      shuffleQuestions,
      shuffleOptions,
      allowNavigation,
      questions: finalQuestionsSnapshot
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">
                {exam ? 'Chỉnh Sửa Kỳ Thi' : 'Thiết Lập Kỳ Thi Thủ Công'}
              </h2>
              <p className="text-xs text-slate-400">
                Lựa chọn câu hỏi từ ngân hàng đề, phân lớp và đặt quy chế thi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between">
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700 font-bold">✕</button>
            </div>
          )}
          {/* Main Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên kỳ thi / bài kiểm tra <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="VD: Kiểm tra 1 tiết Đại số chương 2"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mô tả & Hướng dẫn làm bài
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="VD: Học sinh không sử dụng tài liệu. Nghiêm cấm mở tab trình duyệt khác."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Môn học *</label>
              <select
                value={subjectId}
                onChange={e => {
                  setSubjectId(e.target.value);
                  setSelectedQuestionIds([]); // clear to avoid cross-subject questions
                }}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
              >
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trạng thái kỳ thi</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
              >
                <option value="active">🟢 Đang diễn ra (Active) - Học sinh thấy & làm bài ngay</option>
                <option value="draft">🟡 Bản nháp (Draft) - Chỉ giáo viên xem</option>
                <option value="scheduled">🔵 Lên lịch (Scheduled) - Mở theo thời gian</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Thời lượng (phút) *
              </label>
              <input
                type="number"
                min={5}
                max={300}
                value={durationMinutes}
                onChange={e => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tổng thang điểm *
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={totalPoints}
                onChange={e => setTotalPoints(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hạn nộp bài</label>
              <input
                type="datetime-local"
                value={deadline}
                onChange={e => setDeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Giao cho các lớp *
              </label>
              <div className="flex flex-wrap gap-1.5">
                {classes.map(c => {
                  const isChecked = selectedClassIds.includes(c.id);
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() =>
                        setSelectedClassIds(prev =>
                          isChecked ? prev.filter(id => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                        isChecked
                          ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Options */}
          <div className="flex flex-wrap gap-4 pt-2">
            <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={e => setShuffleQuestions(e.target.checked)}
                className="rounded-sm text-indigo-600"
              />
              <span>Xáo trộn câu hỏi</span>
            </label>
            <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={e => setShuffleOptions(e.target.checked)}
                className="rounded-sm text-indigo-600"
              />
              <span>Xáo trộn đáp án</span>
            </label>
            <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowNavigation}
                onChange={e => setAllowNavigation(e.target.checked)}
                className="rounded-sm text-indigo-600"
              />
              <span>Cho phép nhảy câu tự do</span>
            </label>
          </div>

          {/* Question Picker Section */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <span>Chọn câu hỏi cho đề thi</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">
                    Đã chọn {selectedQuestionIds.length} câu
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Các câu hỏi đã chọn sẽ được tạo bản chụp bất biến (Immutable Snapshot) cho kỳ thi này.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="px-2.5 py-1 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                >
                  Chọn tất cả lọc ({availableQuestions.length})
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAllFiltered}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Bỏ chọn lọc
                </button>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Tìm nội dung câu hỏi..."
                  className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <select
                value={filterDifficulty}
                onChange={e => setFilterDifficulty(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
              >
                <option value="all">Tất cả độ khó</option>
                <option value="easy">🟢 Nhận biết (Dễ)</option>
                <option value="medium">🟡 Thông hiểu (Trung bình)</option>
                <option value="hard">🔴 Vận dụng (Khó)</option>
              </select>

              <select
                value={filterTopic}
                onChange={e => setFilterTopic(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
              >
                <option value="all">Tất cả chủ đề</option>
                {topics
                  .filter(t => t.subjectId === subjectId)
                  .map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>

            {/* Question selection list */}
            <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {availableQuestions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Không tìm thấy câu hỏi đã duyệt nào phù hợp với bộ lọc môn học này.
                </div>
              ) : (
                availableQuestions.map((q, idx) => {
                  const isSelected = selectedQuestionIds.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      onClick={() => toggleSelectQuestion(q.id)}
                      className={`p-3 flex items-start gap-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-indigo-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}} // controlled by parent div onClick
                        className="mt-1 rounded-sm text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <div className="flex-1 text-xs">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-slate-800">Câu #{idx + 1}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              q.difficulty === 'easy'
                                ? 'bg-emerald-100 text-emerald-700'
                                : q.difficulty === 'medium'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {q.difficulty === 'easy'
                              ? 'Dễ'
                              : q.difficulty === 'medium'
                              ? 'Trung bình'
                              : 'Khó'}
                          </span>
                          <span className="text-slate-400">({q.questionType || q.type})</span>
                        </div>
                        <p className="text-slate-700 line-clamp-2">{q.questionText || q.content}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Đóng
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving || !title.trim() || selectedQuestionIds.length === 0}
            className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-xs flex items-center space-x-2 transition-all"
          >
            {isSaving ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Đang lưu kỳ thi...</span>
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                <span>Lưu & Hoàn Tất ({selectedQuestionIds.length} câu)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
