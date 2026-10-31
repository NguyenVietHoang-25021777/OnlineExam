import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Sparkles,
  X,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Layers,
  RefreshCw
} from 'lucide-react';
import { Subject, ExtractedQuestionDraft } from '../../types';
import { uploadDocumentFile } from '../../services/dbService';

interface ExamDocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  teacherId: string;
  onExtractionComplete: (data: {
    docTitle: string;
    sourceFileName: string;
    fileUrl?: string;
    subjectId: string;
    subjectName: string;
    drafts: ExtractedQuestionDraft[];
  }) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const ALLOWED_EXTS = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt', 'jpg', 'jpeg', 'png'];
const MAX_FILE_SIZE_MB = 25;

export const ExamDocumentUploadModal: React.FC<ExamDocumentUploadModalProps> = ({
  isOpen,
  onClose,
  subjects,
  teacherId,
  onExtractionComplete,
  showToast
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || '');
  const [gradeHint, setGradeHint] = useState<string>('Khối 10');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChosen(e.dataTransfer.files[0]);
    }
  };

  const handleFileChosen = (file: File) => {
    setErrorMsg('');
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTS.includes(ext)) {
      setErrorMsg(`Định dạng tệp .${ext} không được hỗ trợ. Vui lòng chọn PDF, DOCX, XLSX, PPTX hoặc ảnh JPG/PNG.`);
      return;
    }
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setErrorMsg(`Dung lượng tệp (${(file.size / 1024 / 1024).toFixed(1)}MB) vượt quá giới hạn 25MB.`);
      return;
    }
    setSelectedFile(file);
  };

  const handleProcessAndExtract = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setErrorMsg('');
    setUploadProgress(10);
    setProcessingStep('1/3: Đang tải tệp đề thi lên Firebase Storage...');

    try {
      // 1. Upload to Firebase Storage
      const { fileUrl, storagePath } = await uploadDocumentFile(
        teacherId || 'teacher_user',
        selectedFile,
        (percent) => {
          setUploadProgress(Math.min(95, Math.round(percent * 0.4)));
        }
      );

      setUploadProgress(45);
      setProcessingStep('2/3: Đang đọc nội dung & mã hóa dữ liệu đa phương tiện...');

      // Convert to base64 for fast multimodal transmission
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const res = reader.result as string;
          const base64 = res.split(',')[1] || res;
          resolve(base64);
        };
        reader.onerror = reject;
      });
      reader.readAsDataURL(selectedFile);
      const fileData = await base64Promise;

      setUploadProgress(60);
      setProcessingStep('3/3: Document AI (Gemini 3.8 Flash) đang bóc tách câu hỏi & công thức toán LaTeX...');

      const ext = selectedFile.name.split('.').pop()?.toLowerCase() || '';
      const subjectObj = subjects.find(s => s.id === selectedSubjectId);

      // Call extraction endpoint
      const response = await fetch('/api/ai/extract-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData,
          fileUrl,
          fileName: selectedFile.name,
          fileType: ext,
          subjectName: subjectObj?.name || 'Môn học',
          gradeHint
        })
      });

      setUploadProgress(90);

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || errJson.details || 'Không thể trích xuất câu hỏi từ tài liệu');
      }

      const result = await response.json();
      setUploadProgress(100);

      if (!result.questions || result.questions.length === 0) {
        throw new Error('AI không phát hiện được câu hỏi nào trong tài liệu này. Vui lòng kiểm tra lại định dạng tài liệu.');
      }

      // Map to draft items
      const drafts: ExtractedQuestionDraft[] = result.questions.map((q: any, idx: number) => ({
        tempId: `draft_${Date.now()}_${idx}`,
        questionText: q.questionText || `Câu ${idx + 1}`,
        questionType: q.questionType || 'single_choice',
        difficulty: q.difficulty || 'medium',
        options: Array.isArray(q.options)
          ? q.options.map((opt: any, oIdx: number) => ({
              id: opt.id || String.fromCharCode(65 + oIdx),
              text: opt.text || ''
            }))
          : [],
        correctAnswer: q.correctAnswer || undefined,
        points: typeof q.points === 'number' ? q.points : 1,
        explanation: q.explanation || '',
        tags: q.tags || [],
        sourcePage: q.sourcePage || 1,
        approved: true, // Default approved for teacher review
        isUncertain: Boolean(q.isUncertain),
        uncertaintyReason: q.uncertaintyReason || '',
        confidenceScore: q.confidenceScore || 0.95
      }));

      showToast(`AI đã trích xuất thành công ${drafts.length} câu hỏi từ "${selectedFile.name}"!`);

      onExtractionComplete({
        docTitle: selectedFile.name.replace(/\.[^/.]+$/, ''),
        sourceFileName: selectedFile.name,
        fileUrl,
        subjectId: selectedSubjectId,
        subjectName: subjectObj?.name || 'Môn học chung',
        drafts
      });

      onClose();
    } catch (err: any) {
      console.error('Document to Exam failed:', err);
      setErrorMsg(err.message || 'Xử lý tài liệu đề thi thất bại. Vui lòng thử lại.');
    } finally {
      setIsProcessing(false);
      setUploadProgress(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 text-xs space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-indigo-600" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                Tạo Đề Thi Trực Tuyến Từ Tệp Tài Liệu (AI)
              </h3>
              <p className="text-[11px] text-slate-500">
                Tự động bóc tách câu hỏi, trắc nghiệm, tự luận và công thức toán từ PDF/DOCX
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Configuration settings before extraction */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Bộ môn của đề thi <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedSubjectId}
              onChange={e => setSelectedSubjectId(e.target.value)}
              disabled={isProcessing}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              {subjects.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Khối lớp tham khảo
            </label>
            <select
              value={gradeHint}
              onChange={e => setGradeHint(e.target.value)}
              disabled={isProcessing}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              <option value="Khối 10">Lớp 10</option>
              <option value="Khối 11">Lớp 11</option>
              <option value="Khối 12">Lớp 12</option>
              <option value="THCS">Khối THCS</option>
            </select>
          </div>
        </div>

        {/* Drag & Drop File Upload Box */}
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => !isProcessing && fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
            dragActive
              ? 'border-indigo-500 bg-indigo-50/50 scale-[1.01]'
              : selectedFile
              ? 'border-emerald-400 bg-emerald-50/30'
              : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/20'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={e => e.target.files && e.target.files[0] && handleFileChosen(e.target.files[0])}
            accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.jpg,.jpeg,.png"
            disabled={isProcessing}
            className="hidden"
          />

          {selectedFile ? (
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-800 text-sm">{selectedFile.name}</h4>
              <p className="text-[11px] text-slate-500">
                Kích thước: {(selectedFile.size / 1024 / 1024).toFixed(2)} MB &bull; Sẵn sàng phân tích
              </p>
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setSelectedFile(null);
                }}
                disabled={isProcessing}
                className="text-xs text-rose-600 font-semibold hover:underline"
              >
                Chọn tệp khác
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 mx-auto flex items-center justify-center">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div>
                <p className="font-bold text-slate-800 text-sm">
                  Kéo thả tệp đề thi vào đây, hoặc <span className="text-indigo-600">chọn từ máy tính</span>
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Định dạng: PDF, Word (DOCX), Excel (XLSX), PowerPoint (PPTX), Ảnh chụp đề thi (JPG, PNG)
                </p>
              </div>
              <span className="inline-block px-2.5 py-1 rounded-full bg-slate-200 text-slate-600 text-[10px] font-semibold">
                Dung lượng tối đa: 25MB
              </span>
            </div>
          )}
        </div>

        {/* Processing State & Progress Bar */}
        {isProcessing && (
          <div className="p-4 bg-indigo-50/70 rounded-xl border border-indigo-200 space-y-2">
            <div className="flex items-center justify-between font-semibold text-indigo-900 text-xs">
              <span className="flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span>{processingStep}</span>
              </span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 bg-indigo-200/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 italic">
              AI đang phân tích từng câu hỏi, trích xuất phương án A/B/C/D và chuẩn hóa công thức toán học...
            </p>
          </div>
        )}

        {/* Error message */}
        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-start gap-2 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Xảy ra lỗi trong quá trình xử lý:</p>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
          >
            Hủy bỏ
          </button>

          <button
            type="button"
            onClick={handleProcessAndExtract}
            disabled={!selectedFile || isProcessing}
            className="px-5 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs flex items-center gap-1.5 disabled:opacity-50 transition-all"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>{isProcessing ? 'Đang trích xuất đề thi...' : 'Bắt đầu trích xuất đề thi'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
