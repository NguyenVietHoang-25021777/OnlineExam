import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText,
  Plus,
  Calendar,
  Clock,
  CheckCircle2,
  Users,
  Search,
  Filter,
  Upload,
  Edit2,
  Trash2,
  Paperclip,
  Award,
  MessageSquare,
  AlertCircle,
  X,
  ExternalLink,
  Download,
  FileSpreadsheet,
  FileImage,
  FileCode,
  FileArchive,
  Eye,
  Check,
  UserCheck,
  AlertTriangle,
  RotateCcw,
  Loader2,
  ClipboardCheck,
  BarChart3,
  Tag
} from 'lucide-react';
import {
  Assignment,
  Examination,
  HomeworkSubmission,
  ClassRoom,
  Subject,
  Topic,
  Skill,
  Question,
  Student,
  FileAttachment,
  PracticeCategory,
  StorageUsageInfo,
  StorageConfigStatus
} from '../../types';
import {
  applyClassificationPatchToRecord,
  ClassificationClearableField,
  ClassificationPatch,
  PRACTICE_CATEGORY_META,
  getChaptersForSubject,
  getLessonsForChapter,
  normalizeClassificationForSave,
  resolveChapterName,
  resolveLessonName,
  resolvePracticeCategory
} from '../../utils/practiceClassification';
import { ExamEditorModal } from '../exams/ExamEditorModal';
import { ExamLeaderboardModal } from '../exams/ExamLeaderboardModal';
import {
  ClassificationEditableItem,
  ClassificationEditorModal
} from '../common/ClassificationEditorModal';
import { PracticeCategoryFilterBar } from '../common/PracticeCategoryFilterBar';
import { ChapterFilterBar } from '../common/ChapterFilterBar';
import {
  fetchAssignments,
  createAssignment,
  updateAssignment,
  updateAssignmentClassification,
  updateExaminationClassification,
  deleteAssignment,
  archiveAssignment,
  fetchHomeworkSubmissions,
  gradeHomework,
  uploadHomeworkFile,
  validateUploadFile,
  getStorageUsage,
  getStorageProviderStatus,
  getAuthenticatedFileUrl
} from '../../services/dbService';

type UploadStatus = 'idle' | 'selecting' | 'uploading' | 'processing' | 'completed' | 'failed';

