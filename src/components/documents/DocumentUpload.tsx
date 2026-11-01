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
  ArrowRight,
  ExternalLink,
  X
} from 'lucide-react';
import { UploadedDocument, Subject } from '../../types';
import { uploadDocumentFile } from '../../services/dbService';

interface DocumentUploadProps {
  documents: UploadedDocument[];
  subjects: Subject[];
  onUploadDocument: (docData: Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => Promise<UploadedDocument>;
  onDeleteDocument: (id: string) => Promise<void>;
  onStartExtraction: (doc: UploadedDocument) => void;
  isExtracting: boolean;
}

const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg', 'png'];
const MAX_FILE_SIZE_MB = 25;

export const DocumentUpload: React.FC<DocumentUploadProps> = ({
  documents,
  subjects,
  onUploadDocument,
  onDeleteDocument,
  onStartExtraction,
  isExtracting
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || '');
  const [previewDoc, setPreviewDoc] = useState<UploadedDocument | null>(null);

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
      // 1. Upload to Supabase Storage (Free Tier)
      const { fileUrl, storagePath } = await uploadDocumentFile(
        'teacher_user',
        file,
        (percent) => setUploadProgress(Math.min(95, percent))
      );

      setUploadProgress(100);

      // 2. Create document metadata in Firestore
      const newDoc = await onUploadDocument({
        fileName: file.name,
        fileType: extension as any,
        fileSize: file.size,
        fileUrl,
        storagePath,
        subjectId: selectedSubjectId || undefined,
        status: 'uploaded',
        extractedQuestionsCount: 0
      });

      // Auto trigger extraction recommendation
      onStartExtraction(newDoc);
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
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <UploadCloud className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Tải Lên Tài Liệu & Đề Thi (Document AI)</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Phase 2
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Hỗ trợ đề thi PDF, tài liệu Word (DOCX), bảng tính Excel (XLSX) và ảnh scan đề thi (JPG, PNG). AI Gemini tự động trích xuất câu hỏi và công thức toán học.
          </p>
        </div>

        {/* Subject association dropdown */}
        <div className="flex items-center space-x-2">
          <label className="text-xs text-slate-500 font-semibold shrink-0">Môn học mục tiêu:</label>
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
          accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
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
            Hỗ trợ định dạng: <strong>PDF, DOCX, XLSX, JPG, PNG</strong> (Dung lượng tối đa 25MB)
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="mt-2 py-2.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-md shadow-indigo-500/20 transition-colors inline-flex items-center space-x-2 disabled:opacity-60"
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
              Firebase Storage
            </span>
          </div>
          <span className="text-xs text-slate-500">
            Bảo mật chỉ dành riêng cho Giáo viên
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {documents.length > 0 ? (
            documents.map((doc) => {
              const docSubject = subjects.find(s => s.id === doc.subjectId);

              return (
                <div
                  key={doc.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
                >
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
                              : doc.status === 'processing'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {doc.status === 'extracted'
                            ? `Đã bóc tách (${doc.extractedQuestionsCount} câu)`
                            : doc.status === 'processing'
                            ? 'Đang xử lý AI...'
                            : 'Sẵn sàng trích xuất'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2 shrink-0">
                    <button
                      onClick={() => onStartExtraction(doc)}
                      disabled={isExtracting}
                      className="py-2 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors flex items-center space-x-1.5 shadow-xs disabled:opacity-60"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isExtracting ? 'AI đang bóc tách...' : 'AI Bóc Tách Đề'}</span>
                    </button>

                    <button
                      onClick={() => setPreviewDoc(doc)}
                      title="Xem trước tài liệu"
                      className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => {
                        if (confirm(`Xác nhận xóa tài liệu "${doc.fileName}"?`)) {
                          onDeleteDocument(doc.id);
                        }
                      }}
                      title="Xóa tài liệu"
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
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
                className="p-1 rounded-full text-slate-400 hover:text-white"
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
                  onStartExtraction(doc);
                }}
                className="py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center space-x-1.5"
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
