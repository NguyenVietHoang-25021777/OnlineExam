import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  Sparkles,
  X,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Zap,
  StopCircle
} from 'lucide-react';
import {
  Subject,
  ExtractedQuestionDraft,
  ExtractionJobMode,
  ExtractionJob,
  SharedStimulusGroup
} from '../../types';
import {
  uploadDocumentFile,
  startExtractionJob,
  pollExtractionJob,
  retryExtractionJob,
  cancelExtractionJob
} from '../../services/dbService';
import { syncQuestionsAndStimulusGroups } from '../../utils/sharedStimulus';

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
    stimulusGroups?: SharedStimulusGroup[];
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
  const [extractionMode, setExtractionMode] = useState<ExtractionJobMode>('quality');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeJob, setActiveJob] = useState<ExtractionJob | null>(null);
  const [uploadedMeta, setUploadedMeta] = useState<{ fileUrl: string; storagePath: string; fileId?: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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
    setActiveJob(null);
    setUploadedMeta(null);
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

  const finishWithJobResult = (job: ExtractionJob, fileUrl?: string) => {
    if (!selectedFile) return;
    const subjectObj = subjects.find(s => s.id === selectedSubjectId);
    const seed = Date.now();
    const rawDrafts: ExtractedQuestionDraft[] = (job.questions || []).map((q: any, idx: number) => ({
      tempId: q.tempId || `draft_${seed}_${idx}`,
      questionText: q.questionText || `Câu ${idx + 1}`,
      subjectId: selectedSubjectId,
      subjectName: subjectObj?.name || 'Môn học chung',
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
      diagrams: q.diagrams,
      images: q.images || [],
      sourcePage: q.sourcePage || 1,
      sourcePages: q.sourcePages,
      sourceQuestionNumber: q.sourceQuestionNumber,
      stimulusGroupId: q.stimulusGroupId,
      hasSharedStimulus: q.hasSharedStimulus,
      stimulusQuestionIndex: q.stimulusQuestionIndex,
      hasIndividualMedia: q.hasIndividualMedia,
      referencedFigureLabel: q.referencedFigureLabel,
      status: 'draft',
      approved: true,
      isUncertain: Boolean(q.isUncertain),
      uncertaintyReason: q.uncertaintyReason || '',
      confidenceScore: q.confidenceScore || 0.95
    }));

    const synced = syncQuestionsAndStimulusGroups(job.stimulusGroups || [], rawDrafts);
    const groupSummary =
      synced.stimulusGroups.length > 0
        ? ` và ${synced.stimulusGroups.length} nhóm dữ kiện dùng chung`
        : '';

    showToast(`AI đã trích xuất thành công ${synced.questions.length} câu hỏi${groupSummary} từ "${selectedFile.name}"!`);

    onExtractionComplete({
      docTitle: selectedFile.name.replace(/\.[^/.]+$/, ''),
      sourceFileName: selectedFile.name,
      fileUrl,
      subjectId: selectedSubjectId,
      subjectName: subjectObj?.name || 'Môn học chung',
      drafts: synced.questions,
      stimulusGroups: synced.stimulusGroups
    });

    onClose();
  };

  const pollJobUntilDone = async (initialJob: ExtractionJob, fileUrl?: string) => {
    let job = initialJob;
    if (!isMountedRef.current) return;
    setActiveJob(job);

    while ((job.status === 'queued' || job.status === 'processing') && isMountedRef.current) {
      const chunkProgress = Math.round((job.progressPercent || 10) * 0.65);
      setUploadProgress(Math.min(98, 35 + chunkProgress));
      setProcessingStep(
        `AI (${job.mode === 'fast' ? 'Tốc độ nhanh' : 'Chất lượng cao'}) đang xử lý phần ${job.processedChunks}/${job.totalChunks} • Đã thu được ${job.extractedQuestionsCount} câu hỏi...`
      );
      await new Promise(r => setTimeout(r, 1400));
      if (!isMountedRef.current) return;
      job = await pollExtractionJob(job.id);
      if (!isMountedRef.current) return;
      setActiveJob(job);
    }

    if (!isMountedRef.current) return;
    if (job.status === 'completed' || (job.status === 'partial' && job.questions.length > 0)) {
      setUploadProgress(100);
      finishWithJobResult(job, fileUrl);
    } else if (job.status === 'cancelled') {
      setErrorMsg('Tiến trình trích xuất đã được dừng theo yêu cầu.');
    } else {
      throw new Error(
        job.errorMessage ||
          'AI không phát hiện được câu hỏi nào trong tài liệu này. Vui lòng kiểm tra lại định dạng tài liệu hoặc thử lại.'
      );
    }
  };

  const handleProcessAndExtract = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setErrorMsg('');
    setUploadProgress(10);
    setProcessingStep('1/3: Đang tải tệp đề thi lên kho lưu trữ...');

    try {
      let meta = uploadedMeta;
      if (!meta) {
        meta = await uploadDocumentFile(
          teacherId || 'teacher_user',
          selectedFile,
          (percent) => {
            setUploadProgress(Math.min(30, Math.round(percent * 0.3)));
          }
        );
        setUploadedMeta(meta);
      }

      setUploadProgress(35);
      setProcessingStep('2/3: Đang phân đoạn tài liệu & khởi chạy tiến trình AI...');

      const ext = selectedFile.name.split('.').pop()?.toLowerCase() || '';
      const subjectObj = subjects.find(s => s.id === selectedSubjectId);

      const job = await startExtractionJob({
        fileId: meta.fileId,
        storagePath: meta.storagePath,
        fileUrl: meta.fileUrl,
        fileName: selectedFile.name,
        fileType: ext,
        subjectId: selectedSubjectId,
        subjectName: subjectObj?.name || 'Môn học',
        gradeHint,
        mode: extractionMode
      });

      await pollJobUntilDone(job, meta.fileUrl);
    } catch (err: any) {
      console.error('Document to Exam failed:', err);
      setErrorMsg(err.message || 'Xử lý tài liệu đề thi thất bại. Vui lòng thử lại.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRetryFailedChunks = async () => {
    if (!activeJob) {
      await handleProcessAndExtract();
      return;
    }
    setIsProcessing(true);
    setErrorMsg('');
    try {
      setProcessingStep('Đang thử lại các phần chưa hoàn tất...');
      const retriedJob = await retryExtractionJob(activeJob.id, extractionMode);
      await pollJobUntilDone(retriedJob, uploadedMeta?.fileUrl);
    } catch (err: any) {
      setErrorMsg(err.message || 'Thử lại thất bại.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob) return;
    try {
      const cancelled = await cancelExtractionJob(activeJob.id);
      setActiveJob(cancelled);
      setIsProcessing(false);
    } catch (_e) {
      // Ignore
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
                Tạo Đề Thi Trực Tuyến Từ Tệp Tài Liệu
              </h3>
              <p className="text-[11px] text-slate-500">
                Nhận diện tự động dữ kiện dùng chung xuyên trang, công thức LaTeX &amp; tự động ghép Bảng đáp án
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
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

        {/* AI Extraction Mode Selector */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
          <div>
            <span className="font-bold text-slate-800 block">Chế độ AI trích xuất:</span>
            <span className="text-[11px] text-slate-500">
              {extractionMode === 'quality'
                ? 'Phân tích sâu công thức Toán/KHTN, ký hiệu LaTeX và đồng bộ bảng đáp án'
                : 'Tối ưu tốc độ phản hồi nhanh cho đề thi văn bản tiêu chuẩn'}
            </span>
          </div>
          <div className="flex items-center bg-slate-200/70 p-1 rounded-xl shrink-0">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setExtractionMode('quality')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                extractionMode === 'quality'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Chất lượng cao</span>
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setExtractionMode('fast')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                extractionMode === 'fast'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Tốc độ nhanh</span>
            </button>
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
                  setActiveJob(null);
                  setUploadedMeta(null);
                }}
                disabled={isProcessing}
                className="text-xs text-rose-600 font-semibold hover:underline cursor-pointer"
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
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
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
            <div className="flex items-center justify-between pt-1">
              <p className="text-[10px] text-slate-500 italic">
                Hệ thống xử lý theo từng phần (chunk) không giới hạn 10 giây, đảm bảo bóc tách đầy đủ câu hỏi...
              </p>
              {activeJob && (
                <button
                  type="button"
                  onClick={handleCancelJob}
                  className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <StopCircle className="w-3.5 h-3.5" />
                  <span>Dừng</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Error message & Retry Failed Chunks */}
        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl flex items-start justify-between gap-2 text-xs">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Xảy ra lỗi trong quá trình xử lý:</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
            {activeJob && (
              <button
                type="button"
                onClick={handleRetryFailedChunks}
                disabled={isProcessing}
                className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold text-[11px] hover:bg-rose-100 shrink-0 cursor-pointer"
              >
                Thử lại phần lỗi
              </button>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
          >
            Hủy bỏ
          </button>

          <button
            type="button"
            onClick={handleProcessAndExtract}
            disabled={!selectedFile || isProcessing}
            className="px-5 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>{isProcessing ? 'Đang trích xuất đề thi...' : 'Bắt đầu trích xuất đề thi'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
