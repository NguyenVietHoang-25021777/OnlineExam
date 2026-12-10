import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardList,
  BookOpen,
  Sparkles,
  Activity,
  FileUp,
  Layers,
  HardDrive,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Filter,
  Search,
  FileText,
  Calendar,
  Users,
  Eye,
  Trash2,
  Trophy,
  Tag
} from 'lucide-react';
import {
  Examination,
  Assignment,
  Question,
  Subject,
  Topic,
  Skill,
  ClassRoom,
  Student,
  UploadedDocument,
  ExamGeneratorCriteria,
  StorageUsageInfo,
  StorageConfigStatus
} from '../../types';
import { ExamManagement } from '../exams/ExamManagement';
import { HomeworkManagement } from '../homework/HomeworkManagement';
import { ExamLeaderboardModal } from '../exams/ExamLeaderboardModal';
import {
  ClassificationEditableItem,
  ClassificationEditorModal
} from '../common/ClassificationEditorModal';
import {
  ClassificationClearableField,
  ClassificationPatch,
  PRACTICE_CATEGORY_META,
  resolveChapterName,
  resolveLessonName,
  resolvePracticeCategory
} from '../../utils/practiceClassification';
import {
  getStorageUsage,
  getStorageProviderStatus,
  updateAssignmentClassification,
  updateExaminationClassification
} from '../../services/dbService';

