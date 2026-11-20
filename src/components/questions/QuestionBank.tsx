import React, { useState, useMemo } from 'react';
import {
  FileQuestion,
  Search,
  Plus,
  Filter,
  Eye,
  Edit2,
  Copy,
  Trash2,
  Archive,
  Download,
  UploadCloud,
  Sparkles,
  BookOpen,
  Layers,
  Target,
  CheckCircle2,
  ShieldCheck,
  ChevronRight,
  FileText,
  FileCode
} from 'lucide-react';
import {
  Question,
  QuestionType,
  DifficultyLevel,
  Subject,
  Topic,
  Skill
} from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { QuestionEditorModal } from './QuestionEditorModal';
import { QuestionPreviewModal } from './QuestionPreviewModal';
import { LatexImportModal } from './LatexImportModal';

interface QuestionBankProps {
  questions: Question[];
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  onAddQuestion: (data: any) => Promise<void>;
  onUpdateQuestion: (id: string, data: any) => Promise<void>;
  onDeleteQuestion: (id: string) => Promise<void>;
  onDuplicateQuestion: (q: Question) => Promise<void>;
  onNavigateToUpload: () => void;
  onSeedQuestions: () => void;
  isSeeding: boolean;
}

export const QuestionBank: React.FC<QuestionBankProps> = ({
  questions,
  subjects,
  topics,
  skills,
  onAddQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onDuplicateQuestion,
  onNavigateToUpload,
  onSeedQuestions,
  isSeeding
}) => {
  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAnswerKeys, setShowAnswerKeys] = useState(false);

  // Modal States
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isLatexModalOpen, setIsLatexModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<Question | 'bulk' | null>(null);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);

  const toggleSelectQuestion = (id: string) => {
    setSelectedQuestionIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    setIsDeleting(true);
    try {
      if (confirmDeleteTarget === 'bulk') {
        for (const qId of selectedQuestionIds) {
          await onDeleteQuestion(qId);
        }
        setSelectedQuestionIds([]);
      } else {
        await onDeleteQuestion(confirmDeleteTarget.id);
        setSelectedQuestionIds(prev => prev.filter(x => x !== confirmDeleteTarget.id));
      }
      setConfirmDeleteTarget(null);
    } catch (_err) {
      // Error toast handled in parent
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtering Logic
  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      // Search in text, explanation, tags
      const matchSearch =
        !searchQuery.trim() ||
        q.questionText.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (q.explanation && q.explanation.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (q.tags && q.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())));

      // Subject Filter
      const matchSubject = subjectFilter === 'all' || q.subjectId === subjectFilter;

      // Type Filter
      const matchType = typeFilter === 'all' || q.questionType === typeFilter;

      // Difficulty Filter
      const matchDiff = difficultyFilter === 'all' || q.difficulty === difficultyFilter;

      // Status Filter
      const matchStatus = statusFilter === 'all' || q.status === statusFilter;

      return matchSearch && matchSubject && matchType && matchDiff && matchStatus;
    });
  }, [questions, searchQuery, subjectFilter, typeFilter, difficultyFilter, statusFilter]);

  // Export questions to JSON or Markdown
  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filteredQuestions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `SmartExam_NganHangCauHoi_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportMarkdown = () => {
    let md = `# NGÂN HÀNG CÂU HỎI SMARTEXAM\nNgày xuất: ${new Date().toLocaleDateString('vi-VN')}\nTổng số câu: ${filteredQuestions.length}\n\n---\n\n`;

    filteredQuestions.forEach((q, idx) => {
      md += `### Câu ${idx + 1} (${q.points} điểm) - [${q.subjectName}] - [${q.difficulty.toUpperCase()}]\n`;
      md += `${q.questionText}\n\n`;

      if (q.options && q.options.length > 0) {
        q.options.forEach(opt => {
          md += `- ${opt.id}. ${opt.text}\n`;
        });
        md += '\n';
      }

      if (q.correctAnswer) {
        md += `**Đáp án:** ${typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer)}\n\n`;
      }

      if (q.explanation) {
        md += `*Lời giải:* ${q.explanation}\n\n`;
      }

      md += `---\n\n`;
    });

    const dataStr = 'data:text/markdown;charset=utf-8,' + encodeURIComponent(md);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `SmartExam_DeThi_${new Date().toISOString().slice(0, 10)}.md`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FileQuestion className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Ngân Hàng Câu Hỏi Chuẩn Hóa</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {questions.length} câu hỏi
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Bộ sưu tập câu hỏi duy nhất (Canonical Bank), phân loại 7 dạng câu hỏi, hỗ trợ công thức Toán học LaTeX và bảo mật đáp án.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {questions.length === 0 && (
            <button
              onClick={onSeedQuestions}
              disabled={isSeeding}
              className="py-2.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-bold transition-colors flex items-center space-x-1.5 shadow-xs disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isSeeding ? 'Đang tạo...' : 'Nạp câu hỏi mẫu'}</span>
            </button>
          )}

          <button
            onClick={() => setIsLatexModalOpen(true)}
            className="py-2.5 px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors flex items-center space-x-1.5"
          >
            <FileCode className="w-4 h-4 text-indigo-600" />
            <span>Chuyển đổi từ LaTeX</span>
          </button>

          <button
            onClick={onNavigateToUpload}
            className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors flex items-center space-x-1.5"
          >
            <UploadCloud className="w-4 h-4 text-indigo-600" />
            <span>AI Bóc tách từ File</span>
          </button>

          <button
            onClick={() => {
              setEditingQuestion(null);
              setIsEditorOpen(true);
            }}
            className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-colors flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm câu hỏi</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          {/* Search box */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm nội dung, công thức, từ khóa..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 bg-slate-50 focus:bg-white"
            />
          </div>

          {/* Quick Teacher Toggle for Answer Keys */}
          <div className="flex items-center space-x-3 w-full md:w-auto justify-between md:justify-end">
            <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700 cursor-pointer bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={showAnswerKeys}
                onChange={(e) => setShowAnswerKeys(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500"
              />
              <span className="flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Hiện đáp án & lời giải</span>
              </span>
            </label>

            {/* Export buttons */}
            <div className="flex items-center space-x-1">
              <button
                onClick={handleExportMarkdown}
                title="Xuất sang định dạng Markdown / Đề in"
                className="py-1.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Xuất Đề (.MD)</span>
              </button>
              <button
                onClick={handleExportJson}
                title="Xuất JSON cấu trúc dữ liệu"
                className="py-1.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>JSON</span>
              </button>
            </div>
          </div>
        </div>

        {/* Multi-faceted Filter Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {/* Subject Filter */}
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="all">Tất cả môn học ({subjects.length})</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          {/* Question Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="all">Tất cả dạng câu hỏi (7 dạng)</option>
            <option value="single_choice">Trắc nghiệm 1 đáp án</option>
            <option value="multiple_choice">Trắc nghiệm nhiều đáp án</option>
            <option value="true_false">Đúng / Sai</option>
            <option value="fill_in_the_blank">Điền khuyết</option>
            <option value="numeric">Trả lời số</option>
            <option value="short_answer">Trả lời ngắn</option>
            <option value="essay">Tự luận</option>
          </select>

          {/* Difficulty Filter */}
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="all">Tất cả độ khó</option>
            <option value="easy">Nhận biết (Dễ)</option>
            <option value="medium">Thông hiểu (Vừa)</option>
            <option value="hard">Vận dụng cao (Khó)</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="approved">Đã duyệt (Phát hành)</option>
            <option value="draft">Bản nháp</option>
            <option value="archived">Lưu trữ</option>
          </select>

          {selectedQuestionIds.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDeleteTarget('bulk')}
              className="py-1.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa {selectedQuestionIds.length} câu đã chọn</span>
            </button>
          )}

          <span className="text-xs text-slate-400 ml-auto font-medium">
            Tìm thấy <strong>{filteredQuestions.length}</strong> câu
          </span>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-4">
        {filteredQuestions.length > 0 ? (
          filteredQuestions.map((q, idx) => {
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

            const isSelected = selectedQuestionIds.includes(q.id);

            return (
              <div
                key={q.id}
                className={`bg-white rounded-2xl border shadow-xs transition-all p-5 space-y-3 group ${
                  isSelected ? 'border-blue-500 ring-1 ring-blue-500/30' : 'border-slate-200/80 hover:border-blue-300'
                }`}
              >
                {/* Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectQuestion(q.id)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      title="Chọn câu hỏi"
                    />
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="font-bold text-xs text-slate-800">
                      {q.subjectName}
                    </span>
                    {q.topicName && (
                      <span className="text-[11px] text-slate-500 hidden sm:inline">
                        &bull; {q.topicName}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {typeLabel}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${diffBadge}`}>
                      {q.difficulty === 'easy' ? 'Nhận biết' : q.difficulty === 'medium' ? 'Thông hiểu' : 'Vận dụng cao'}
                    </span>
                  </div>

                  <div className="flex items-center space-x-1">
                    <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md mr-1">
                      {q.points} điểm
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        setPreviewQuestion(q);
                        setIsPreviewOpen(true);
                      }}
                      title="Xem trước (Góc nhìn HS/GV)"
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingQuestion(q);
                        setIsEditorOpen(true);
                      }}
                      title="Chỉnh sửa câu hỏi"
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDuplicateQuestion(q)}
                      title="Nhân bản câu hỏi"
                      className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTarget(q)}
                      title="Xóa câu hỏi"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Question Text & Diagrams */}
                <div className="text-xs font-semibold text-slate-900 leading-relaxed space-y-2.5">
                  <MathRenderer content={q.questionText || q.content || ''} />
                  <DiagramRenderer diagrams={q.diagrams} images={q.images} compact />
                </div>

                {/* Options List */}
                {q.options && q.options.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {q.options.map((opt) => {
                      const isCorrect = opt.isCorrect || q.correctAnswer === opt.id;
                      return (
                        <div
                          key={opt.id}
                          className={`p-2.5 rounded-xl border text-xs flex items-start space-x-2 ${
                            showAnswerKeys && isCorrect
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${
                              showAnswerKeys && isCorrect
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {opt.id}
                          </span>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            {(opt.text || opt.content) && (
                              <MathRenderer content={opt.text || opt.content || ''} />
                            )}
                            {opt.diagrams && opt.diagrams.length > 0 && (
                              <DiagramRenderer diagrams={opt.diagrams} compact variant="option" />
                            )}
                          </div>
                          {showAnswerKeys && isCorrect && (
                            <span className="text-[10px] font-bold text-emerald-700 shrink-0">
                              Đáp án đúng
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Answer Key & Explanation (visible when toggled) */}
                {showAnswerKeys && (q.correctAnswer || q.explanation) && (
                  <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl text-xs space-y-1">
                    {q.correctAnswer && (
                      <p className="text-emerald-950">
                        <strong className="text-emerald-800">Đáp án chính thức:</strong>{' '}
                        <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-200">
                          {typeof q.correctAnswer === 'string' ? q.correctAnswer : JSON.stringify(q.correctAnswer)}
                        </span>
                      </p>
                    )}
                    {q.explanation && (
                      <div className="text-slate-600 pt-1">
                        <strong className="text-slate-700">Hướng dẫn giải:</strong>
                        <div className="mt-0.5">
                          <MathRenderer content={q.explanation} />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Card Footer: Source and Tags */}
                <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-1">
                  <div className="flex items-center space-x-2">
                    {q.sourceFileName && (
                      <span className="flex items-center space-x-1">
                        <FileText className="w-3 h-3" />
                        <span className="truncate max-w-[200px]">{q.sourceFileName}</span>
                        {q.sourcePage && <span>(trang {q.sourcePage})</span>}
                      </span>
                    )}
                    <span>&bull;</span>
                    <span>Đã dùng trong <strong>{q.usageCount || 0}</strong> đề thi</span>
                  </div>

                  {q.tags && q.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {q.tags.map((t, tIdx) => (
                        <span key={tIdx} className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md text-[10px]">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
            <FileQuestion className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-700">Không tìm thấy câu hỏi nào</p>
            <p className="text-xs text-slate-400 mt-1">
              Thử tìm kiếm với từ khóa khác, hoặc tải lên đề thi PDF/Word để AI tự động trích xuất
            </p>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Xác nhận xóa câu hỏi</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              {confirmDeleteTarget === 'bulk'
                ? `Bạn có chắc chắn muốn xóa ${selectedQuestionIds.length} câu hỏi đã chọn khỏi Ngân hàng câu hỏi?`
                : `Bạn có chắc chắn muốn xóa câu hỏi "${confirmDeleteTarget.questionText.slice(0, 100)}..." khỏi Ngân hàng câu hỏi?`}
            </p>
            <div className="flex items-center justify-end space-x-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {isEditorOpen && (
        <QuestionEditorModal
          isOpen={isEditorOpen}
          onClose={() => {
            setIsEditorOpen(false);
            setEditingQuestion(null);
          }}
          onSave={async (data) => {
            if (editingQuestion) {
              await onUpdateQuestion(editingQuestion.id, data);
            } else {
              await onAddQuestion(data);
            }
          }}
          question={editingQuestion}
          subjects={subjects}
          topics={topics}
          skills={skills}
        />
      )}

      {isPreviewOpen && (
        <QuestionPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => {
            setIsPreviewOpen(false);
            setPreviewQuestion(null);
          }}
          question={previewQuestion}
        />
      )}

      {isLatexModalOpen && (
        <LatexImportModal
          isOpen={isLatexModalOpen}
          onClose={() => setIsLatexModalOpen(false)}
          subjects={subjects}
          defaultSubjectId={subjectFilter !== 'all' ? subjectFilter : subjects[0]?.id}
          mode="question_bank"
          onImportQuestions={async (importedList) => {
            for (const qData of importedList) {
              await onAddQuestion(qData);
            }
          }}
        />
      )}
    </div>
  );
};
