import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Eye,
  Trash2,
  Sparkles,
  RefreshCw,
  Clock,
  ExternalLink,
  X,
  Zap,
  ShieldCheck,
  StopCircle,
  ListChecks
} from 'lucide-react';
import { UploadedDocument, Subject, ExtractionJob, ExtractionJobMode } from '../../types';
import { uploadDocumentFile } from '../../services/dbService';

interface DocumentUploadProps {
  documents: UploadedDocument[];
  subjects: Subject[];
  extractionJobs?: Record<string, ExtractionJob>;
  onUploadDocument: (docData: Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => Promise<UploadedDocument>;
  onDeleteDocument: (id: string) => Promise<void>;
  onStartExtraction: (doc: UploadedDocument, mode?: ExtractionJobMode) => void;
  onRetryExtraction?: (doc: UploadedDocument, mode?: ExtractionJobMode) => void;
  onCancelExtraction?: (doc: UploadedDocument) => void;
  onOpenExtractionReview?: (doc: UploadedDocument) => void;
  isExtracting: boolean;
}

const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg', 'png'];
const MAX_FILE_SIZE_MB = 25;

export const DocumentUpload: React.FC<DocumentUploadProps> = ({
  documents,
  subjects,
  extractionJobs = {},
  onUploadDocument,
  onDeleteDocument,
  onStartExtraction,
  onRetryExtraction,
  onCancelExtraction,
  onOpenExtractionReview,
  isExtracting
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || '');
  const [extractionMode, setExtractionMode] = useState<ExtractionJobMode>('quality');
  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<UploadedDocument | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  React.useEffect(() => {
    if (!selectedSubjectId && subjects.length > 0) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const validateAndProcessFile = async (file: File) => {
    setErrorMsg('');
    const extension = file.name.split('.').pop()?.toLowerCase() || '';

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setErrorMsg(`Định dạng tệp không được hỗ trợ (.${extension}). Hệ thống chỉ nhận tệp: PDF, DOCX, XLSX, JPG, JPEG, PNG.`);
      return;
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setErrorMsg(`Dung lượng tệp vượt quá giới hạn cho phép (${MAX_FILE_SIZE_MB}MB). Vui lòng chọn tệp nhỏ hơn.`);
      return;
    }

    setUploading(true);
    setUploadProgress(10);

    try {
      // 1. Upload to Storage
      const { fileUrl, storagePath, fileId } = await uploadDocumentFile(
        'teacher_user',
        file,
        (percent) => setUploadProgress(Math.min(95, percent))
      );

      setUploadProgress(100);

      // 2. Create document metadata in Firestore
      const docPayload: Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'> = {
        fileName: file.name,
        fileType: extension as any,
        fileSize: file.size,
        fileUrl,
        storagePath,
        ...(fileId ? { fileId } : {}),
        ...(selectedSubjectId ? { subjectId: selectedSubjectId } : {}),
        status: 'uploaded',
        extractionMode,
        extractedQuestionsCount: 0
      };
      const newDoc = await onUploadDocument(docPayload);

      // Auto trigger extraction with selected mode
      onStartExtraction(newDoc, extractionMode);
    } catch (err: any) {
      console.error('Upload failed:', err);
      setErrorMsg(err.message || 'Tải tệp lên thất bại. Vui lòng thử lại.');
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndProcessFile(e.target.files[0]);
    }
  };

  const handleExecuteDelete = async () => {
    if (!confirmDeleteDoc) return;
    setIsDeleting(true);
    try {
      await onDeleteDocument(confirmDeleteDoc.id);
      setConfirmDeleteDoc(null);
    } catch (_err) {
      // Error toast already handled in parent
    } finally {
      setIsDeleting(false);
    }
  };

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'pdf':
        return <FileText className="w-5 h-5 text-rose-600" />;
      case 'docx':
        return <FileText className="w-5 h-5 text-blue-600" />;
      case 'xlsx':
        return <FileSpreadsheet className="w-5 h-5 text-emerald-600" />;
      default:
        return <ImageIcon className="w-5 h-5 text-purple-600" />;
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <UploadCloud className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Tải Lên Tài Liệu & Đề Thi (Document AI)</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Gemini 3.8 Flash
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Hỗ trợ đề thi PDF, DOCX, XLSX và ảnh scan đề thi (JPG, PNG). Xử lý phân đoạn thông minh không giới hạn thời gian, tự động đồng bộ Bảng đáp án cuối đề.
          </p>
        </div>

        {/* Extraction Mode & Subject association */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setExtractionMode('quality')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                extractionMode === 'quality'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Phân tích chuyên sâu công thức Toán/Lý/Hóa và bảng đáp án (Thinking High)"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Chất lượng cao</span>
            </button>
            <button
              type="button"
              onClick={() => setExtractionMode('fast')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                extractionMode === 'fast'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Tối ưu tốc độ phản hồi nhanh cho đề văn bản tiêu chuẩn (Thinking Low)"
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Tốc độ nhanh</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <label className="text-xs text-slate-500 font-semibold shrink-0">Môn học:</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>{sub.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all bg-white ${
          dragActive
            ? 'border-indigo-600 bg-indigo-50/50 scale-[1.01]'
            : 'border-slate-300 hover:border-indigo-400'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.xlsx,.tex,.jpg,.jpeg,.png"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="max-w-md mx-auto space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto shadow-xs">
            <UploadCloud className="w-7 h-7" />
          </div>

          <h3 className="text-base font-bold text-slate-900">
            Kéo thả tệp đề thi vào đây, hoặc nhấn để duyệt tệp
          </h3>
          <p className="text-xs text-slate-500">
            Hỗ trợ định dạng: <strong>PDF, DOCX, XLSX, TEX, JPG, PNG</strong> (Dung lượng tối đa 25MB)
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="mt-2 py-2.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-md shadow-indigo-500/20 transition-colors inline-flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
          >
            <span>{uploading ? 'Đang tải lên...' : 'Chọn tệp từ máy tính'}</span>
          </button>

          {/* Upload progress */}
          {uploading && (
            <div className="mt-4 max-w-xs mx-auto">
              <div className="flex justify-between text-xs text-slate-600 mb-1">
                <span>Tiến trình tải lên:</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      </div>

      {/* Uploaded Documents List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Tài Liệu Đã Tải Lên ({documents.length})
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
              Chunked AI Pipeline
            </span>
          </div>
          <span className="text-xs text-slate-500">
            Hỗ trợ tiếp tục và thử lại từng phần nếu tài liệu lớn
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {documents.length > 0 ? (
            documents.map((doc) => {
              const docSubject = subjects.find(s => s.id === doc.subjectId);
              const job = extractionJobs[doc.id];
              const isDocProcessing =
                doc.status === 'processing' ||
                job?.status === 'queued' ||
                job?.status === 'processing';
              const processedChunks = job?.processedChunks ?? doc.extractionProcessedChunks ?? 0;
              const totalChunks = job?.totalChunks ?? doc.extractionTotalChunks ?? 1;
              const progressPercent = job?.progressPercent ?? doc.extractionProgress ?? (isDocProcessing ? 15 : 0);
              const extractedCount = job?.extractedQuestionsCount ?? doc.extractedQuestionsCount ?? 0;
              const failedChunks = job?.failedChunks ?? 0;

              return (
                <div
                  key={doc.id}
                  className="p-4 sm:p-5 flex flex-col gap-3 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start space-x-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                        {getFileIcon(doc.fileType)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-xs font-bold text-slate-900 truncate max-w-[280px] sm:max-w-md">
                            {doc.fileName}
                          </h3>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold uppercase">
                            {doc.fileType}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-1">
                          <span>{formatFileSize(doc.fileSize)}</span>
                          <span>&bull;</span>
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3" />
                            <span>{new Date(doc.createdAt).toLocaleDateString('vi-VN')}</span>
                          </span>
                          {docSubject && (
                            <>
                              <span>&bull;</span>
                              <span className="font-semibold text-slate-700">{docSubject.name}</span>
                            </>
                          )}
                          <span>&bull;</span>
                          <span
                            className={`font-semibold px-2 py-0.5 rounded-full ${
                              doc.status === 'extracted'
                                ? 'bg-emerald-50 text-emerald-700'
                                : doc.status === 'partial'
                                ? 'bg-amber-50 text-amber-700'
                                : doc.status === 'error'
                                ? 'bg-rose-50 text-rose-700'
                                : isDocProcessing
                                ? 'bg-indigo-50 text-indigo-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {doc.status === 'extracted'
                              ? `Đã bóc tách (${extractedCount} câu)`
                              : doc.status === 'partial'
                              ? `Bóc tách một phần (${extractedCount} câu)`
                              : doc.status === 'error'
                              ? 'Lỗi trích xuất'
                              : isDocProcessing
                              ? `Đang xử lý phần ${processedChunks}/${totalChunks} (${progressPercent}%)`
                              : 'Sẵn sàng trích xuất'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isDocProcessing ? (
                        <>
                          <span className="inline-flex items-center space-x-1.5 py-2 px-3 rounded-xl bg-indigo-50 text-indigo-700 font-semibold text-xs">
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Đang bóc tách ({extractedCount} câu)...</span>
                          </span>
                          {onCancelExtraction && (
                            <button
                              type="button"
                              onClick={() => onCancelExtraction(doc)}
                              className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs transition-colors flex items-center space-x-1 cursor-pointer"
                              title="Dừng quá trình trích xuất"
                            >
                              <StopCircle className="w-3.5 h-3.5" />
                              <span>Hủy</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          {(doc.status === 'extracted' || doc.status === 'partial' || extractedCount > 0) &&
                            onOpenExtractionReview && (
                              <button
                                type="button"
                                onClick={() => onOpenExtractionReview(doc)}
                                className="py-2 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors flex items-center space-x-1.5 shadow-xs cursor-pointer"
                              >
                                <ListChecks className="w-3.5 h-3.5" />
                                <span>Duyệt {extractedCount} câu hỏi</span>
                              </button>
                            )}

                          {(doc.status === 'error' || doc.status === 'partial' || failedChunks > 0) &&
                            onRetryExtraction && (
                              <button
                                type="button"
                                onClick={() => onRetryExtraction(doc, extractionMode)}
                                disabled={isExtracting}
                                className="py-2 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors flex items-center space-x-1.5 shadow-xs disabled:opacity-60 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Thử lại phần lỗi</span>
                              </button>
                            )}

                          <button
                            type="button"
                            onClick={() => onStartExtraction(doc, extractionMode)}
                            disabled={isExtracting}
                            className="py-2 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors flex items-center space-x-1.5 shadow-xs disabled:opacity-60 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>{doc.status === 'extracted' ? 'Bóc tách lại' : 'AI Bóc Tách Đề'}</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        title="Xem trước tài liệu"
                        className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDoc(doc)}
                        title="Xóa tài liệu"
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Live Chunk Progress Bar or Error Details */}
                  {(isDocProcessing || doc.status === 'error' || doc.status === 'partial') && (
                    <div className="pl-0 sm:pl-13 space-y-1.5">
                      {isDocProcessing && (
                        <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-900 mb-1.5">
                            <span>
                              Tiến trình AI ({job?.mode === 'fast' ? 'Tốc độ nhanh' : 'Chất lượng cao'}): Đã xử lý {processedChunks}/{totalChunks} phần &bull; Thu được {extractedCount} câu hỏi
                            </span>
                            <span>{progressPercent}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-indigo-100 overflow-hidden">
                            <div
                              className="h-full bg-indigo-600 transition-all duration-500"
                              style={{ width: `${Math.max(8, progressPercent)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {(doc.status === 'error' || doc.status === 'partial') && (doc.errorMessage || job?.errorMessage) && (
                        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                            <span>{doc.errorMessage || job?.errorMessage}</span>
                          </div>
                          {onRetryExtraction && (
                            <button
                              type="button"
                              onClick={() => onRetryExtraction(doc, extractionMode)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold text-[11px] hover:bg-rose-100 shrink-0 cursor-pointer"
                            >
                              Thử lại ngay
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="py-12 text-center text-slate-400">
              <UploadCloud className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-semibold text-slate-600">Chưa có tài liệu nào được tải lên</p>
              <p className="text-xs text-slate-400 mt-1">
                Kéo thả đề thi PDF, DOCX hoặc ảnh đề thi ở khung phía trên để bắt đầu trích xuất
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Xác nhận xóa tài liệu</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              Bạn có chắc chắn muốn xóa tài liệu <strong>"{confirmDeleteDoc.fileName}"</strong>? Tệp đính kèm trên kho lưu trữ cũng sẽ bị xóa vĩnh viễn.
            </p>
            <div className="flex items-center justify-end space-x-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteDoc(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleExecuteDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
              >
                {isDeleting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{isDeleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5 text-indigo-400" />
                <span className="font-bold text-sm truncate max-w-md">{previewDoc.fileName}</span>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 p-6 overflow-y-auto bg-slate-100 flex items-center justify-center min-h-[400px]">
              {previewDoc.fileType === 'pdf' ? (
                <iframe
                  src={previewDoc.fileUrl}
                  className="w-full h-[600px] rounded-xl border border-slate-300 bg-white"
                  title="PDF Preview"
                />
              ) : ['jpg', 'jpeg', 'png'].includes(previewDoc.fileType) ? (
                <img
                  src={previewDoc.fileUrl}
                  alt="Preview"
                  className="max-h-[550px] max-w-full rounded-xl object-contain shadow-md"
                />
              ) : (
                <div className="text-center p-8 bg-white rounded-2xl border border-slate-200 max-w-md shadow-xs">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                    {getFileIcon(previewDoc.fileType)}
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">{previewDoc.fileName}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Tệp {previewDoc.fileType.toUpperCase()} ({formatFileSize(previewDoc.fileSize)}). Đã lưu trữ an toàn trên máy chủ đám mây.
                  </p>
                  <a
                    href={previewDoc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                  >
                    <span>Mở tệp gốc</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            <div className="p-4 bg-white border-t border-slate-200 flex justify-between items-center">
              <span className="text-xs text-slate-500">
                Nhấn "AI Bóc Tách Đề" để đưa nội dung tệp vào quy trình trích xuất
              </span>
              <button
                onClick={() => {
                  const doc = previewDoc;
                  setPreviewDoc(null);
                  onStartExtraction(doc, extractionMode);
                }}
                className="py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center space-x-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Trích xuất câu hỏi ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