interface AssignmentsExamsViewProps {
  examinations: Examination[];
  assignments: Assignment[];
  questions: Question[];
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  classes: ClassRoom[];
  students: Student[];
  documents: UploadedDocument[];
  teacherId: string;
  initialSubTab?: 'unified' | 'homework' | 'exams' | 'generator' | 'monitoring' | 'documents';
  initialClassFilter?: string;
  // Exam handlers
  onCreateExam: (data: Omit<Examination, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateExam: (id: string, data: Partial<Examination>) => Promise<void>;
  onUpdateExamClassification?: (
    id: string,
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
  onDuplicateExam: (exam: Examination) => Promise<void>;
  onGenerateExam: (criteria: ExamGeneratorCriteria) => Promise<Examination>;
  onNavigateToGenerator?: () => void;
  // Homework handlers
  onCreateAssignment: (
    data: Omit<Assignment, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'submissionsCount'>
  ) => Promise<void>;
  onUpdateAssignment: (id: string, data: Partial<Assignment>) => Promise<void>;
  onUpdateAssignmentClassification?: (
    id: string,
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => Promise<void>;
  onDeleteAssignment: (id: string) => Promise<void>;
  // Document upload handlers
  onUploadProcessed: (
    docMeta: Omit<UploadedDocument, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>,
    questionsToSave: Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt'>[]
  ) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
  onRefreshData?: () => void | Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const AssignmentsExamsView: React.FC<AssignmentsExamsViewProps> = ({
  examinations,
  assignments,
  questions,
  subjects,
  topics,
  skills,
  classes,
  students,
  documents,
  teacherId,
  initialSubTab = 'unified',
  initialClassFilter = 'all',
  onCreateExam,
  onUpdateExam,
  onUpdateExamClassification,
  onDeleteExam,
  onDuplicateExam,
  onGenerateExam,
  onCreateAssignment,
  onUpdateAssignment,
  onUpdateAssignmentClassification,
  onDeleteAssignment,
  onUploadProcessed,
  onDeleteDocument,
  onRefreshData,
  showToast
}) => {
  const [subTab, setSubTab] = useState<'unified' | 'homework' | 'exams' | 'generator' | 'monitoring' | 'documents'>(
    initialSubTab
  );
  const [typeFilter, setTypeFilter] = useState<'all' | 'homework' | 'examination'>('all');
  const [classFilter, setClassFilter] = useState<string>(initialClassFilter);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<{
    id: string;
    title: string;
    type: 'homework' | 'examination';
  } | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [leaderboardExam, setLeaderboardExam] = useState<Examination | null>(null);
  const [classifyingItem, setClassifyingItem] = useState<{
    kind: 'homework' | 'examination';
    editable: ClassificationEditableItem;
  } | null>(null);

  const handleConfirmDeleteUnified = async () => {
    if (!confirmDeleteItem) return;
    setIsDeletingItem(true);
    try {
      if (confirmDeleteItem.type === 'homework') {
        await onDeleteAssignment(confirmDeleteItem.id);
      } else {
        await onDeleteExam(confirmDeleteItem.id);
      }
      setConfirmDeleteItem(null);
    } catch (_err) {
      // Toast handled in parent
    } finally {
      setIsDeletingItem(false);
    }
  };

  const [storageInfo, setStorageInfo] = useState<StorageUsageInfo | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageConfigStatus | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (initialClassFilter && initialClassFilter !== 'all') {
      setClassFilter(initialClassFilter);
    }
  }, [initialClassFilter]);

  const refreshStorageStats = async () => {
    try {
      const [usage, status] = await Promise.all([
        getStorageUsage(),
        getStorageProviderStatus()
      ]);
      setStorageInfo(usage);
      setStorageStatus(status);
    } catch (e) {
      console.warn('Could not load storage stats:', e);
    }
  };

  useEffect(() => {
    refreshStorageStats();
  }, [assignments.length, documents.length]);

  const activeExamsCount = examinations.filter(e => e.status === 'active' || e.status === 'published').length;
  const publishedHwCount = assignments.filter(a => a.status === 'published').length;

  // Unified items combining Homework (type: 'homework') and Examinations (type: 'examination')
  const unifiedItems = useMemo(() => {
    const hwItems = assignments
      .filter(a => a.status !== 'archived')
      .map(a => ({
        id: a.id,
        type: 'homework' as const,
        title: a.title,
        description: a.description,
        subjectId: a.subjectId,
        subjectName: subjects.find(s => s.id === a.subjectId)?.name || 'Môn học',
        classIds: a.classIds || (a.classId ? [a.classId] : []),
        deadline: a.deadline || a.dueDate || a.createdAt,
        durationMinutes: undefined as number | undefined,
        totalPoints: a.totalPoints || 10,
        status: a.status,
        submissionsCount: a.submissionsCount || 0,
        attachmentsCount: a.attachments?.length || 0,
        createdAt: a.createdAt
      }));

    const examItems = examinations.map(e => ({
      id: e.id,
      type: 'examination' as const,
      title: e.title,
      description: e.description || `${e.totalQuestions} câu hỏi`,
      subjectId: e.subjectId,
      subjectName: e.subjectName || subjects.find(s => s.id === e.subjectId)?.name || 'Môn học',
      classIds: e.classIds || (e.classId ? [e.classId] : []),
      deadline: e.deadline || e.startTime || e.createdAt,
      durationMinutes: e.durationMinutes,
      totalPoints: e.totalPoints || 10,
      status: e.status,
      submissionsCount: e.submissionsCount || 0,
      attachmentsCount: 0,
      createdAt: e.createdAt
    }));

    return [...hwItems, ...examItems]
      .filter(item => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        if (classFilter !== 'all' && !item.classIds.includes(classFilter)) return false;
        if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          if (
            !(item.title || '').toLowerCase().includes(q) &&
            !(item.description || '').toLowerCase().includes(q) &&
            !(item.subjectName || '').toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [assignments, examinations, subjects, typeFilter, classFilter, subjectFilter, searchQuery]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Unified Hub Top Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20 shrink-0">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Quản lý Bài tập & Bài thi (Assignments & Examinations)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Phân phối bài tập về nhà và đề thi trực tuyến theo lớp học, tự động đồng bộ tới học sinh đã được duyệt vào lớp.
              </p>
            </div>
          </div>

          {/* Sub-Navigation Pills */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl border border-slate-200/60">
            <button
              onClick={() => setSubTab('unified')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === 'unified'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Tất cả ({assignments.filter(a => a.status !== 'archived').length + examinations.length})</span>
            </button>

            <button
              onClick={() => setSubTab('homework')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === 'homework'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Bài tập (Homework)</span>
              {publishedHwCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-indigo-100 text-indigo-700 font-extrabold">
                  {publishedHwCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setSubTab('exams')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === 'exams'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span>Bài thi (Examination)</span>
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-blue-100 text-blue-700 font-extrabold">
                {examinations.length}
              </span>
            </button>

            <button
              onClick={() => setSubTab('generator')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === 'generator'
                  ? 'bg-white text-purple-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Sinh đề ma trận AI</span>
            </button>

            <button
              onClick={() => setSubTab('documents')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === 'documents'
                  ? 'bg-white text-emerald-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileUp className="w-4 h-4" />
              <span>Tải đề (PDF/Word)</span>
            </button>

            <button
              onClick={() => setSubTab('monitoring')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === 'monitoring'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Giám sát phòng thi</span>
              {activeExamsCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
              )}
            </button>
          </div>
        </div>

        {/* Supabase Storage Free Tier Usage Bar */}
        {storageInfo && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  storageInfo.isNearLimit
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {storageStatus?.configured ? (
                  <Cloud className="w-4 h-4" />
                ) : (
                  <HardDrive className="w-4 h-4" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    Kho lưu trữ đám mây (Supabase Free Tier 1 GB)
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      storageStatus?.configured
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {storageStatus?.configured
                      ? `Bucket: ${storageStatus.bucket}`
                      : 'Lưu trữ an toàn'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Đã dùng <strong>{storageInfo.usedMB} MB</strong> / {storageInfo.limitMB} MB ({storageInfo.percentUsed}%) •{' '}
                  {storageInfo.totalFiles} tệp đính kèm & bài nộp (Giới hạn 25MB/tệp)
                </p>
              </div>
            </div>

            <div className="w-full sm:w-56">
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
                <div
                  className={`h-full transition-all duration-500 ${
                    storageInfo.isNearLimit ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(2, Math.min(100, storageInfo.percentUsed))}%` }}
                />
              </div>
              {storageInfo.isNearLimit && (
                <p className="text-[10px] text-amber-700 font-semibold mt-1 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Sắp chạm ngưỡng 80% dung lượng miễn phí!
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* UNIFIED LIST VIEW (Homework + Examinations in one view) */}
      {subTab === 'unified' && (
        <div className="space-y-4">
          {/* Unified Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm bài tập hoặc bài thi theo tiêu đề, mô tả, môn học..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                {(
                  [
                    { id: 'all', label: 'Tất cả loại' },
                    { id: 'homework', label: 'Bài tập (Homework)' },
                    { id: 'examination', label: 'Bài thi (Examination)' }
                  ] as const
                ).map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTypeFilter(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      typeFilter === t.id
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <select
                value={classFilter}
                onChange={e => setClassFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50"
              >
                <option value="all">Tất cả lớp học</option>
                {classes.map(cls => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.code})
                  </option>
                ))}
              </select>

              <select
                value={subjectFilter}
                onChange={e => setSubjectFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50"
              >
                <option value="all">Tất cả môn học</option>
                {subjects.map(sub => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setSubTab('homework')}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
              >
                + Tạo Bài tập
              </button>
              <button
                onClick={() => setSubTab('exams')}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
              >
                + Tạo Bài thi
              </button>
            </div>
          </div>

          {unifiedItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-700 mb-1">
                Chưa có Bài tập hoặc Bài thi nào khớp với bộ lọc
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Bạn có thể tạo Bài tập về nhà hoặc Bài thi trực tuyến và gán cho một hoặc nhiều lớp học.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => setSubTab('homework')}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  Quản lý & Giao Bài tập
                </button>
                <button
                  onClick={() => setSubTab('exams')}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Quản lý & Tạo Bài thi
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {unifiedItems.map(item => {
                const assignedClassNames = classes
                  .filter(c => item.classIds.includes(c.id))
                  .map(c => c.name);
                return (
                  <div
                    key={`${item.type}_${item.id}`}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-blue-300 transition flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold ${
                              item.type === 'homework'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {item.type === 'homework' ? (
                              <>
                                <FileText className="w-3.5 h-3.5" />
                                <span>Bài tập (Homework)</span>
                              </>
                            ) : (
                              <>
                                <ClipboardList className="w-3.5 h-3.5" />
                                <span>Bài thi ({item.durationMinutes} phút)</span>
                              </>
                            )}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700">
                            {item.subjectName}
                          </span>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            item.status === 'published' || item.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : item.status === 'draft'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.status === 'published' || item.status === 'active'
                            ? 'Đã phát hành'
                            : item.status === 'draft'
                            ? 'Bản nháp'
                            : item.status}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                      {(() => {
                        const raw =
                          item.type === 'homework'
                            ? assignments.find(a => a.id === item.id)
                            : examinations.find(e => e.id === item.id);
                        if (!raw) return null;
                        const cat = resolvePracticeCategory(raw);
                        const meta = PRACTICE_CATEGORY_META[cat];
                        const chName = resolveChapterName(raw, topics);
                        const lsName = resolveLessonName(raw, skills);
                        return (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${meta.badgeClassName}`}>
                              {meta.shortLabel}
                            </span>
                            {raw.gradeLevel && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                                {raw.gradeLevel}
                              </span>
                            )}
                            {cat === 'classroom_topic' && chName && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80">
                                {chName}
                                {lsName ? ` • ${lsName}` : ''}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                      <p className="text-xs text-slate-500 line-clamp-2">
                        {item.description || 'Không có mô tả chi tiết.'}
                      </p>

                      {/* Assigned Classes */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>Lớp được giao:</span>
                        </span>
                        {assignedClassNames.length === 0 ? (
                          <span className="text-[11px] text-rose-600 font-semibold">
                            Chưa gán lớp học
                          </span>
                        ) : (
                          assignedClassNames.map((name, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold"
                            >
                              {name}
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Hạn:{' '}
                          {item.deadline
                            ? new Date(item.deadline).toLocaleDateString('vi-VN')
                            : 'Không giới hạn'}
                        </span>
                      </span>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.type === 'homework') {
                              const foundAsg = assignments.find(a => a.id === item.id);
                              if (foundAsg) {
                                setClassifyingItem({
                                  kind: 'homework',
                                  editable: {
                                    id: foundAsg.id,
                                    title: foundAsg.title,
                                    itemTypeLabel: 'Bài tập tải tệp',
                                    practiceCategory: foundAsg.practiceCategory,
                                    subjectId: foundAsg.subjectId,
                                    gradeLevel: foundAsg.gradeLevel,
                                    curriculumChapterId: foundAsg.curriculumChapterId,
                                    curriculumLessonId: foundAsg.curriculumLessonId
                                  }
                                });
                              }
                            } else {
                              const foundExam = examinations.find(e => e.id === item.id);
                              if (foundExam) {
                                setClassifyingItem({
                                  kind: 'examination',
                                  editable: {
                                    id: foundExam.id,
                                    title: foundExam.title,
                                    itemTypeLabel: foundExam.isHomeworkQuiz ? 'Bài tập Trắc nghiệm Online' : 'Bài thi Online',
                                    practiceCategory: foundExam.practiceCategory,
                                    subjectId: foundExam.subjectId,
                                    gradeLevel: foundExam.gradeLevel,
                                    curriculumChapterId: foundExam.curriculumChapterId,
                                    curriculumLessonId: foundExam.curriculumLessonId,
                                    examTemplateType: foundExam.examTemplateType,
                                    templateType: foundExam.templateType,
                                    isHomeworkQuiz: foundExam.isHomeworkQuiz
                                  }
                                });
                              }
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 font-bold transition cursor-pointer"
                          title="Chỉnh sửa phân loại & chương học"
                        >
                          <Tag className="w-3.5 h-3.5 text-teal-600" />
                          <span>Phân loại</span>
                        </button>
                        {item.type === 'examination' && (
                          <button
                            type="button"
                            onClick={() => {
                              const foundExam = examinations.find(e => e.id === item.id);
                              if (foundExam) setLeaderboardExam(foundExam);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition cursor-pointer"
                          >
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />
                            <span>Bảng xếp hạng</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSubTab(item.type === 'homework' ? 'homework' : 'exams')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600 font-bold transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Quản lý & Chấm bài</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteItem({
                              id: item.id,
                              title: item.title,
                              type: item.type
                            })
                          }
                          title={item.type === 'homework' ? 'Xóa bài tập' : 'Xóa kỳ thi'}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal for Unified Items */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {confirmDeleteItem.type === 'homework' ? 'Xác nhận xóa bài tập' : 'Xác nhận xóa kỳ thi'}
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              Bạn có chắc chắn muốn xóa {confirmDeleteItem.type === 'homework' ? 'bài tập' : 'kỳ thi'}{' '}
              <strong>"{confirmDeleteItem.title}"</strong>? Toàn bộ bài nộp và dữ liệu đính kèm liên quan cũng sẽ bị xóa.
            </p>
            <div className="flex items-center justify-end space-x-2">
              <button
                type="button"
                disabled={isDeletingItem}
                onClick={() => setConfirmDeleteItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeletingItem}
                onClick={handleConfirmDeleteUnified}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingItem ? 'Đang xóa...' : 'Xóa vĩnh viễn'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Views */}
      {subTab === 'homework' && (
        <HomeworkManagement
          teacherId={teacherId}
          classes={classes}
          subjects={subjects}
          students={students}
          examinations={examinations}
          bankQuestions={questions}
          topics={topics}
          skills={skills}
          onCreateExam={onCreateExam}
          onUpdateExam={onUpdateExam}
          onUpdateExamClassification={onUpdateExamClassification}
          onUpdateAssignmentClassification={onUpdateAssignmentClassification}
          onDeleteExam={onDeleteExam}
          showToast={showToast}
          onDataChanged={onRefreshData}
        />
      )}

      {(subTab === 'exams' || subTab === 'generator' || subTab === 'documents' || subTab === 'monitoring') && (
        <ExamManagement
          teacherId={teacherId}
          examinations={examinations}
          subjects={subjects}
          topics={topics}
          skills={skills}
          classes={classes}
          students={students}
          bankQuestions={questions}
          onCreateExam={onCreateExam}
          onUpdateExam={onUpdateExam}
          onUpdateExamClassification={onUpdateExamClassification}
          onDeleteExam={onDeleteExam}
          onDuplicateExam={onDuplicateExam}
          onGenerateExam={async criteria => {
            await onGenerateExam(criteria);
          }}
          onSeedSampleData={async () => {}}
          onDataChanged={onRefreshData}
          showToast={showToast}
        />
      )}

      {classifyingItem && (
        <ClassificationEditorModal
          isOpen={true}
          onClose={() => setClassifyingItem(null)}
          item={classifyingItem.editable}
          subjects={subjects}
          topics={topics}
          skills={skills}
          onSave={async (patch, clearedFields) => {
            if (classifyingItem.kind === 'homework') {
              if (onUpdateAssignmentClassification) {
                await onUpdateAssignmentClassification(classifyingItem.editable.id, patch, clearedFields);
              } else {
                await updateAssignmentClassification(classifyingItem.editable.id, patch, clearedFields);
                showToast('Đã cập nhật phân loại bài tập!', 'success');
              }
            } else {
              if (onUpdateExamClassification) {
                await onUpdateExamClassification(classifyingItem.editable.id, patch, clearedFields);
              } else {
                await updateExaminationClassification(classifyingItem.editable.id, patch, clearedFields);
                showToast('Đã cập nhật phân loại bài thi!', 'success');
              }
            }
            await onRefreshData?.();
          }}
        />
      )}

      {leaderboardExam && (
        <ExamLeaderboardModal
          isOpen={Boolean(leaderboardExam)}
          onClose={() => setLeaderboardExam(null)}
          exam={examinations.find(e => e.id === leaderboardExam.id) || leaderboardExam}
          currentUserId={teacherId}
          currentUserRole="teacher"
          students={students}
          classes={classes}
          onExamUpdated={updates => {
            onUpdateExam(leaderboardExam.id, updates);
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
};

export { AssignmentsExamsView };
export default AssignmentsExamsView;
