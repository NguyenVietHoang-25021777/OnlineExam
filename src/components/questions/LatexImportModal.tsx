import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  Eye,
  FileCode,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  ExtractedQuestionDraft,
  Question,
  QuestionType,
  StandardExamSectionId,
  Subject,
  TrueFalseStatementKey,
} from '../../types';
import {
  parseLatexDeterministic,
  SAMPLE_STANDARD_LATEX_SOURCE,
  validateLatexSnippet,
} from '../../utils/latexParser';
import {
  ensureFourStatements,
  TRUE_FALSE_STATEMENT_KEYS,
  validateShortAnswerInput,
} from '../../utils/examStandard';
import { MathRenderer } from '../common/MathRenderer';

interface LatexImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects?: Subject[];
  defaultSubjectId?: string;
  defaultGrade?: string;
  mode?: 'question_bank' | 'exam_editor';
  onImportQuestions: (questions: Partial<Question>[], action?: 'save_bank' | 'create_exam') => Promise<void> | void;
}

export const LatexImportModal: React.FC<LatexImportModalProps> = ({
  isOpen,
  onClose,
  subjects = [],
  defaultSubjectId = '',
  defaultGrade = '12',
  mode = 'question_bank',
  onImportQuestions,
}) => {
  const [step, setStep] = useState<'input' | 'review'>('input');
  const [latexSource, setLatexSource] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [subjectId, setSubjectId] = useState<string>(defaultSubjectId || subjects[0]?.id || 'math');
  const [grade, setGrade] = useState<string>(defaultGrade || '12');
  const [useAiAssist, setUseAiAssist] = useState<boolean>(false);

  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [globalWarnings, setGlobalWarnings] = useState<string[]>([]);

  const [drafts, setDrafts] = useState<ExtractedQuestionDraft[]>([]);
  const [activeFilterSection, setActiveFilterSection] = useState<'all' | StandardExamSectionId>('all');

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorBanner(null);

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'tex' && ext !== 'txt' && ext !== 'latex') {
      setErrorBanner('Vui lòng chọn tệp định dạng .tex hoặc .txt hợp lệ.');
      return;
    }

    try {
      const text = await file.text();
      setLatexSource(text);
      setUploadedFileName(file.name);
    } catch (err: any) {
      setErrorBanner('Không thể đọc nội dung tệp .tex: ' + (err?.message || 'Lỗi đọc file.'));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const applySectionDefaults = (
    draft: ExtractedQuestionDraft,
    idx: number
  ): ExtractedQuestionDraft => {
    const type: QuestionType = draft.type || 'multiple_choice';
    const sectionId: StandardExamSectionId =
      draft.sectionId ||
      (type === 'true_false'
        ? 'part_2_tf'
        : type === 'short_answer' || type === 'fill_in_the_blank'
        ? 'part_3_short'
        : 'part_1_mcq');

    const points =
      sectionId === 'part_2_tf' ? 1.0 : 0.25;

    let options = draft.options;
    let statementAnswers = draft.statementAnswers;

    if (type === 'true_false') {
      options = ensureFourStatements(draft.options, draft.statementAnswers);
      statementAnswers = {
        a: Boolean(options[0]?.isCorrect),
        b: Boolean(options[1]?.isCorrect),
        c: Boolean(options[2]?.isCorrect),
        d: Boolean(options[3]?.isCorrect),
      };
    } else if (type === 'multiple_choice') {
      const labels = ['A', 'B', 'C', 'D'];
      const existingOpts = Array.isArray(draft.options) ? draft.options : [];
      options = labels.map((label, oIdx) => {
        const found = existingOpts.find((o) => o.label === label) || existingOpts[oIdx];
        const isCorrect =
          Boolean(found?.isCorrect) ||
          (typeof draft.correctAnswer === 'string' &&
            draft.correctAnswer.trim().toUpperCase() === label);
        const optText = found?.content || found?.text || '';
        return {
          id: found?.id || `opt_${idx}_${label}`,
          label,
          text: optText,
          content: optText,
          isCorrect,
        };
      });
    } else {
      options = [];
    }

    return {
      ...draft,
      number: idx + 1,
      questionType: type === 'multiple_choice' ? 'single_choice' : type,
      type,
      questionText: draft.content || draft.questionText || '',
      content: draft.content || draft.questionText || '',
      sectionId,
      points,
      options: options || [],
      statementAnswers,
      selected: draft.selected !== false,
    };
  };

  const handleConvertLatex = async (forceAi: boolean = false) => {
    if (!latexSource.trim()) {
      setErrorBanner('Vui lòng dán mã nguồn LaTeX hoặc tải lên tệp .tex trước khi chuyển đổi.');
      return;
    }

    setErrorBanner(null);
    setIsConverting(true);

    try {
      // Step 1: Deterministic LaTeX parser
      const detResult = parseLatexDeterministic(latexSource);
      const syntaxWarnings = validateLatexSnippet(latexSource);

      if (!forceAi && !useAiAssist && detResult.questions.length > 0) {
        const normalized = detResult.questions.map((q, i) => applySectionDefaults(q, i));
        setDrafts(normalized);
        setGlobalWarnings([
          ...syntaxWarnings,
          ...detResult.warnings.map((w) => w.message),
        ]);
        setStep('review');
        return;
      }

      // Step 2: If deterministic parser found 0 questions or user requested AI interpretation, call backend /api/ai/parse-latex
      const response = await fetch('/api/ai/parse-latex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latexSource,
          subjectId,
          grade,
          deterministicDrafts: detResult.questions,
        }),
      });

      const data = await response.json();
      if (!response.ok || data.error) {
        // Fallback to deterministic results if available
        if (detResult.questions.length > 0) {
          const normalized = detResult.questions.map((q, i) => applySectionDefaults(q, i));
          setDrafts(normalized);
          setGlobalWarnings([
            ...syntaxWarnings,
            ...detResult.warnings.map((w) => w.message),
            `AI hỗ trợ không phản hồi (${data.error || response.statusText}), đã sử dụng bộ phân tích LaTeX chuẩn.`,
          ]);
          setStep('review');
          return;
        }
        throw new Error(data.error || 'Không thể phân tích mã nguồn LaTeX.');
      }

      const returnedQuestions: ExtractedQuestionDraft[] = Array.isArray(data.questions)
        ? data.questions
        : detResult.questions;

      if (returnedQuestions.length === 0) {
        setErrorBanner(
          'Không tìm thấy câu hỏi nào trong mã nguồn LaTeX. Hãy kiểm tra lại cấu trúc \\begin{ex}...\\end{ex} hoặc Câu 1, Câu 2...'
        );
        return;
      }

      const normalized = returnedQuestions.map((q, i) => applySectionDefaults(q, i));
      setDrafts(normalized);
      setGlobalWarnings([
        ...syntaxWarnings,
        ...(Array.isArray(data.warnings) ? data.warnings : []),
      ]);
      setStep('review');
    } catch (err: any) {
      setErrorBanner(err?.message || 'Đã xảy ra lỗi khi chuyển đổi LaTeX.');
    } finally {
      setIsConverting(false);
    }
  };

  const updateDraft = (tempId: string, updater: (prev: ExtractedQuestionDraft) => ExtractedQuestionDraft) => {
    setDrafts((prev) =>
      prev.map((d) => (d.tempId === tempId ? updater(d) : d))
    );
  };

  const handleChangeQuestionType = (tempId: string, newType: QuestionType) => {
    updateDraft(tempId, (d) => {
      const sectionId: StandardExamSectionId =
        newType === 'true_false'
          ? 'part_2_tf'
          : newType === 'short_answer'
          ? 'part_3_short'
          : 'part_1_mcq';
      const points = sectionId === 'part_2_tf' ? 1.0 : 0.25;

      let options = d.options;
      let statementAnswers = d.statementAnswers;

      if (newType === 'true_false') {
        options = ensureFourStatements(d.options, d.statementAnswers);
        statementAnswers = {
          a: Boolean(options[0]?.isCorrect),
          b: Boolean(options[1]?.isCorrect),
          c: Boolean(options[2]?.isCorrect),
          d: Boolean(options[3]?.isCorrect),
        };
      } else if (newType === 'multiple_choice') {
        const labels = ['A', 'B', 'C', 'D'];
        options = labels.map((label, idx) => {
          const optText = d.options?.[idx]?.content || d.options?.[idx]?.text || '';
          return {
            id: d.options?.[idx]?.id || `opt_${Date.now()}_${label}`,
            label,
            text: optText,
            content: optText,
            isCorrect: idx === 0,
          };
        });
      } else {
        options = [];
      }

      return {
        ...d,
        questionType: newType === 'multiple_choice' ? 'single_choice' : newType,
        type: newType,
        sectionId,
        points,
        options,
        statementAnswers,
        correctAnswer: newType === 'multiple_choice' ? 'A' : newType === 'short_answer' ? '' : undefined,
      };
    });
  };

  const handleMoveDraft = (index: number, direction: 'up' | 'down') => {
    setDrafts((prev) => {
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy.map((item, idx) => ({ ...item, number: idx + 1 }));
    });
  };

  const handleDeleteDraft = (tempId: string) => {
    setDrafts((prev) =>
      prev
        .filter((d) => d.tempId !== tempId)
        .map((item, idx) => ({ ...item, number: idx + 1 }))
    );
  };

  const handleAddBlankDraft = (type: QuestionType = 'multiple_choice') => {
    const newIndex = drafts.length;
    const defaultText = 'Nhập nội dung câu hỏi mới (hỗ trợ công thức $x^2 + y^2 = r^2$)...';
    const blank: ExtractedQuestionDraft = applySectionDefaults(
      {
        tempId: `latex_manual_${Date.now()}_${newIndex}`,
        number: newIndex + 1,
        questionType: type === 'multiple_choice' ? 'single_choice' : type,
        type,
        questionText: defaultText,
        content: defaultText,
        options:
          type === 'true_false'
            ? ensureFourStatements()
            : type === 'multiple_choice'
            ? [
                { id: `opt_${Date.now()}_A`, label: 'A', text: '', content: '', isCorrect: true },
                { id: `opt_${Date.now()}_B`, label: 'B', text: '', content: '', isCorrect: false },
                { id: `opt_${Date.now()}_C`, label: 'C', text: '', content: '', isCorrect: false },
                { id: `opt_${Date.now()}_D`, label: 'D', text: '', content: '', isCorrect: false },
              ]
            : [],
        correctAnswer: type === 'multiple_choice' ? 'A' : '',
        points: type === 'true_false' ? 1.0 : 0.25,
        difficulty: 'medium',
        topic: 'Chủ đề chung',
        confidence: 1,
        needsReview: false,
        warnings: [],
        selected: true,
      },
      newIndex
    );
    setDrafts((prev) => [...prev, blank]);
  };

  const validateSelectedDrafts = (): string | null => {
    const selected = drafts.filter((d) => d.selected);
    if (selected.length === 0) {
      return 'Vui lòng chọn ít nhất 1 câu hỏi để lưu.';
    }

    for (const d of selected) {
      if (!d.content || !d.content.trim()) {
        return `Câu ${d.number}: Nội dung câu hỏi không được để trống.`;
      }
      if (d.type === 'multiple_choice') {
        const opts = d.options || [];
        if (opts.some((o) => !o.content || !o.content.trim())) {
          return `Câu ${d.number} (Phần I): Vui lòng nhập đầy đủ nội dung cho cả 4 phương án A, B, C, D.`;
        }
        if (!opts.some((o) => o.isCorrect)) {
          return `Câu ${d.number} (Phần I): Vui lòng chọn 1 phương án đúng (A, B, C hoặc D).`;
        }
      } else if (d.type === 'true_false') {
        const opts = d.options || [];
        if (opts.length !== 4 || opts.some((o) => !o.content || !o.content.trim())) {
          return `Câu ${d.number} (Phần II): Vui lòng nhập đầy đủ nội dung cho 4 mệnh đề a), b), c), d).`;
        }
      } else if (d.type === 'short_answer' || d.type === 'fill_in_the_blank') {
        const ans = Array.isArray(d.correctAnswer) ? d.correctAnswer[0] : d.correctAnswer;
        const val = validateShortAnswerInput(ans, true);
        if (!val.valid) {
          return `Câu ${d.number} (Phần III): ${val.error}`;
        }
      }
    }

    return null;
  };

  const handleConfirmSave = async (action: 'save_bank' | 'create_exam') => {
    const validationErr = validateSelectedDrafts();
    if (validationErr) {
      setErrorBanner(validationErr);
      return;
    }

    setErrorBanner(null);
    setIsSaving(true);

    try {
      const selected = drafts.filter((d) => d.selected);
      const selectedSubObj = subjects.find((s) => s.id === subjectId);
      const formattedQuestions: Partial<Question>[] = selected.map((d) => {
        const isTf = d.type === 'true_false';
        const isShort = d.type === 'short_answer' || d.type === 'fill_in_the_blank';
        const normalizedOptions = (d.options || []).map((o, idx) => {
          const lbl =
            o.label ||
            o.id ||
            (isTf ? ['a', 'b', 'c', 'd'][idx] : ['A', 'B', 'C', 'D'][idx]);
          const txt = (o.content ?? o.text ?? '').trim();
          return {
            id: lbl,
            label: lbl,
            text: txt,
            content: txt,
            isCorrect: Boolean(o.isCorrect),
          };
        });
        const correctOpt = normalizedOptions.find((o) => o.isCorrect);
        const tfSummary = isTf
          ? TRUE_FALSE_STATEMENT_KEYS.map(
              (k) => `${k}: ${d.statementAnswers?.[k] ? 'Đúng' : 'Sai'}`
            ).join(', ')
          : undefined;

        return {
          questionText: (d.content || d.questionText || '').trim(),
          content: (d.content || d.questionText || '').trim(),
          latexSource: d.latexSource || (d.content || '').trim(),
          questionType: isTf ? 'true_false' : isShort ? 'short_answer' : 'single_choice',
          type: d.type,
          sectionId: d.sectionId,
          subjectId,
          subjectName: selectedSubObj?.name || 'Toán học',
          grade,
          topic:
            d.topic ||
            (isTf
              ? 'Phần II - Đúng / Sai'
              : isShort
              ? 'Phần III - Trả lời ngắn'
              : 'Phần I - Trắc nghiệm'),
          difficulty: d.difficulty || 'medium',
          options: isShort ? [] : normalizedOptions,
          statementAnswers: isTf ? d.statementAnswers : undefined,
          correctAnswer:
            d.type === 'multiple_choice' || d.type === 'single_choice'
              ? correctOpt?.id || d.correctAnswer || 'A'
              : isTf
              ? tfSummary
              : String(d.correctAnswer ?? '').trim(),
          acceptedAnswers: isShort ? d.acceptedAnswers || [] : undefined,
          maxLength: isShort ? 4 : undefined,
          explanation: d.explanation || '',
          points: d.points || (isTf ? 1.0 : 0.25),
          tags: ['LaTeX', isTf ? 'Đúng/Sai' : isShort ? 'Trả lời ngắn' : 'Trắc nghiệm'],
          images: [],
          status: 'approved',
          source: 'imported',
        };
      });

      await onImportQuestions(formattedQuestions, action);
      onClose();
    } catch (err: any) {
      setErrorBanner(err?.message || 'Lỗi khi lưu câu hỏi từ LaTeX.');
    } finally {
      setIsSaving(false);
    }
  };

  const visibleDrafts = drafts.filter((d) =>
    activeFilterSection === 'all' ? true : d.sectionId === activeFilterSection
  );

  const countBySection = {
    part_1_mcq: drafts.filter((d) => d.sectionId === 'part_1_mcq').length,
    part_2_tf: drafts.filter((d) => d.sectionId === 'part_2_tf').length,
    part_3_short: drafts.filter((d) => d.sectionId === 'part_3_short').length,
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-950 via-indigo-900 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
              <FileCode className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Chuyển đổi từ LaTeX sang Bài tập tương tác (Import from LaTeX)
              </h2>
              <p className="text-xs text-indigo-200">
                Hỗ trợ chuẩn cấu trúc đề 10 điểm (Phần I: Trắc nghiệm, Phần II: Đúng/Sai 4 ý a-b-c-d, Phần III: Trả lời ngắn 1–4 ký tự) & KaTeX
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <button
              type="button"
              onClick={() => setStep('input')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-colors ${
                step === 'input'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span>1. Nguồn LaTeX / Tệp .tex</span>
            </button>
            <span className="text-slate-400">→</span>
            <button
              type="button"
              disabled={drafts.length === 0}
              onClick={() => drafts.length > 0 && setStep('review')}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-colors ${
                step === 'review'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 disabled:opacity-50'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>2. Duyệt, Chỉnh sửa & Đáp án ({drafts.length} câu)</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {subjects.length > 0 && (
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    Môn: {s.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="10">Khối 10</option>
              <option value="11">Khối 11</option>
              <option value="12">Khối 12</option>
            </select>
          </div>
        </div>

        {/* Error banner */}
        {errorBanner && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">{errorBanner}</div>
            <button
              onClick={() => setErrorBanner(null)}
              className="text-rose-500 hover:text-rose-700 text-xs font-semibold"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'input' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
              {/* Left: LaTeX Editor + Upload */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-indigo-600" />
                    <span>Mã nguồn LaTeX (.tex)</span>
                    {uploadedFileName && (
                      <span className="px-2 py-0.5 text-xs rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {uploadedFileName}
                      </span>
                    )}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".tex,.txt,.latex"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Tải tệp .tex</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLatexSource(SAMPLE_STANDARD_LATEX_SOURCE);
                        setUploadedFileName('de_mau_chuan_10_diem.tex');
                        setErrorBanner(null);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Chèn mẫu LaTeX chuẩn</span>
                    </button>
                  </div>
                </div>

                <textarea
                  value={latexSource}
                  onChange={(e) => setLatexSource(e.target.value)}
                  placeholder={`Dán mã nguồn LaTeX vào đây...\nHỗ trợ:\n- \\begin{ex} ... \\choice{\\True A}{B}{C}{D} ... \\end{ex}\n- \\choiceTF{\\True Mệnh đề a}{Mệnh đề b}{...}{...}\n- \\shortans{1,5}\n- Hoặc định dạng Câu 1., A. B. C. D., a) b) c) d), Đáp án: ...`}
                  rows={16}
                  className="w-full flex-1 font-mono text-xs leading-relaxed p-4 rounded-xl border border-slate-300 bg-slate-950 text-emerald-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useAiAssist}
                      onChange={(e) => setUseAiAssist(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-medium">
                      Kết hợp AI (Gemini 3.8 Flash) để chuẩn hóa cấu trúc LaTeX phức tạp hoặc không theo mẫu
                    </span>
                  </label>
                  <span className="text-xs text-slate-400">
                    {latexSource.length.toLocaleString()} ký tự
                  </span>
                </div>
              </div>

              {/* Right: Live Math Preview & Supported Syntax Guide */}
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-indigo-600" />
                    <span>Xem trước công thức Toán học (Live KaTeX Preview)</span>
                  </span>
                </div>

                <div className="flex-1 p-4 rounded-xl border border-slate-200 bg-slate-50 overflow-y-auto max-h-[380px]">
                  {latexSource.trim() ? (
                    <div className="text-sm text-slate-800 whitespace-pre-wrap">
                      <MathRenderer content={latexSource} showWarnings />
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-12">
                      <FileCode className="w-10 h-10 mb-2 text-slate-300" />
                      <p className="text-sm font-medium text-slate-500">
                        Nhập hoặc tải tệp LaTeX để xem trước công thức toán học trực tiếp
                      </p>
                      <p className="text-xs mt-1 max-w-md">
                        Bảo toàn nguyên vẹn phân số (\frac), căn thức (\sqrt), tích phân (\int), giới hạn (\lim), hệ phương trình (\begin&#123;cases&#125;) và ma trận.
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs text-slate-700 space-y-1.5">
                  <div className="font-bold text-indigo-950">
                    Các cấu trúc LaTeX được nhận diện tự động:
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-slate-600">
                    <li>
                      <strong>Phần I (Trắc nghiệm 4 lựa chọn):</strong>{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\choice&#123;\True ...&#125;&#123;...&#125;&#123;...&#125;&#123;...&#125;</code> hoặc <code className="bg-white px-1 py-0.5 rounded border">A. ... B. ... C. ... D. ...</code>
                    </li>
                    <li>
                      <strong>Phần II (Đúng/Sai 4 mệnh đề a, b, c, d):</strong>{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\choiceTF&#123;\True ...&#125;&#123;...&#125;&#123;\True ...&#125;&#123;...&#125;</code> hoặc <code className="bg-white px-1 py-0.5 rounded border">a) ... b) ... c) ... d) ...</code>
                    </li>
                    <li>
                      <strong>Phần III (Trả lời ngắn 1–4 ký tự):</strong>{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\shortans&#123;2,5&#125;</code> hoặc <code className="bg-white px-1 py-0.5 rounded border">Đáp án: 2,5</code>
                    </li>
                    <li>
                      <strong>Lời giải chi tiết:</strong>{' '}
                      <code className="bg-white px-1 py-0.5 rounded border">\loigiai&#123;...&#125;</code> hoặc <code className="bg-white px-1 py-0.5 rounded border">Lời giải: ...</code>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            /* STEP 2: CONVERSION REVIEW & ANSWER-KEY EDITOR */
            <div className="space-y-5">
              {/* Section Summary & Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Tất cả ({drafts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('part_1_mcq')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'part_1_mcq'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Phần I: Trắc nghiệm ({countBySection.part_1_mcq})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('part_2_tf')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'part_2_tf'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Phần II: Đúng / Sai ({countBySection.part_2_tf})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilterSection('part_3_short')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      activeFilterSection === 'part_3_short'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Phần III: Trả lời ngắn ({countBySection.part_3_short})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddBlankDraft('multiple_choice')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Trắc nghiệm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlankDraft('true_false')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Đúng/Sai</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlankDraft('short_answer')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Trả lời ngắn</span>
                  </button>
                </div>
              </div>

              {globalWarnings.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Lưu ý khi chuyển đổi LaTeX ({globalWarnings.length}):</span>
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                    {globalWarnings.slice(0, 5).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Question Cards */}
              <div className="space-y-4">
                {visibleDrafts.map((draft) => {
                  const fullIndex = drafts.findIndex((d) => d.tempId === draft.tempId);
                  const shortValidation =
                    draft.type === 'short_answer'
                      ? validateShortAnswerInput(draft.correctAnswer, true)
                      : null;

                  return (
                    <div
                      key={draft.tempId}
                      className={`rounded-xl border p-5 transition-all ${
                        draft.needsReview
                          ? 'border-amber-300 bg-amber-50/20'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      {/* Card Top Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={draft.selected}
                            onChange={(e) =>
                              updateDraft(draft.tempId, (prev) => ({
                                ...prev,
                                selected: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-bold">
                            Câu {draft.number}
                          </span>
                          <select
                            value={draft.type}
                            onChange={(e) =>
                              handleChangeQuestionType(
                                draft.tempId,
                                e.target.value as QuestionType
                              )
                            }
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800"
                          >
                            <option value="multiple_choice">
                              Phần I — Trắc nghiệm 4 lựa chọn (0.25đ)
                            </option>
                            <option value="true_false">
                              Phần II — Đúng / Sai 4 mệnh đề a,b,c,d (1.0đ)
                            </option>
                            <option value="short_answer">
                              Phần III — Trả lời ngắn 1–4 ký tự (0.25đ)
                            </option>
                          </select>
                          <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-200">
                            {draft.points} điểm
                          </span>
                          {draft.needsReview && (
                            <span className="px-2.5 py-1 rounded-md bg-amber-100 text-amber-800 text-xs font-semibold flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Cần kiểm tra đáp án</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={fullIndex === 0}
                            onClick={() => handleMoveDraft(fullIndex, 'up')}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            title="Di chuyển lên"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={fullIndex === drafts.length - 1}
                            onClick={() => handleMoveDraft(fullIndex, 'down')}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                            title="Di chuyển xuống"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDraft(draft.tempId)}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="Xóa câu hỏi"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Stem Editor + Live Preview */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Nội dung câu hỏi (LaTeX):
                          </label>
                          <textarea
                            rows={3}
                            value={draft.content}
                            onChange={(e) =>
                              updateDraft(draft.tempId, (prev) => ({
                                ...prev,
                                content: e.target.value,
                              }))
                            }
                            className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Hiển thị công thức (KaTeX):
                          </label>
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 min-h-[76px] text-sm text-slate-800">
                            <MathRenderer content={draft.content || draft.questionText || ''} showWarnings />
                          </div>
                        </div>
                      </div>

                      {/* Options / Answer Key Configuration by Question Type */}
                      {draft.type === 'multiple_choice' && (
                        <div className="space-y-2.5">
                          <div className="text-xs font-bold text-slate-700">
                            Phương án lựa chọn & Đáp án đúng (Chọn 1 đáp án đúng):
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(draft.options || []).map((opt, oIdx) => (
                              <div
                                key={opt.id || oIdx}
                                className={`p-3 rounded-xl border flex flex-col gap-2 ${
                                  opt.isCorrect
                                    ? 'border-emerald-500 bg-emerald-50/50'
                                    : 'border-slate-200 bg-slate-50/50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                                    <input
                                      type="radio"
                                      name={`mcq_correct_${draft.tempId}`}
                                      checked={Boolean(opt.isCorrect)}
                                      onChange={() =>
                                        updateDraft(draft.tempId, (prev) => ({
                                          ...prev,
                                          needsReview: false,
                                          correctAnswer: opt.label,
                                          options: (prev.options || []).map((o, idx) => ({
                                            ...o,
                                            isCorrect: idx === oIdx,
                                          })),
                                        }))
                                      }
                                      className="text-emerald-600 focus:ring-emerald-500"
                                    />
                                    <span>Phương án {opt.label}</span>
                                    {opt.isCorrect && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px]">
                                        ĐÁP ÁN ĐÚNG
                                      </span>
                                    )}
                                  </label>
                                </div>
                                <input
                                  type="text"
                                  value={opt.content}
                                  onChange={(e) =>
                                    updateDraft(draft.tempId, (prev) => ({
                                      ...prev,
                                      options: (prev.options || []).map((o, idx) =>
                                        idx === oIdx ? { ...o, content: e.target.value } : o
                                      ),
                                    }))
                                  }
                                  placeholder={`Nội dung phương án ${opt.label}...`}
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                                />
                                {opt.content && (
                                  <div className="text-xs text-slate-700 px-1">
                                    <MathRenderer content={opt.content} />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {draft.type === 'true_false' && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700">
                              Cấu hình 4 mệnh đề a), b), c), d) (1 câu đúng = 0.1đ | 2 câu = 0.25đ | 3 câu = 0.5đ | 4 câu = 1.0đ):
                            </span>
                          </div>
                          <div className="space-y-2">
                            {TRUE_FALSE_STATEMENT_KEYS.map((stmtKey: TrueFalseStatementKey, sIdx) => {
                              const opt = draft.options?.[sIdx] || {
                                id: `stmt_${stmtKey}`,
                                label: stmtKey,
                                content: '',
                                isCorrect: false,
                              };
                              const isTrue =
                                draft.statementAnswers &&
                                typeof draft.statementAnswers[stmtKey] === 'boolean'
                                  ? draft.statementAnswers[stmtKey]
                                  : Boolean(opt.isCorrect);

                              return (
                                <div
                                  key={stmtKey}
                                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col md:flex-row md:items-center gap-3"
                                >
                                  <span className="w-8 h-8 rounded-lg bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                    {stmtKey})
                                  </span>
                                  <div className="flex-1 space-y-1">
                                    <input
                                      type="text"
                                      value={opt.content}
                                      onChange={(e) =>
                                        updateDraft(draft.tempId, (prev) => {
                                          const nextOpts = ensureFourStatements(
                                            prev.options,
                                            prev.statementAnswers
                                          ).map((o, idx) =>
                                            idx === sIdx ? { ...o, content: e.target.value } : o
                                          );
                                          return {
                                            ...prev,
                                            options: nextOpts,
                                          };
                                        })
                                      }
                                      placeholder={`Nhập nội dung mệnh đề ${stmtKey})...`}
                                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                                    />
                                    {opt.content && (
                                      <div className="text-xs text-slate-700 pl-1">
                                        <MathRenderer content={opt.content} />
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateDraft(draft.tempId, (prev) => {
                                          const nextStmts = {
                                            ...(prev.statementAnswers || {
                                              a: false,
                                              b: false,
                                              c: false,
                                              d: false,
                                            }),
                                            [stmtKey]: true,
                                          };
                                          return {
                                            ...prev,
                                            needsReview: false,
                                            statementAnswers: nextStmts,
                                            options: ensureFourStatements(prev.options, nextStmts),
                                          };
                                        })
                                      }
                                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                        isTrue
                                          ? 'bg-emerald-600 text-white shadow-sm'
                                          : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
                                      }`}
                                    >
                                      Đúng
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateDraft(draft.tempId, (prev) => {
                                          const nextStmts = {
                                            ...(prev.statementAnswers || {
                                              a: false,
                                              b: false,
                                              c: false,
                                              d: false,
                                            }),
                                            [stmtKey]: false,
                                          };
                                          return {
                                            ...prev,
                                            needsReview: false,
                                            statementAnswers: nextStmts,
                                            options: ensureFourStatements(prev.options, nextStmts),
                                          };
                                        })
                                      }
                                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                        !isTrue
                                          ? 'bg-rose-600 text-white shadow-sm'
                                          : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-100'
                                      }`}
                                    >
                                      Sai
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {(draft.type === 'short_answer' || draft.type === 'fill_in_the_blank') && (
                        <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-bold text-slate-800">
                              Đáp án trả lời ngắn chuẩn (Bắt buộc từ 1 đến 4 ký tự, ví dụ: 12, -3, 1.5, 1,5):
                            </label>
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded ${
                                shortValidation?.valid
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {String(draft.correctAnswer ?? '').trim().length}/4 ký tự
                            </span>
                          </div>
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            <input
                              type="text"
                              value={String(draft.correctAnswer ?? '')}
                              onChange={(e) =>
                                updateDraft(draft.tempId, (prev) => ({
                                  ...prev,
                                  needsReview: false,
                                  correctAnswer: e.target.value,
                                }))
                              }
                              placeholder="Nhập đáp án 1-4 ký tự..."
                              className={`w-full sm:w-64 px-3 py-2 text-sm font-mono font-bold rounded-lg border bg-white ${
                                shortValidation?.valid
                                  ? 'border-slate-300 focus:ring-indigo-500'
                                  : 'border-rose-400 focus:ring-rose-500'
                              }`}
                            />
                            {!shortValidation?.valid && shortValidation?.error && (
                              <span className="text-xs text-rose-700 font-medium">
                                {shortValidation.error}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Explanation */}
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Lời giải / Hướng dẫn chấm (Hỗ trợ LaTeX):
                        </label>
                        <input
                          type="text"
                          value={draft.explanation || ''}
                          onChange={(e) =>
                            updateDraft(draft.tempId, (prev) => ({
                              ...prev,
                              explanation: e.target.value,
                            }))
                          }
                          placeholder="Nhập lời giải chi tiết (tùy chọn)..."
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {step === 'input' ? (
            <>
              <div className="text-xs text-slate-500">
                Mọi công thức LaTeX được kiểm tra cú pháp và bảo toàn nguyên gốc trước khi lưu.
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isConverting || !latexSource.trim()}
                  onClick={() => handleConvertLatex(false)}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-sm"
                >
                  {isConverting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang phân tích LaTeX...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>Chuyển đổi sang Bài tập tương tác</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('input')}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 border border-slate-300 bg-white hover:bg-slate-100"
              >
                ← Quay lại sửa nguồn LaTeX
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleConfirmSave('save_bank')}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-sm"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {mode === 'exam_editor'
                      ? `Đưa ${drafts.filter((d) => d.selected).length} câu vào Đề thi`
                      : `Lưu ${drafts.filter((d) => d.selected).length} câu vào Ngân hàng câu hỏi`}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
