import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Calendar,
  Clock,
  CheckCircle2,
  Award,
  Upload,
  MessageSquare,
  AlertCircle,
  Paperclip,
  Send,
  X,
  Check,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileImage,
  RefreshCw,
  RotateCcw,
  Loader2
} from 'lucide-react';
import { Assignment, HomeworkSubmission, Student, FileAttachment } from '../../types';
import {
  fetchAssignments,
  fetchHomeworkSubmissions,
  submitHomework,
  uploadHomeworkFile,
  validateUploadFile,
  getAuthenticatedFileUrl
} from '../../services/dbService';

type UploadStatus = 'idle' | 'selecting' | 'uploading' | 'processing' | 'completed' | 'failed';


interface StudentHomeworkViewProps {
  student: Student;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

function formatBytes(bytes?: number, decimals = 1): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function getFileIcon(type?: string, name?: string) {
  const ext = (name?.split('.').pop() || type || '').toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) {
    return <FileImage className="w-4 h-4 text-emerald-600" />;
  }
  if (['xlsx', 'xls', 'csv'].includes(ext)) {
    return <FileSpreadsheet className="w-4 h-4 text-emerald-700" />;
  }
  if (['pdf'].includes(ext)) {
    return <FileText className="w-4 h-4 text-rose-600" />;
  }
  if (['docx', 'doc'].includes(ext)) {
    return <FileText className="w-4 h-4 text-blue-600" />;
  }
  if (['pptx', 'ppt'].includes(ext)) {
    return <FileText className="w-4 h-4 text-amber-600" />;
  }
  return <Paperclip className="w-4 h-4 text-slate-600" />;
}