interface HomeworkManagementProps {
  teacherId: string;
  classes: ClassRoom[];
  subjects: Subject[];
  students: Student[];
  examinations?: Examination[];
  bankQuestions?: Question[];
  topics?: Topic[];
  skills?: Skill[];
  initialClassFilter?: string;
  onCreateExam?: (data: Omit<Examination, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateExam?: (id: string, data: Partial<Examination>) => Promise<void>;
  onUpdateExamClassification?: (
    id: string,
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => Promise<void>;
  onUpdateAssignmentClassification?: (
    id: string,
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => Promise<void>;
  onDeleteExam?: (id: string) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onDataChanged?: () => void | Promise<void>;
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

export const HomeworkManagement: React.FC<HomeworkManagementProps> = ({
  teacherId,
  classes,
  subjects,
  students,
  examinations = [],
  bankQuestions = [],
  topics = [],
  skills = [],
  initialClassFilter = 'all',
  onCreateExam,
  onUpdateExam,
  onUpdateExamClassification,
  onUpdateAssignmentClassification,
  onDeleteExam,
  showToast,
  onDataChanged
}) => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState<string>(initialClassFilter);
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | PracticeCategory>('all');
  const [filterChapter, setFilterChapter] = useState<string>('all');
  const [filterType, setFilterType] = useState<'all' | 'file' | 'online_quiz'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'draft' | 'overdue'>('all');

  // Online Quiz Homework Modal & Results States
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Examination | null>(null);
  const [isSavingQuiz, setIsSavingQuiz] = useState(false);
  const [resultsQuiz, setResultsQuiz] = useState<Examination | null>(null);
  const [quizToDelete, setQuizToDelete] = useState<Examination | null>(null);
  const [isDeletingQuiz, setIsDeletingQuiz] = useState(false);
  const [classifyingItem, setClassifyingItem] = useState<{
    kind: 'file_homework' | 'quiz_homework';
    editable: ClassificationEditableItem;
  } | null>(null);

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [isSubmissionsModalOpen, setIsSubmissionsModalOpen] = useState(false);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  // Assignment Deletion Modal state (Issue 3)
  const [assignmentToDelete, setAssignmentToDelete] = useState<Assignment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteMode, setDeleteMode] = useState<'archive' | 'permanent'>('archive');

  // Grading form state
  const [gradingSubmission, setGradingSubmission] = useState<HomeworkSubmission | null>(null);
  const [gradeInput, setGradeInput] = useState<number>(10);
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [isGrading, setIsGrading] = useState(false);

  // New assignment form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [practiceCategory, setPracticeCategory] = useState<PracticeCategory>('classroom_topic');
  const [gradeLevel, setGradeLevel] = useState<string>('');
  const [curriculumChapterId, setCurriculumChapterId] = useState<string>('');
  const [curriculumLessonId, setCurriculumLessonId] = useState<string>('');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(classes.map(c => c.id));
  const [assignTargetType, setAssignTargetType] = useState<'all' | 'custom'>('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [deadline, setDeadline] = useState('');
  const [totalPoints, setTotalPoints] = useState(10);
  const [requirements, setRequirements] = useState('');
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('idle');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadBytesInfo, setUploadBytesInfo] = useState<{ loaded: number; total: number } | null>(null);
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string | null>(null);
  const [currentUploadingFileName, setCurrentUploadingFileName] = useState<string>('');
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Supabase Storage Free Tier Usage & Status
  const [storageUsage, setStorageUsage] = useState<StorageUsageInfo | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageConfigStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load storage usage metrics
  const loadStorageData = async () => {
    try {
      const [usage, status] = await Promise.all([
        getStorageUsage(),
        getStorageProviderStatus()
      ]);
      setStorageUsage(usage);
      setStorageStatus(status);
    } catch (e) {
      console.warn('Could not load storage metrics:', e);
    }
  };

  // Load assignments
  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchAssignments(teacherId);
      setAssignments(res);
      await loadStorageData();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [teacherId]);

  useEffect(() => {
    if (initialClassFilter && initialClassFilter !== 'all') {
      setFilterClass(initialClassFilter);
    }
  }, [initialClassFilter]);

  const categoryCounts = useMemo(() => {
    let classroomTopic = 0;
    let thptqg = 0;
    const quizHomeworks = examinations.filter(e => e.isHomeworkQuiz || e.type === 'homework');
    for (const asg of assignments) {
      if (resolvePracticeCategory(asg) === 'thptqg') {
        thptqg += 1;
      } else {
        classroomTopic += 1;
      }
    }
    for (const quiz of quizHomeworks) {
      if (resolvePracticeCategory(quiz) === 'thptqg') {
        thptqg += 1;
      } else {
        classroomTopic += 1;
      }
    }
    return {
      all: assignments.length + quizHomeworks.length,
      classroom_topic: classroomTopic,
      thptqg
    };
  }, [assignments, examinations]);

  // Authenticated file download handler
  const handleDownloadAttachment = async (e: React.MouseEvent, att: FileAttachment) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      showToast('Đang tạo liên kết tải tệp bảo mật...');
      const targetUrl = await getAuthenticatedFileUrl(att.storagePath || att.url, teacherId, 'teacher');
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
        showToast('Không thể tạo đường dẫn tải tệp.', 'error');
      }
    } catch {
      showToast('Lỗi khi chuẩn bị tệp tải về.', 'error');
    }
  };

  // Candidate students from selected classes
  const candidateStudents = useMemo(() => {
    return students.filter(s =>
      selectedClassIds.some(cid => s.classIds?.includes(cid))
    );
  }, [students, selectedClassIds]);

  // Curriculum chapters & lessons for filters and modal form
  const filterChapters = useMemo(() => {
    if (filterSubject === 'all') {
      return [...topics].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    }
    return getChaptersForSubject(topics, filterSubject);
  }, [topics, filterSubject]);

  const chapterItemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    const countItem = (item: {
      subjectId?: string;
      classId?: string;
      classIds?: string[];
      curriculumChapterId?: string;
      practiceCategory?: PracticeCategory;
      isHomeworkQuiz?: boolean;
      type?: string;
    }) => {
      const itemClassIds = item.classIds || (item.classId ? [item.classId] : []);
      if (filterClass !== 'all' && !itemClassIds.includes(filterClass)) return;
      if (filterSubject !== 'all' && item.subjectId !== filterSubject) return;
      const cat = resolvePracticeCategory(item);
      if (filterCategory !== 'all' && cat !== filterCategory) return;
      total += 1;
      if (item.curriculumChapterId) {
        counts[item.curriculumChapterId] = (counts[item.curriculumChapterId] || 0) + 1;
      }
    };
    if (filterType !== 'online_quiz') {
      assignments.forEach(countItem);
    }
    if (filterType !== 'file') {
      examinations
        .filter(e => e.isHomeworkQuiz || e.type === 'homework')
        .forEach(countItem);
    }
    return { counts, total };
  }, [assignments, examinations, filterClass, filterSubject, filterCategory, filterType]);

  const formChapters = useMemo(
    () => getChaptersForSubject(topics, subjectId),
    [topics, subjectId]
  );

  const formLessons = useMemo(
    () => getLessonsForChapter(skills, subjectId, curriculumChapterId),
    [skills, subjectId, curriculumChapterId]
  );

  // Filtered file-based assignments
  const filteredAssignments = useMemo(() => {
    const now = Date.now();
    return assignments.filter(a => {
      const itemClassIds = a.classIds || (a.classId ? [a.classId] : []);
      if (filterClass !== 'all' && !itemClassIds.includes(filterClass)) return false;
      if (filterSubject !== 'all' && a.subjectId !== filterSubject) return false;
      const cat = resolvePracticeCategory(a);
      if (filterCategory !== 'all' && cat !== filterCategory) return false;
      if (filterChapter !== 'all' && a.curriculumChapterId !== filterChapter) return false;
      if (filterStatus !== 'all') {
        const isDraft = a.status === 'draft';
        const deadlineMs = a.deadline ? new Date(a.deadline).getTime() : NaN;
        const isOverdue = !isDraft && Number.isFinite(deadlineMs) && deadlineMs < now;
        if (filterStatus === 'draft' && !isDraft) return false;
        if (filterStatus === 'overdue' && !isOverdue) return false;
        if (filterStatus === 'active' && (isDraft || isOverdue || a.status === 'closed')) return false;
      }
      if (searchTerm) {
        const chapterLabel = resolveChapterName(a, topics) || '';
        const text = ((a.title || '') + ' ' + (a.description || '') + ' ' + chapterLabel).toLowerCase();
        if (!text.includes(searchTerm.toLowerCase())) return false;
      }
      return true;
    });
  }, [assignments, filterClass, filterSubject, filterCategory, filterChapter, filterStatus, searchTerm, topics]);

  // Filtered online quiz homeworks (reusing Examination records with isHomeworkQuiz / type === 'homework')
  const filteredQuizHomeworks = useMemo(() => {
    const now = Date.now();
    return examinations
      .filter(e => e.isHomeworkQuiz || e.type === 'homework')
      .filter(e => {
        if (filterClass !== 'all' && !(e.classIds || []).includes(filterClass)) return false;
        if (filterSubject !== 'all' && e.subjectId !== filterSubject) return false;
        const cat = resolvePracticeCategory(e);
        if (filterCategory !== 'all' && cat !== filterCategory) return false;
        if (filterChapter !== 'all' && e.curriculumChapterId !== filterChapter) return false;
        if (filterStatus !== 'all') {
          const isDraft = e.status === 'draft';
          const deadlineMs = e.deadline ? new Date(e.deadline).getTime() : Infinity;
          const isOverdue = !isDraft && deadlineMs < now;
          if (filterStatus === 'draft' && !isDraft) return false;
          if (filterStatus === 'overdue' && !isOverdue) return false;
          if (filterStatus === 'active' && (isDraft || isOverdue || e.status === 'completed')) return false;
        }
        if (searchTerm) {
          const chapterLabel = resolveChapterName(e, topics) || '';
          const text = (e.title + ' ' + (e.description || '') + ' ' + chapterLabel).toLowerCase();
          if (!text.includes(searchTerm.toLowerCase())) return false;
        }
        return true;
      });
  }, [examinations, filterClass, filterSubject, filterCategory, filterChapter, filterStatus, searchTerm, topics]);

  const handleSaveQuizHomework = async (examData: any) => {
    if (!onCreateExam && !onUpdateExam) {
      showToast('Chức năng lưu bài tập trắc nghiệm chưa được cấu hình.', 'error');
      return;
    }
    setIsSavingQuiz(true);
    try {
      const payload = {
        ...examData,
        isHomeworkQuiz: true,
        type: 'homework' as const
      };
      if (editingQuiz && onUpdateExam) {
        await onUpdateExam(editingQuiz.id, payload);
        showToast(`Đã cập nhật bài tập trắc nghiệm "${payload.title}"!`);
      } else if (onCreateExam) {
        await onCreateExam(payload);
        showToast(
          payload.status === 'published'
            ? `Đã giao bài tập trắc nghiệm "${payload.title}" tới học sinh!`
            : `Đã lưu bản nháp bài tập trắc nghiệm "${payload.title}"!`
        );
      }
      await onDataChanged?.();
      setIsQuizModalOpen(false);
      setEditingQuiz(null);
    } catch (err: any) {
      console.error('[Save Quiz Homework Error]', err);
      showToast(err?.message || 'Lỗi khi lưu bài tập trắc nghiệm.', 'error');
    } finally {
      setIsSavingQuiz(false);
    }
  };

  const handleConfirmDeleteQuiz = async () => {
    if (!quizToDelete || !onDeleteExam) return;
    setIsDeletingQuiz(true);
    try {
      await onDeleteExam(quizToDelete.id);
      showToast(`Đã xóa bài tập trắc nghiệm "${quizToDelete.title}".`);
      await onDataChanged?.();
      setQuizToDelete(null);
    } catch (err: any) {
      console.error('[Delete Quiz Homework Error]', err);
      showToast(err?.message || 'Lỗi khi xóa bài tập trắc nghiệm.', 'error');
    } finally {
      setIsDeletingQuiz(false);
    }
  };

  // Open create modal
  const handleOpenCreate = () => {
    setEditingAssignment(null);
    setTitle('');
    setDescription('');
    setSubjectId(subjects[0]?.id || '');
    setPracticeCategory('classroom_topic');
    setGradeLevel('');
    setCurriculumChapterId('');
    setCurriculumLessonId('');
    setSelectedClassIds(classes.map(c => c.id));
    setAssignTargetType('all');
    setSelectedStudentIds([]);
    // Default deadline 7 days from now formatted for datetime-local
    const defaultDate = new Date(Date.now() + 7 * 86400000);
    defaultDate.setMinutes(defaultDate.getMinutes() - defaultDate.getTimezoneOffset());
    setDeadline(defaultDate.toISOString().slice(0, 16));
    setTotalPoints(10);
    setRequirements('');
    setAttachments([]);
    setUploadStatus('idle');
    setUploadProgress(0);
    setUploadBytesInfo(null);
    setUploadErrorMsg(null);
    setFailedFiles([]);
    setCurrentUploadingFileName('');
    setIsCreateModalOpen(true);
  };

  // Open edit modal
  const handleOpenEdit = (asg: Assignment) => {
    setEditingAssignment(asg);
    setTitle(asg.title);
    setDescription(asg.description || '');
    setSubjectId(asg.subjectId);
    setPracticeCategory(resolvePracticeCategory(asg));
    setGradeLevel(asg.gradeLevel || '');
    setCurriculumChapterId(asg.curriculumChapterId || '');
    setCurriculumLessonId(asg.curriculumLessonId || '');
    setSelectedClassIds(asg.classIds || []);
    if (asg.studentIds && asg.studentIds.length > 0) {
      setAssignTargetType('custom');
      setSelectedStudentIds(asg.studentIds);
    } else {
      setAssignTargetType('all');
      setSelectedStudentIds([]);
    }
    const rawDeadline = asg.deadline || asg.dueDate;
    const d = rawDeadline ? new Date(rawDeadline) : null;
    if (d && !Number.isNaN(d.getTime())) {
      const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
      setDeadline(local.toISOString().slice(0, 16));
    } else {
      setDeadline('');
    }
    setTotalPoints(asg.totalPoints || 10);
    setRequirements(asg.submissionRequirements || '');
    setAttachments(asg.attachments || []);
    setUploadStatus('idle');
    setUploadProgress(0);
    setUploadBytesInfo(null);
    setUploadErrorMsg(null);
    setFailedFiles([]);
    setCurrentUploadingFileName('');
    setIsCreateModalOpen(true);
  };

  // Upload batch files with validation and progress tracking
  const uploadBatchFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return;

    // Validate all files up-front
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
          teacherId,
          file,
          'attachments',
          (percent, loaded, total) => {
            const overall = Math.round(((i + (percent / 100)) / fileList.length) * 100);
            setUploadProgress(Math.min(99, overall));
            if (loaded !== undefined && total !== undefined) {
              setUploadBytesInfo({ loaded, total });
            }
          }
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
        console.error('[Upload File Error]', err);
        currentFailed.push(file);
      }
    }

    if (newAttachments.length > 0) {
      setAttachments(prev => [...prev, ...newAttachments]);
    }

    if (currentFailed.length > 0) {
      setFailedFiles(currentFailed);
      setUploadStatus('failed');
      const msg = `Tải tệp thất bại cho ${currentFailed.length} tệp. Vui lòng nhấn Thử lại.`;
      setUploadErrorMsg(msg);
      showToast(msg, 'error');
    } else {
      setUploadProgress(100);
      setUploadStatus('completed');
      showToast(`Đã tải lên thành công ${newAttachments.length} tệp học liệu!`);
      setTimeout(() => {
        setUploadStatus('idle');
        setUploadProgress(0);
        setUploadBytesInfo(null);
        setCurrentUploadingFileName('');
      }, 2500);
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    uploadBatchFiles(Array.from(files));
  };

  const handleRetryUpload = () => {
    if (failedFiles.length > 0) {
      uploadBatchFiles(failedFiles);
    }
  };

  const handleRemoveAttachment = (indexToRemove: number) => {
    setAttachments(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };


  // Open submissions list for an assignment
  const handleViewSubmissions = async (assignment: Assignment) => {
    setActiveAssignment(assignment);
    setIsSubmissionsModalOpen(true);
    setLoadingSubmissions(true);
    try {
      const subs = await fetchHomeworkSubmissions(assignment.id, undefined, teacherId);
      setSubmissions(subs);
    } catch (err) {
      console.error(err);
      showToast('Lỗi khi tải danh sách bài nộp', 'error');
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleOpenGrade = (submission: HomeworkSubmission) => {
    setGradingSubmission(submission);
    setGradeInput(submission.grade !== undefined ? submission.grade : (activeAssignment?.totalPoints || 10));
    setFeedbackInput(submission.feedback || '');
  };

  const handleSaveGrade = async () => {
    if (!gradingSubmission) return;
    setIsGrading(true);
    try {
      await gradeHomework(gradingSubmission.id, gradeInput, feedbackInput);
      setSubmissions(prev =>
        prev.map(s =>
          s.id === gradingSubmission.id
            ? { ...s, grade: gradeInput, feedback: feedbackInput, status: 'graded', gradedAt: new Date().toISOString() }
            : s
        )
      );
      setGradingSubmission(null);
      await onDataChanged?.();
      showToast('Đã lưu điểm và nhận xét thành công!');
    } catch (err) {
      showToast('Lỗi khi lưu điểm.', 'error');
    } finally {
      setIsGrading(false);
    }
  };

  const handleSaveAssignment = async (status: 'published' | 'draft') => {
    if (!title.trim() || !subjectId || selectedClassIds.length === 0) {
      showToast('Vui lòng nhập tiêu đề, chọn môn học và ít nhất 1 lớp học.', 'error');
      return;
    }

    const classificationCheck = normalizeClassificationForSave({
      practiceCategory,
      subjectId,
      gradeLevel,
      curriculumChapterId,
      curriculumLessonId,
      topics,
      skills
    });
    if (!classificationCheck.valid) {
      showToast(classificationCheck.error || 'Vui lòng chọn chương học hợp lệ.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const sub = subjects.find(s => s.id === subjectId);
      const classNames = selectedClassIds.map(
        cid => classes.find(c => c.id === cid)?.name || 'Lớp'
      );

      const targetStudentIds = assignTargetType === 'custom' ? selectedStudentIds : [];

      if (editingAssignment) {
        const parsedDeadline =
          deadline && !Number.isNaN(new Date(deadline).getTime())
            ? new Date(deadline).toISOString()
            : editingAssignment.deadline || new Date(Date.now() + 7 * 86400000).toISOString();

        await updateAssignment(editingAssignment.id, {
          title: title.trim(),
          description: description.trim(),
          subjectId,
          subjectName: sub?.name || 'Môn học',
          ...classificationCheck.payload,
          classIds: selectedClassIds,
          classNames,
          studentIds: targetStudentIds,
          deadline: parsedDeadline,
          totalPoints,
          submissionRequirements: requirements.trim(),
          attachments,
          status
        });

        let updatedAt = new Date().toISOString();
        const classificationPatch: ClassificationPatch = {
          ...classificationCheck.payload,
          subjectId,
          subjectName: sub?.name || 'Môn học'
        };
        if (classificationCheck.clearedFields.length > 0) {
          updatedAt = await updateAssignmentClassification(
            editingAssignment.id,
            classificationPatch,
            classificationCheck.clearedFields
          );
        }

        setAssignments(prev =>
          prev.map(a => {
            if (a.id !== editingAssignment.id) return a;
            const merged: Assignment = {
              ...a,
              title: title.trim(),
              description: description.trim(),
              subjectId,
              subjectName: sub?.name || 'Môn học',
              classIds: selectedClassIds,
              classNames,
              studentIds: targetStudentIds,
              deadline: parsedDeadline,
              totalPoints,
              submissionRequirements: requirements.trim(),
              attachments,
              status
            };
            return applyClassificationPatchToRecord(merged, classificationPatch, updatedAt);
          })
        );
        showToast(`Đã cập nhật bài tập "${title.trim()}"!`);
      } else {
        const newAsg = await createAssignment(teacherId, {
          title: title.trim(),
          description: description.trim(),
          subjectId,
          subjectName: sub?.name || 'Môn học',
          ...classificationCheck.payload,
          classIds: selectedClassIds,
          classNames,
          studentIds: targetStudentIds,
          deadline: deadline ? new Date(deadline).toISOString() : new Date(Date.now() + 7 * 86400000).toISOString(),
          totalPoints,
          submissionRequirements: requirements.trim(),
          attachments,
          status
        });

        setAssignments(prev => [newAsg, ...prev]);
        showToast(
          status === 'published'
            ? `Đã xuất bản & gửi bài tập "${newAsg.title}" tới học sinh!`
            : `Đã lưu bản nháp bài tập "${newAsg.title}"!`
        );
      }

      await onDataChanged?.();
      setIsCreateModalOpen(false);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Lỗi khi lưu bài tập.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenDeleteModal = (asg: Assignment) => {
    setAssignmentToDelete(asg);
    // If submissions exist, default to archive for safety
    setDeleteMode(asg.submissionsCount && asg.submissionsCount > 0 ? 'archive' : 'permanent');
  };

  const handleConfirmDelete = async () => {
    if (!assignmentToDelete) return;
    setIsDeleting(true);
    try {
      if (deleteMode === 'archive') {
        await archiveAssignment(assignmentToDelete.id);
        setAssignments(prev => prev.map(a => a.id === assignmentToDelete.id ? { ...a, status: 'archived' } : a));
        showToast(`Đã chuyển bài tập "${assignmentToDelete.title}" sang trạng thái Lưu trữ. Bài tập đã được ẩn an toàn.`);
      } else {
        const res = await deleteAssignment(assignmentToDelete.id, { cascadeSubmissions: true, deleteStorageFiles: true });
        setAssignments(prev => prev.filter(a => a.id !== assignmentToDelete.id));
        showToast(`Đã xóa vĩnh viễn bài tập "${assignmentToDelete.title}" (dọn dẹp ${res.deletedSubmissionsCount} bài nộp, ${res.deletedFilesCount} tệp Supabase Storage).`);
      }
      await onDataChanged?.();
      setAssignmentToDelete(null);
    } catch (err: any) {
      console.error('[Delete Assignment Error]', err);
      showToast(err.message || 'Lỗi khi xóa bài tập.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-600" />
            <span>Quản Lý Bài Tập Về Nhà</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Giao bài tập tải tệp (PDF, Word, Excel, Ảnh) hoặc bài tập trắc nghiệm trực tuyến chấm điểm tự động
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 shadow-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Bài tập tải tệp</span>
          </button>

          {(onCreateExam || onUpdateExam) && (
            <button
              type="button"
              onClick={() => {
                setEditingQuiz(null);
                setIsQuizModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-2 transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Bài tập Trắc nghiệm Online</span>
            </button>
          )}
        </div>
      </div>

      {/* Supabase Storage Free Tier Usage & Status Bar (Requirement 8) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              Supabase Storage (Gói Miễn phí 1 GB)
            </span>
            <span className="text-xs text-slate-500 font-medium">
              {storageUsage ? `${storageUsage.usedMB} MB / 1024 MB (${storageUsage.percentUsed}%)` : 'Đang kiểm tra dung lượng...'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {storageUsage?.isNearLimit && (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Gần đạt hạn mức ({storageUsage.percentUsed}%)
              </span>
            )}
            <button
              type="button"
              onClick={loadStorageData}
              className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
              title="Cập nhật dung lượng"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Quota Progress bar */}
        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              (storageUsage?.percentUsed || 0) >= 80 ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
            style={{ width: `${Math.max(1, Math.min(100, storageUsage?.percentUsed || 1))}%` }}
          />
        </div>

        {storageUsage?.isNearLimit && (
          <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Lưu ý hạn mức lưu trữ:</strong> Hệ thống đã sử dụng {storageUsage.usedMB} MB trên 1024 MB của gói Supabase Storage Free Tier. Vui lòng dọn dẹp các tệp cũ không còn sử dụng để tránh gián đoạn dịch vụ.
            </p>
          </div>
        )}
      </div>

      {/* Category Selector & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3.5">
        <PracticeCategoryFilterBar
          value={filterCategory}
          onChange={next => {
            setFilterCategory(next);
            if (next === 'thptqg') setFilterChapter('all');
          }}
          counts={categoryCounts}
          allLabel="Tất cả bài tập"
          classroomLabel="Đề ôn tập trên lớp"
          classroomHint="Bài tập củng cố theo chương & bài học"
          thptqgLabel="Đề thi THPTQG"
          thptqgHint="Bộ đề luyện thi tốt nghiệp THPT tổng hợp"
        />

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm bài tập theo tiêu đề, mô tả..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value as 'all' | 'file' | 'online_quiz')}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700"
            >
              <option value="all">Tất cả loại bài tập</option>
              <option value="file">Bài tập tải tệp</option>
              <option value="online_quiz">Trắc nghiệm Online</option>
            </select>

            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as 'all' | 'active' | 'draft' | 'overdue')}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-slate-700"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang giao</option>
              <option value="draft">Bản nháp</option>
              <option value="overdue">Quá hạn nộp</option>
            </select>

            <select
              value={filterClass}
              onChange={e => setFilterClass(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="all">Tất cả lớp học</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={filterSubject}
              onChange={e => {
                setFilterSubject(e.target.value);
                setFilterChapter('all');
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="all">Tất cả môn học</option>
              {subjects.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filterCategory !== 'thptqg' && filterChapters.length > 0 && (
          <ChapterFilterBar
            chapters={filterChapters}
            value={filterChapter}
            onChange={setFilterChapter}
            chapterCounts={chapterItemCounts.counts}
            totalCount={chapterItemCounts.total}
            className="pt-3 border-t border-slate-100"
          />
        )}
      </div>

      {/* List of Assignments (File-based + Online Quiz) */}
      {loading ? (
        <div className="p-12 text-center text-slate-400">Đang tải danh sách bài tập...</div>
      ) : (filterType === 'file' ? filteredAssignments.length : filterType === 'online_quiz' ? filteredQuizHomeworks.length : filteredAssignments.length + filteredQuizHomeworks.length) === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">Chưa có bài tập nào phù hợp bộ lọc.</p>
          <p className="text-xs text-slate-400 mt-1">
            Chọn &quot;Bài tập tải tệp&quot; để đính kèm đề bài từ máy tính hoặc &quot;Bài tập Trắc nghiệm Online&quot; để giao đề tương tác tự chấm điểm.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filterType !== 'file' &&
            filteredQuizHomeworks.map(quiz => {
              const isDraft = quiz.status === 'draft';
              const isClosed = quiz.status === 'completed';
              const isOverdue = !isDraft && Boolean(quiz.deadline) && new Date(quiz.deadline!).getTime() < Date.now();
              const quizClassNames =
                quiz.classNames && quiz.classNames.length > 0
                  ? quiz.classNames
                  : classes.filter(c => (quiz.classIds || []).includes(c.id)).map(c => c.name);

              return (
                <div
                  key={`quiz_${quiz.id}`}
                  className="bg-white rounded-2xl border border-blue-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-600 text-white inline-flex items-center gap-1">
                          <ClipboardCheck className="w-3 h-3" />
                          Trắc nghiệm Online
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700">
                          {quiz.subjectName || subjects.find(s => s.id === quiz.subjectId)?.name || 'Môn học'}
                        </span>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isDraft
                            ? 'bg-slate-100 text-slate-600'
                            : isClosed
                            ? 'bg-rose-100 text-rose-700'
                            : isOverdue
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {isDraft ? 'Bản nháp' : isClosed ? 'Đã đóng' : isOverdue ? 'Quá hạn nộp' : 'Đang giao'}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900 line-clamp-1">{quiz.title}</h3>
                      {(() => {
                        const quizCat = resolvePracticeCategory(quiz);
                        const catMeta = PRACTICE_CATEGORY_META[quizCat];
                        const chName = resolveChapterName(quiz, topics);
                        const lsName = resolveLessonName(quiz, skills);
                        return (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${catMeta.badgeClassName}`}>
                              {catMeta.shortLabel}
                            </span>
                            {quiz.gradeLevel && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                                {quiz.gradeLevel}
                              </span>
                            )}
                            {quizCat === 'classroom_topic' && chName && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80">
                                {chName}{lsName ? ` • ${lsName}` : ''}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                        {quiz.description || `${quiz.totalQuestions || quiz.questions?.length || 0} câu hỏi tương tác chấm điểm tự động.`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-slate-400 font-medium">Lớp:</span>
                      {quizClassNames.length > 0 ? (
                        quizClassNames.map((cName, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                            {cName}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500">Toàn khối</span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-[10px] text-slate-400">Số câu</div>
                        <div className="text-xs font-bold text-slate-800">
                          {quiz.totalQuestions || quiz.questions?.length || 0} câu
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-[10px] text-slate-400">Thời lượng</div>
                        <div className="text-xs font-bold text-slate-800">{quiz.durationMinutes || 30} phút</div>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-[10px] text-slate-400">Lượt làm</div>
                        <div className="text-xs font-bold text-indigo-700">
                          {quiz.maxAttempts === 0 ? 'Không giới hạn' : `${quiz.maxAttempts || 1} lượt`}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs space-y-1 text-slate-500 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Clock className="w-3.5 h-3.5" />
                          Hạn nộp:
                        </span>
                        <strong className="text-slate-700">
                          {quiz.deadline
                            ? new Date(quiz.deadline).toLocaleString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric'
                              })
                            : 'Không giới hạn'}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Award className="w-3.5 h-3.5" />
                          Thang điểm:
                        </span>
                        <strong className="text-indigo-600">
                          {quiz.totalPoints || 10} điểm
                          {quiz.allowLateSubmission ? ' • Cho nộp muộn' : ''}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setResultsQuiz(quiz)}
                      className="flex-1 py-2 px-3 rounded-xl font-bold text-xs bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4 text-blue-600" />
                      <span>Kết quả & Thống kê</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setClassifyingItem({
                          kind: 'quiz_homework',
                          editable: {
                            id: quiz.id,
                            title: quiz.title,
                            itemTypeLabel: 'Bài tập Trắc nghiệm Online',
                            practiceCategory: quiz.practiceCategory,
                            subjectId: quiz.subjectId,
                            gradeLevel: quiz.gradeLevel,
                            curriculumChapterId: quiz.curriculumChapterId,
                            curriculumLessonId: quiz.curriculumLessonId,
                            examTemplateType: quiz.examTemplateType,
                            templateType: quiz.templateType,
                            isHomeworkQuiz: quiz.isHomeworkQuiz
                          }
                        })
                      }
                      title="Chỉnh sửa phân loại & chương học"
                      className="p-2 text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Tag className="w-4 h-4" />
                    </button>

                    {onUpdateExam && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQuiz(quiz);
                          setIsQuizModalOpen(true);
                        }}
                        title="Chỉnh sửa bài tập trắc nghiệm"
                        className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}

                    {onDeleteExam && (
                      <button
                        type="button"
                        onClick={() => setQuizToDelete(quiz)}
                        title="Xóa bài tập trắc nghiệm"
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {filterType !== 'online_quiz' && filteredAssignments.map(asg => {
            const isClosed = asg.status === 'closed';
            const isDraft = asg.status === 'draft';
            const deadlineDate = asg.deadline ? new Date(asg.deadline) : null;
            const hasValidDeadline = Boolean(deadlineDate && !Number.isNaN(deadlineDate.getTime()));
            const isOverdue = !isDraft && hasValidDeadline && deadlineDate!.getTime() < Date.now();

            return (
              <div
                key={asg.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 inline-flex items-center gap-1">
                        <Paperclip className="w-3 h-3" />
                        Bài tập tệp
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700">
                        {asg.subjectName}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isDraft
                          ? 'bg-slate-100 text-slate-600'
                          : isClosed
                          ? 'bg-rose-100 text-rose-700'
                          : isOverdue
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isDraft ? 'Bản nháp' : isClosed ? 'Đã đóng' : isOverdue ? 'Quá hạn nộp' : 'Đang giao'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900 line-clamp-1">{asg.title}</h3>
                    {(() => {
                      const asgCat = resolvePracticeCategory(asg);
                      const catMeta = PRACTICE_CATEGORY_META[asgCat];
                      const chName = resolveChapterName(asg, topics);
                      const lsName = resolveLessonName(asg, skills);
                      return (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${catMeta.badgeClassName}`}>
                            {catMeta.shortLabel}
                          </span>
                          {asg.gradeLevel && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                              {asg.gradeLevel}
                            </span>
                          )}
                          {asgCat === 'classroom_topic' && chName && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80">
                              {chName}{lsName ? ` • ${lsName}` : ''}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {asg.description || 'Không có mô tả thêm.'}
                    </p>
                  </div>

                  {/* Class tags & targeting */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400 font-medium">Lớp:</span>
                    {asg.classNames && asg.classNames.length > 0 ? (
                      asg.classNames.map((cName, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                          {cName}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-500">Toàn khối</span>
                    )}
                    {asg.studentIds && asg.studentIds.length > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 font-semibold">
                        {asg.studentIds.length} học sinh riêng
                      </span>
                    )}
                  </div>

                  {/* Attachments Section */}
                  {asg.attachments && asg.attachments.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>Tệp học liệu đính kèm ({asg.attachments.length}):</span>
                      </span>
                      <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                        {asg.attachments.map((att, idx) => (
                          <button
                            type="button"
                            key={idx}
                            onClick={(e) => handleDownloadAttachment(e, att)}
                            className="w-full flex items-center justify-between p-1.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-100 text-xs text-slate-700 hover:text-indigo-700 transition-colors group text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {getFileIcon(att.type, att.name)}
                              <span className="truncate font-medium text-[11px]">{att.name}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-slate-400 shrink-0">
                              <span>{formatBytes(att.size)}</span>
                              <Download className="w-3 h-3 text-slate-400 group-hover:text-indigo-600" />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Submission Statistics & Deadline */}
                  <div className="text-xs space-y-1 text-slate-500 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 text-slate-400">
                        <Clock className="w-3.5 h-3.5" />
                        Hạn nộp:
                      </span>
                      <strong className="text-slate-700">
                        {hasValidDeadline
                          ? deadlineDate!.toLocaleString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric'
                            })
                          : 'Không giới hạn'}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 text-slate-400">
                        <Award className="w-3.5 h-3.5" />
                        Thang điểm:
                      </span>
                      <strong className="text-indigo-600">{asg.totalPoints || 10} điểm</strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleViewSubmissions(asg)}
                    className="flex-1 py-2 px-3 rounded-xl font-bold text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                    <span>Bài nộp ({asg.submissionsCount || 0})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setClassifyingItem({
                        kind: 'file_homework',
                        editable: {
                          id: asg.id,
                          title: asg.title,
                          itemTypeLabel: 'Bài tập tải tệp',
                          practiceCategory: asg.practiceCategory,
                          subjectId: asg.subjectId,
                          gradeLevel: asg.gradeLevel,
                          curriculumChapterId: asg.curriculumChapterId,
                          curriculumLessonId: asg.curriculumLessonId
                        }
                      })
                    }
                    title="Chỉnh sửa phân loại & chương học"
                    className="p-2 text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <Tag className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleOpenEdit(asg)}
                    title="Chỉnh sửa bài tập"
                    className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => handleOpenDeleteModal(asg)}
                    title="Xóa hoặc lưu trữ bài tập"
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal 1: Create or Edit Assignment */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden text-xs">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>{editingAssignment ? 'Chỉnh Sửa Bài Tập Về Nhà' : 'Giao Bài Tập Về Nhà Mới'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {/* Title */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Tiêu đề bài tập <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="VD: Bài tập số 3: Giải phương trình bậc hai & Vẽ đồ thị"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 text-sm"
                />
              </div>

              {/* Subject & Points */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Môn học <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={subjectId}
                    onChange={e => {
                      setSubjectId(e.target.value);
                      setCurriculumChapterId('');
                      setCurriculumLessonId('');
                    }}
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
                    Khối lớp (tùy chọn)
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={e => setGradeLevel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Không giới hạn --</option>
                    <option value="Khối 10">Khối 10</option>
                    <option value="Khối 11">Khối 11</option>
                    <option value="Khối 12">Khối 12</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Thang điểm tối đa
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={totalPoints}
                    onChange={e => setTotalPoints(Number(e.target.value) || 10)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-indigo-600"
                  />
                </div>
              </div>

              {/* Practice Category & Curriculum Chapter */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1.5">
                    Phân loại hình thức luyện tập <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(['classroom_topic', 'thptqg'] as PracticeCategory[]).map(cat => {
                      const meta = PRACTICE_CATEGORY_META[cat];
                      const active = practiceCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setPracticeCategory(cat);
                            if (cat === 'thptqg') {
                              setCurriculumChapterId('');
                              setCurriculumLessonId('');
                            }
                          }}
                          className={`text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                            active
                              ? cat === 'classroom_topic'
                                ? 'border-teal-500 bg-teal-50/70'
                                : 'border-purple-500 bg-purple-50/70'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="font-bold text-slate-900">{meta.label}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{meta.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {practiceCategory === 'classroom_topic' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Chương học {formChapters.length > 0 && <span className="text-rose-500">*</span>}
                      </label>
                      <select
                        value={curriculumChapterId}
                        onChange={e => {
                          setCurriculumChapterId(e.target.value);
                          setCurriculumLessonId('');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="">
                          {formChapters.length > 0
                            ? '-- Chọn chương học --'
                            : '-- Môn học chưa có chương nào --'}
                        </option>
                        {formChapters.map(ch => (
                          <option key={ch.id} value={ch.id}>
                            {ch.name}
                          </option>
                        ))}
                      </select>
                      {formChapters.length === 0 && (
                        <p className="text-[11px] text-amber-700 mt-1">
                          Môn học này chưa có chương trong Quản lý Môn học &amp; Chương trình.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Bài học / Kỹ năng (tùy chọn)
                      </label>
                      <select
                        value={curriculumLessonId}
                        onChange={e => setCurriculumLessonId(e.target.value)}
                        disabled={!curriculumChapterId || formLessons.length === 0}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400"
                      >
                        <option value="">
                          {!curriculumChapterId
                            ? '-- Chọn chương trước --'
                            : formLessons.length > 0
                            ? '-- Toàn bộ chương --'
                            : '-- Chương chưa có bài/kỹ năng con --'}
                        </option>
                        {formLessons.map(sk => (
                          <option key={sk.id} value={sk.id}>
                            {sk.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Deadline */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Hạn chót nộp bài (Deadline) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  required
                  value={deadline}
                  onChange={e => setDeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
                />
              </div>

              {/* Description & Submission requirements */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mô tả & Hướng dẫn làm bài
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Nhập yêu cầu chi tiết, lưu ý khi làm bài, các bước trình bày..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              {/* Assign to Classes */}
              <div className="space-y-2">
                <label className="block font-semibold text-slate-700">
                  Giao cho lớp học <span className="text-rose-500">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {classes.map(c => {
                    const isSelected = selectedClassIds.includes(c.id);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() =>
                          setSelectedClassIds(prev =>
                            isSelected ? prev.filter(id => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isSelected && '✓ '}
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Student Target Mode */}
              <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Đối tượng học sinh nhận bài:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAssignTargetType('all')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        assignTargetType === 'all'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      Tất cả học sinh trong lớp ({candidateStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignTargetType('custom')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        assignTargetType === 'custom'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      Chọn học sinh riêng ({selectedStudentIds.length})
                    </button>
                  </div>
                </div>

                {assignTargetType === 'custom' && (
                  <div className="pt-2 border-t border-slate-200 space-y-1.5">
                    <span className="text-[11px] text-slate-500">
                      Chọn các học sinh cần giao bài tập cá nhân / bổ trợ:
                    </span>
                    <div className="max-h-36 overflow-y-auto space-y-1 bg-white p-2 rounded-lg border border-slate-200">
                      {candidateStudents.length === 0 ? (
                        <p className="text-slate-400 text-center py-2">Không có học sinh trong các lớp đã chọn.</p>
                      ) : (
                        candidateStudents.map(s => {
                          const isChecked = selectedStudentIds.includes(s.id);
                          return (
                            <label
                              key={s.id}
                              className="flex items-center justify-between p-1.5 rounded-md hover:bg-slate-50 cursor-pointer text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedStudentIds(prev =>
                                      isChecked ? prev.filter(id => id !== s.id) : [...prev, s.id]
                                    )
                                  }
                                  className="rounded text-indigo-600"
                                />
                                <span className="font-medium text-slate-800">{s.fullName}</span>
                                <span className="text-slate-400 text-[11px]">({s.studentCode})</span>
                              </div>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Real File Upload from Computer to Firebase Storage */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block font-bold text-slate-800">
                      Tệp học liệu đính kèm từ máy tính
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Hỗ trợ PDF, DOCX, XLSX, PPTX, JPG, JPEG, PNG (Tối đa 25MB/tệp, cho phép chọn nhiều tệp)
                    </p>
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    multiple
                    accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.jpg,.jpeg,.png"
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadStatus === 'uploading' || uploadStatus === 'processing'}
                    className="px-3.5 py-1.5 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {uploadStatus === 'uploading' || uploadStatus === 'processing' ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang tải ({uploadProgress}%)...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Chọn tệp từ máy</span>
                      </>
                    )}
                  </button>
                </div>

                {/* State: Uploading / Processing Progress */}
                {(uploadStatus === 'uploading' || uploadStatus === 'processing') && (
                  <div className="p-3 bg-indigo-50/80 rounded-xl border border-indigo-100 space-y-2">
                    <div className="flex items-center justify-between text-xs text-indigo-700 font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                        <span>Đang tải tệp lên Supabase Storage...</span>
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
                      <span>Tải tệp thành công! Tệp đã được lưu an toàn.</span>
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


                {/* List of uploaded attachments */}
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
                            title="Gỡ bỏ tệp này"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-4 text-center border-2 border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                    Chưa đính kèm tệp nào. Bạn có thể gửi bài tập kèm đề bài PDF hoặc bảng tính XLSX.
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl"
              >
                Hủy bỏ
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveAssignment('draft')}
                  disabled={isSaving || !title.trim()}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl"
                >
                  {isSaving ? 'Đang lưu...' : 'Lưu bản nháp'}
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveAssignment('published')}
                  disabled={isSaving || !title.trim() || selectedClassIds.length === 0}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{isSaving ? 'Đang gửi...' : 'Xuất bản & Gửi bài tập'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: View Submissions & Grade */}
      {isSubmissionsModalOpen && activeAssignment && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden text-xs">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  Danh Sách Bài Nộp: {activeAssignment.title}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Thang điểm: {activeAssignment.totalPoints} | Đã nộp: {submissions.length} bài
                </p>
              </div>
              <button
                onClick={() => setIsSubmissionsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-4">
              {loadingSubmissions ? (
                <div className="p-12 text-center text-slate-400">Đang tải bài nộp...</div>
              ) : submissions.length === 0 ? (
                <div className="p-12 text-center text-slate-400 text-xs">
                  Chưa có học sinh nào nộp bài tập này.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {submissions.map(sub => (
                    <div
                      key={sub.id}
                      className="p-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{sub.studentName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sub.status === 'graded'
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {sub.status === 'graded' ? '✓ Đã chấm điểm' : 'Chờ chấm'}
                          </span>
                          <span className="text-[11px] text-slate-400 ml-auto sm:ml-0">
                            Nộp lúc: {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                          </span>
                        </div>

                        {/* Written response */}
                        {sub.content && (
                          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-slate-700 text-xs whitespace-pre-wrap">
                            {sub.content}
                          </div>
                        )}

                        {/* Attached Student Files */}
                        {sub.attachments && sub.attachments.length > 0 && (
                          <div className="space-y-1 pt-1">
                            <span className="text-[11px] font-semibold text-slate-500">
                              Tệp bài làm của học sinh ({sub.attachments.length}):
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {sub.attachments.map((att, idx) => (
                                <button
                                  type="button"
                                  key={idx}
                                  onClick={(e) => handleDownloadAttachment(e, att)}
                                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-medium text-xs transition-colors cursor-pointer"
                                >
                                  {getFileIcon(att.type, att.name)}
                                  <span className="truncate max-w-[180px]">{att.name}</span>
                                  {att.size ? (
                                    <span className="text-[10px] text-indigo-400">({formatBytes(att.size)})</span>
                                  ) : null}
                                  <Download className="w-3.5 h-3.5 shrink-0 ml-1" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Teacher's graded feedback note if present */}
                        {sub.feedback && (
                          <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-100 text-emerald-800 text-[11px] italic">
                            Lời phê: &quot;{sub.feedback}&quot;
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0 sm:pt-1">
                        {sub.grade !== undefined && (
                          <div className="text-right">
                            <span className="text-lg font-bold text-emerald-600">{sub.grade}</span>
                            <span className="text-slate-400">/{activeAssignment.totalPoints} đ</span>
                          </div>
                        )}

                        <button
                          onClick={() => handleOpenGrade(sub)}
                          className="px-3.5 py-2 rounded-xl font-bold text-xs text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors flex items-center gap-1.5 shadow-2xs"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>{sub.status === 'graded' ? 'Sửa điểm' : 'Chấm bài'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                onClick={() => setIsSubmissionsModalOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 rounded-lg"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Grade Specific Submission */}
      {gradingSubmission && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-indigo-600" />
              Chấm Điểm Bài Nộp: {gradingSubmission.studentName}
            </h3>

            {/* Student submitted text */}
            {gradingSubmission.content && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="font-semibold text-slate-700">Nội dung học sinh nộp:</span>
                <p className="text-slate-800 mt-1 whitespace-pre-wrap">{gradingSubmission.content}</p>
              </div>
            )}

            {/* Student submitted attachments */}
            {gradingSubmission.attachments && gradingSubmission.attachments.length > 0 && (
              <div className="space-y-1">
                <span className="font-semibold text-slate-700">Tệp bài làm đính kèm:</span>
                <div className="space-y-1">
                  {gradingSubmission.attachments.map((att, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={(e) => handleDownloadAttachment(e, att)}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 font-medium hover:bg-indigo-100 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {getFileIcon(att.type, att.name)}
                        <span className="truncate">{att.name}</span>
                      </div>
                      <Download className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Điểm số (Thang {activeAssignment?.totalPoints || 10})
              </label>
              <input
                type="number"
                min={0}
                max={activeAssignment?.totalPoints || 10}
                step="0.25"
                value={gradeInput}
                onChange={e => setGradeInput(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 font-bold text-indigo-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Lời phê / Nhận xét của giáo viên
              </label>
              <textarea
                rows={3}
                value={feedbackInput}
                onChange={e => setFeedbackInput(e.target.value)}
                placeholder="VD: Bài làm tốt, các bước giải rõ ràng. Cần chú ý thêm định dạng biến..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGradingSubmission(null)}
                className="px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveGrade}
                disabled={isGrading}
                className="px-4 py-1.5 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
              >
                {isGrading ? 'Đang lưu...' : 'Lưu điểm & Nhận xét'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal 3: Secure Assignment Deletion & Archiving Confirmation Modal (Issue 3) */}
      {assignmentToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 overflow-hidden text-xs space-y-4 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  (assignmentToDelete.submissionsCount || 0) > 0 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                }`}>
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Xác nhận xóa bài tập về nhà
                  </h3>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Hành động này tác động đến dữ liệu bài tập và học sinh
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssignmentToDelete(null)}
                disabled={isDeleting}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Assignment Info Card */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5">
              <div className="font-bold text-slate-900 text-xs flex items-center justify-between">
                <span className="truncate">{assignmentToDelete.title}</span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 shrink-0">
                  {assignmentToDelete.subjectName || 'Môn học'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                <span>Hạn nộp: <strong className="text-slate-700">{assignmentToDelete.deadline || 'Không giới hạn'}</strong></span>
                <span>Số bài đã nộp: <strong className="text-indigo-600">{assignmentToDelete.submissionsCount || 0} bài</strong></span>
                <span>Tệp đính kèm: <strong className="text-slate-700">{assignmentToDelete.attachments?.length || 0} tệp</strong></span>
              </div>
            </div>

            {/* Warning and Options */}
            {(assignmentToDelete.submissionsCount || 0) > 0 ? (
              <div className="space-y-3">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-[11px] leading-relaxed flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Cảnh báo quan trọng:</strong> Đã có <strong>{assignmentToDelete.submissionsCount} học sinh</strong> nộp bài. Xóa vĩnh viễn sẽ hủy toàn bộ bài nộp, điểm số và các tệp bài làm của học sinh.
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    onClick={() => setDeleteMode('archive')}
                    className={`block p-3 rounded-xl border cursor-pointer transition-all ${
                      deleteMode === 'archive'
                        ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="deleteMode"
                        checked={deleteMode === 'archive'}
                        onChange={() => setDeleteMode('archive')}
                        className="mt-1 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div>
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                          <span>Lưu trữ bài tập</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Khuyên dùng</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Ẩn bài tập khỏi danh sách học sinh nhưng bảo toàn toàn bộ kết quả, bài nộp và điểm đã chấm.
                        </p>
                      </div>
                    </div>
                  </label>

                  <label
                    onClick={() => setDeleteMode('permanent')}
                    className={`block p-3 rounded-xl border cursor-pointer transition-all ${
                      deleteMode === 'permanent'
                        ? 'border-rose-600 bg-rose-50/60 ring-2 ring-rose-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="deleteMode"
                        checked={deleteMode === 'permanent'}
                        onChange={() => setDeleteMode('permanent')}
                        className="mt-1 text-rose-600 focus:ring-rose-500"
                      />
                      <div>
                        <div className="font-bold text-rose-700 text-xs">
                          Xóa vĩnh viễn toàn bộ dữ liệu
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Xóa bài tập khỏi Firestore, dọn dẹp toàn bộ bài nộp của học sinh và xóa các tệp trên Supabase Storage. Không thể hoàn tác!
                        </p>
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-slate-100 rounded-xl text-slate-600 text-[11px] leading-relaxed">
                Bài tập này chưa có học sinh nào nộp bài. Xác nhận xóa sẽ loại bỏ bài tập khỏi Firestore và dọn dẹp các tệp đính kèm trên Supabase Storage.
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAssignmentToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className={`px-4 py-2 font-bold text-white rounded-xl shadow-xs flex items-center gap-1.5 transition-colors ${
                  deleteMode === 'permanent'
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                    : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20'
                }`}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : deleteMode === 'archive' ? (
                  <span>Xác nhận Lưu trữ</span>
                ) : (
                  <span>Xác nhận Xóa vĩnh viễn</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal 4: Create / Edit Online Quiz Homework (reusing ExamEditorModal) */}
      <ExamEditorModal
        isOpen={isQuizModalOpen}
        onClose={() => {
          setIsQuizModalOpen(false);
          setEditingQuiz(null);
        }}
        exam={editingQuiz}
        isHomeworkQuizMode={true}
        subjects={subjects}
        topics={topics}
        skills={skills}
        classes={classes}
        bankQuestions={bankQuestions}
        onSave={handleSaveQuizHomework}
        isSaving={isSavingQuiz}
      />

      {/* Modal 5: Online Quiz Homework Results & Analytics (reusing ExamLeaderboardModal) */}
      {resultsQuiz && (
        <ExamLeaderboardModal
          isOpen={Boolean(resultsQuiz)}
          onClose={() => setResultsQuiz(null)}
          exam={resultsQuiz}
          students={students}
          classes={classes}
          currentUserId={teacherId}
          currentUserRole="teacher"
          showToast={(msg, type) => showToast(msg, type === 'error' ? 'error' : 'success')}
        />
      )}

      {/* Modal 6: Delete Online Quiz Homework Confirmation */}
      {quizToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden text-xs p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Xóa bài tập trắc nghiệm?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Bạn có chắc chắn muốn xóa bài tập <strong className="text-slate-800">&quot;{quizToDelete.title}&quot;</strong>? Học sinh sẽ không còn thấy bài tập này.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQuizToDelete(null)}
                disabled={isDeletingQuiz}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteQuiz}
                disabled={isDeletingQuiz}
                className="px-4 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
              >
                {isDeletingQuiz ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <span>Xác nhận xóa</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal 7: Edit Classification Metadata Only */}
      {classifyingItem && (
        <ClassificationEditorModal
          isOpen={true}
          onClose={() => setClassifyingItem(null)}
          item={classifyingItem.editable}
          subjects={subjects}
          topics={topics}
          skills={skills}
          onSave={async (patch, clearedFields) => {
            if (classifyingItem.kind === 'file_homework') {
              let updatedAt = new Date().toISOString();
              if (onUpdateAssignmentClassification) {
                await onUpdateAssignmentClassification(classifyingItem.editable.id, patch, clearedFields);
              } else {
                updatedAt = await updateAssignmentClassification(classifyingItem.editable.id, patch, clearedFields);
                showToast('Đã cập nhật phân loại và chương học cho bài tập!');
              }
              setAssignments(prev =>
                prev.map(a =>
                  a.id === classifyingItem.editable.id
                    ? applyClassificationPatchToRecord(a, patch, updatedAt)
                    : a
                )
              );
            } else {
              if (onUpdateExamClassification) {
                await onUpdateExamClassification(classifyingItem.editable.id, patch, clearedFields);
              } else {
                await updateExaminationClassification(classifyingItem.editable.id, patch, clearedFields);
                showToast('Đã cập nhật phân loại và chương học cho bài tập trắc nghiệm!');
              }
            }
            await onDataChanged?.();
          }}
        />
      )}
    </div>
  );
};