export const StudentHomeworkView: React.FC<StudentHomeworkViewProps> = ({ student, showToast }) => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>([]);
  const [loading, setLoading] = useState(true);

  // Submit modal
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [contentInput, setContentInput] = useState('');
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('idle');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadBytesInfo, setUploadBytesInfo] = useState<{ loaded: number; total: number } | null>(null);
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string | null>(null);
  const [currentUploadingFileName, setCurrentUploadingFileName] = useState<string>('');
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [asgs, subs] = await Promise.all([
        fetchAssignments('', true),
        fetchHomeworkSubmissions(undefined, student.id)
      ]);

      // Filter assignments assigned to student's classes OR assigned specifically to student
      const relevantAsgs = asgs.filter(a => {
        const matchesClass = a.classIds && a.classIds.some(cid => student.classIds?.includes(cid));
        const matchesStudent = a.studentIds && a.studentIds.includes(student.id);
        const isBroad = (!a.classIds || a.classIds.length === 0) && (!a.studentIds || a.studentIds.length === 0);
        return matchesClass || matchesStudent || isBroad;
      });

      setAssignments(relevantAsgs);
      setSubmissions(subs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [student]);

  const handleDownloadAttachment = async (e: React.MouseEvent, att: FileAttachment, assignmentId?: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      showToast('Đang tạo liên kết tải tài liệu...');
      const targetUrl = await getAuthenticatedFileUrl(att.storagePath || att.url, student.id, 'student', assignmentId);
      if (targetUrl) {
        const link = document.createElement('a');
        link.href = targetUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = att.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        showToast('Không thể tạo liên kết tải tài liệu.', 'error');
      }
    } catch {
      showToast('Lỗi khi mở tài liệu học tập.', 'error');
    }
  };

  const handleOpenSubmitModal = (asg: Assignment) => {
    setActiveAssignment(asg);
    const existing = submissions.find(s => s.assignmentId === asg.id);
    if (existing) {
      setContentInput(existing.content || '');
      setAttachments(existing.attachments || []);
    } else {
      setContentInput('');
      setAttachments([]);
    }
    setUploadStatus('idle');
    setUploadProgress(0);
    setUploadBytesInfo(null);
    setUploadErrorMsg(null);
    setFailedFiles([]);
    setCurrentUploadingFileName('');
  };

  // Upload student completed file to Firebase Storage
  const uploadBatchFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return;

    for (const f of fileList) {
      try {
        validateUploadFile(f);
      } catch (validationErr: any) {
        setUploadStatus('failed');
        setUploadErrorMsg(validationErr.message);
        showToast(validationErr.message, 'error');
        return;
      }
    }

    setUploadStatus('uploading');
    setUploadErrorMsg(null);
    setUploadProgress(0);
    setUploadBytesInfo(null);
    setFailedFiles([]);

    const newAttachments: FileAttachment[] = [];
    const currentFailed: File[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setCurrentUploadingFileName(file.name);

      try {
        const res = await uploadHomeworkFile(
          student.id,
          file,
          'submissions',
          (percent, loaded, total) => {
            const overall = Math.round(((i + (percent / 100)) / fileList.length) * 100);
            setUploadProgress(Math.min(99, overall));
            if (loaded !== undefined && total !== undefined) {
              setUploadBytesInfo({ loaded, total });
            }
          },
          activeAssignment?.id
        );

        newAttachments.push({
          name: res.name,
          url: res.fileUrl,
          size: res.size,
          type: res.type,
          fileId: res.fileId,
          storagePath: res.storagePath
        });
      } catch (err: any) {
        console.error('[Student Upload File Error]', err);
        currentFailed.push(file);
      }
    }

    if (newAttachments.length > 0) {
      setAttachments(prev => [...prev, ...newAttachments]);
    }

    if (currentFailed.length > 0) {
      setFailedFiles(currentFailed);
      setUploadStatus('failed');
      const msg = `Tải lên thất bại cho ${currentFailed.length} tệp. Vui lòng bấm Thử lại.`;
      setUploadErrorMsg(msg);
      showToast(msg, 'error');
    } else {
      setUploadProgress(100);
      setUploadStatus('completed');
      showToast(`Đã tải lên thành công ${newAttachments.length} tệp bài làm!`);
      setTimeout(() => {
        setUploadStatus('idle');
        setUploadProgress(0);
        setUploadBytesInfo(null);
        setCurrentUploadingFileName('');
      }, 2500);
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleStudentFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    uploadBatchFiles(Array.from(files));
  };

  const handleRetryUpload = () => {
    if (failedFiles.length > 0) {
      uploadBatchFiles(failedFiles);
    }
  };


  const handleRemoveAttachment = (idxToRemove: number) => {
    setAttachments(prev => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || (!contentInput.trim() && attachments.length === 0)) {
      showToast('Vui lòng nhập câu trả lời hoặc đính kèm tệp bài làm.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const newSub = await submitHomework({
        assignmentId: activeAssignment.id,
        assignmentTitle: activeAssignment.title,
        studentId: student.id,
        studentName: student.fullName,
        teacherId: activeAssignment.teacherId,
        content: contentInput.trim(),
        attachments,
        submittedAt: new Date().toISOString()
      });

      setSubmissions(prev => [newSub, ...prev.filter(s => s.assignmentId !== activeAssignment.id)]);
      setActiveAssignment(null);
      setContentInput('');
      setAttachments([]);
      showToast('Đã nộp bài tập về nhà thành công!');
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Lỗi khi nộp bài tập.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-600" />
            <span>Bài Tập Về Nhà Của Tôi</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Học sinh: <strong>{student.fullName}</strong> ({student.studentCode || 'HS2025-001'}) &bull; Xem đề bài, tải học liệu và nộp bài làm trực tuyến
          </p>
        </div>

        <button
          onClick={loadData}
          className="px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Làm mới danh sách</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400">Đang tải danh sách bài tập...</div>
      ) : assignments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">Tuyệt vời! Bạn không có bài tập nào còn tồn đọng.</p>
          <p className="text-xs text-slate-400 mt-1">Giáo viên chưa giao thêm bài tập mới cho lớp bạn.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assignments.map(asg => {
            const submission = submissions.find(s => s.assignmentId === asg.id);
            const isGraded = submission?.status === 'graded';
            const isSubmitted = !!submission;
            const isOverdue = new Date(asg.deadline).getTime() < Date.now();

            return (
              <div
                key={asg.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700">
                      {asg.subjectName}
                    </span>

                    {isGraded ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Đã chấm điểm
                      </span>
                    ) : isSubmitted ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        Đã nộp bài
                      </span>
                    ) : isOverdue ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        Hết hạn nộp
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Chưa nộp
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900">{asg.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                      {asg.description || 'Không có mô tả thêm.'}
                    </p>
                  </div>

                  {/* Teacher's Attached Files to Download */}
                  {asg.attachments && asg.attachments.length > 0 && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                      <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                        <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Tài liệu & Đề bài đính kèm từ Giáo viên ({asg.attachments.length}):</span>
                      </span>

                      <div className="space-y-1.5">
                        {asg.attachments.map((att, idx) => (
                          <button
                            type="button"
                            key={idx}
                            onClick={(e) => handleDownloadAttachment(e, att, asg.id)}
                            className="w-full flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 transition-all text-xs text-slate-800 hover:text-indigo-700 group cursor-pointer text-left"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {getFileIcon(att.type, att.name)}
                              <span className="truncate font-semibold text-[11px]">{att.name}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                ({formatBytes(att.size)})
                              </span>
                            </div>

                            <span className="text-[11px] font-bold text-indigo-600 flex items-center gap-1 shrink-0">
                              <span>Mở / Tải về</span>
                              <Download className="w-3.5 h-3.5" />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Submission requirements note */}
                  {asg.submissionRequirements && (
                    <div className="text-[11px] text-slate-500 bg-amber-50/70 border border-amber-200/60 p-2 rounded-lg">
                      <strong>Yêu cầu nộp:</strong> {asg.submissionRequirements}
                    </div>
                  )}

                  {/* Deadline & Points metadata */}
                  <div className="text-xs space-y-1 text-slate-500 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        Hạn chót:
                      </span>
                      <strong className={isOverdue && !isSubmitted ? 'text-rose-600' : 'text-slate-800'}>
                        {new Date(asg.deadline).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric'
                        })}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Award className="w-3.5 h-3.5 text-slate-400" />
                        Thang điểm:
                      </span>
                      <strong className="text-indigo-600">{asg.totalPoints || 10} điểm</strong>
                    </div>
                  </div>

                  {/* Feedback / Grade highlight box */}
                  {isGraded && (
                    <div className="p-3 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                          <Award className="w-4 h-4 text-emerald-600" />
                          Kết quả chấm điểm:
                        </span>
                        <span className="text-base font-black text-emerald-600">
                          {submission.grade} / {asg.totalPoints || 10} đ
                        </span>
                      </div>
                      {submission.feedback && (
                        <p className="text-xs text-emerald-900 mt-1 italic">
                          Lời phê: &quot;{submission.feedback}&quot;
                        </p>
                      )}
                    </div>
                  )}

                  {/* Student's submitted attachments preview if already submitted */}
                  {isSubmitted && submission.attachments && submission.attachments.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-slate-100">
                      <span className="text-[11px] font-semibold text-slate-500">Tệp bạn đã nộp:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {submission.attachments.map((att, idx) => (
                          <button
                            type="button"
                            key={idx}
                            onClick={(e) => handleDownloadAttachment(e, att, asg.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] cursor-pointer"
                          >
                            {getFileIcon(att.type, att.name)}
                            <span className="truncate max-w-[150px]">{att.name}</span>
                            <Download className="w-3 h-3 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  {isSubmitted ? (
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        Đã nộp: {new Date(submission.submittedAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-amber-600 font-medium">Chưa hoàn thành</span>
                  )}

                  <button
                    onClick={() => handleOpenSubmitModal(asg)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 ${
                      isSubmitted
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isSubmitted ? 'Xem lại / Nộp lại bài' : 'Làm bài & Nộp bài'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Submit Work Modal */}
      {activeAssignment && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 text-xs overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Upload className="w-4 h-4 text-indigo-400" />
                <span>Nộp Bài Tập: {activeAssignment.title}</span>
              </h3>
              <button
                onClick={() => setActiveAssignment(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="font-bold text-slate-700">Yêu cầu từ giáo viên:</span>
                <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
                  {activeAssignment.description || 'Hoàn thành bài tập và nộp lại theo thời hạn.'}
                </p>
              </div>

              {/* Written response */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bài làm dạng văn bản / Ghi chú cho giáo viên:
                </label>
                <textarea
                  rows={4}
                  value={contentInput}
                  onChange={e => setContentInput(e.target.value)}
                  placeholder="Gõ trực tiếp lời giải, mã nguồn hoặc lời nhắn gửi giáo viên..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Real File Upload from Computer to Firebase Storage */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block font-bold text-slate-800">
                      Đính kèm tệp bài làm từ máy tính
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Tải lên tệp PDF, DOCX, XLSX, Ảnh chụp bài giải (Tối đa 25MB)
                    </p>
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleStudentFileSelect}
                    multiple
                    accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.jpg,.jpeg,.png"
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadStatus === 'uploading' || uploadStatus === 'processing'}
                    className="px-3 py-1.5 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {uploadStatus === 'uploading' || uploadStatus === 'processing' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang tải ({uploadProgress}%)...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Chọn tệp</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Upload Progress */}
                {(uploadStatus === 'uploading' || uploadStatus === 'processing') && (
                  <div className="p-3 bg-indigo-50/80 rounded-xl border border-indigo-100 space-y-2">
                    <div className="flex items-center justify-between text-xs text-indigo-700 font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                        <span>Đang tải tệp bài làm lên Supabase Storage...</span>
                        {currentUploadingFileName && (
                          <span className="text-slate-600 font-normal truncate max-w-[180px]">({currentUploadingFileName})</span>
                        )}
                      </span>
                      <span className="font-mono text-indigo-800">
                        {uploadBytesInfo
                          ? `${formatBytes(uploadBytesInfo.loaded)} / ${formatBytes(uploadBytesInfo.total)} (${uploadProgress}%)`
                          : `${uploadProgress}%`}
                      </span>
                    </div>

                    <div className="w-full h-2 bg-indigo-200/60 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 transition-all duration-150 ease-out"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* State: Upload Completed */}
                {uploadStatus === 'completed' && (
                  <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-xs text-emerald-800">
                    <span className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Tải lên thành công! Tệp bài làm đã sẵn sàng nộp.</span>
                    </span>
                    <span className="text-[11px] text-emerald-600">100% hoàn tất</span>
                  </div>
                )}

                {/* State: Upload Failed with Meaningful Error and Retry */}
                {uploadStatus === 'failed' && (
                  <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-rose-700 font-bold">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Tải tệp thất bại</span>
                    </div>
                    {uploadErrorMsg && (
                      <p className="text-[11px] text-rose-600 leading-relaxed pl-6">
                        {uploadErrorMsg}
                      </p>
                    )}
                    <div className="pt-1 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={handleRetryUpload}
                        className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs flex items-center gap-1.5 shadow-2xs transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Thử lại tải tệp</span>
                      </button>
                    </div>
                  </div>
                )}


                {/* Uploaded Files list */}
                {attachments.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    {attachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 text-xs shadow-2xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {getFileIcon(att.type, att.name)}
                          <span className="font-semibold text-slate-800 truncate">{att.name}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">({formatBytes(att.size)})</span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-slate-500 hover:text-indigo-600 rounded-md hover:bg-slate-100"
                            title="Xem trước tệp"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <button
                            type="button"
                            onClick={() => handleRemoveAttachment(idx)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-rose-50"
                            title="Xóa tệp"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-3 text-center border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-[11px]">
                    Chưa đính kèm tệp nào. Bạn có thể chụp ảnh vở bài tập hoặc nộp file Word/PDF.
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveAssignment(null)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || uploadStatus === 'uploading' || uploadStatus === 'processing' || (!contentInput.trim() && attachments.length === 0)}
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Đang nộp...' : 'Xác nhận nộp bài'}</span>
                </button>

              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
