import React, { useState, useMemo } from 'react';
import {
  Layers,
  Sparkles,
  Plus,
  Clock,
  Award,
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  Copy,
  Edit2,
  Trash2,
  Eye,
  Archive,
  Play,
  RotateCcw,
  Sliders,
  ShieldAlert,
  UploadCloud,
  Trophy,
  Tag
} from 'lucide-react';
import {
  Examination,
  PracticeCategory,
  Subject,
  Topic,
  Skill,
  ClassRoom,
  Question,
  ExamGeneratorCriteria,
  Student
} from '../../types';
import {
  ClassificationClearableField,
  ClassificationPatch,
  PRACTICE_CATEGORY_META,
  getChaptersForSubject,
  resolveChapterName,
  resolveLessonName,
  resolvePracticeCategory
} from '../../utils/practiceClassification';
import { updateExaminationClassification } from '../../services/dbService';
import { ExamGeneratorModal } from './ExamGeneratorModal';
import { ExamEditorModal } from './ExamEditorModal';
import { ExamMonitorDashboard } from './ExamMonitorDashboard';
import { ExamDocumentUploadModal } from './ExamDocumentUploadModal';
import { ExamLeaderboardModal } from './ExamLeaderboardModal';
import { ClassificationEditorModal } from '../common/ClassificationEditorModal';

interface ExamManagementProps {
  teacherId: string;
  examinations: Examination[];
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  classes: ClassRoom[];
  students: Student[];
  bankQuestions: Question[];
  onCreateExam: (data: any) => Promise<void>;
  onUpdateExam: (id: string, updates: any) => Promise<void>;
  onUpdateExamClassification?: (
    id: string,
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
  onDuplicateExam: (original: Examination) => Promise<void>;
  onGenerateExam: (criteria: ExamGeneratorCriteria) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  onStartDocToExamReview?: (data: any) => void;
  isGenerating?: boolean;
  isSeeding?: boolean;
  onDataChanged?: () => void | Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ExamManagement: React.FC<ExamManagementProps> = ({
  teacherId,
  examinations,
  subjects,
  topics,
  skills,
  classes,
  students,
  bankQuestions,
  onCreateExam,
  onUpdateExam,
  onUpdateExamClassification,
  onDeleteExam,
  onDuplicateExam,
  onGenerateExam,
  onSeedSampleData,
  onStartDocToExamReview,
  isGenerating = false,
  isSeeding = false,
  onDataChanged,
  showToast
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<'all' | PracticeCategory>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [filterChapter, setFilterChapter] = useState<string>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Modals state
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isUploadExamModalOpen, setIsUploadExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Examination | null>(null);
  const [monitoringExam, setMonitoringExam] = useState<Examination | null>(null);
  const [leaderboardExam, setLeaderboardExam] = useState<Examination | null>(null);
  const [classifyingExam, setClassifyingExam] = useState<Examination | null>(null);
  const [confirmDeleteExam, setConfirmDeleteExam] = useState<Examination | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteExam) return;
    setIsDeleting(true);
    try {
      await onDeleteExam(confirmDeleteExam.id);
      setConfirmDeleteExam(null);
    } catch (_err) {
      // Error toast handled in parent
    } finally {
      setIsDeleting(false);
    }
  };

  // Statistics
  const stats = useMemo(() => {
    const active = examinations.filter(e => e.status === 'active').length;
    const scheduled = examinations.filter(e => e.status === 'scheduled').length;
    const drafts = examinations.filter(e => e.status === 'draft').length;
    const total = examinations.length;
    return { active, scheduled, drafts, total };
  }, [examinations]);

  const availableFilterChapters = useMemo(
    () => getChaptersForSubject(topics, filterSubject === 'all' ? undefined : filterSubject),
    [topics, filterSubject]
  );

  // Filtered exams
  const filteredExams = useMemo(() => {
    return examinations.filter(e => {
      const cat = resolvePracticeCategory(e);
      if (filterCategory !== 'all' && cat !== filterCategory) return false;
      if (filterSubject !== 'all' && e.subjectId !== filterSubject) return false;
      if (filterChapter !== 'all' && e.curriculumChapterId !== filterChapter) return false;
      if (filterClass !== 'all' && !(e.classIds || []).includes(filterClass)) return false;
      if (filterStatus !== 'all' && e.status !== filterStatus) return false;
      if (searchTerm) {
        const chapterLabel = resolveChapterName(e, topics) || '';
        const text = (e.title + ' ' + (e.description || '') + ' ' + chapterLabel).toLowerCase();
        if (!text.includes(searchTerm.toLowerCase())) return false;
      }
      return true;
    });
  }, [examinations, filterCategory, filterSubject, filterChapter, filterClass, filterStatus, searchTerm, topics]);

  // Handlers
  const handleOpenCreateManual = () => {
    setEditingExam(null);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (exam: Examination) => {
    setEditingExam(exam);
    setIsEditorOpen(true);
  };

  const handleSaveExam = async (data: any) => {
    if (editingExam) {
      await onUpdateExam(editingExam.id, data);
      setIsEditorOpen(false);
      showToast('Đã cập nhật kỳ thi.');
    } else {
      await onCreateExam(data);
      setIsEditorOpen(false);
      showToast('Đã tạo kỳ thi mới thành công!');
    }
  };

  const handleToggleStatus = async (exam: Examination) => {
    const nextStatus = exam.status === 'active' ? 'archived' : 'active';
    await onUpdateExam(exam.id, { status: nextStatus });
    showToast(`Đã chuyển trạng thái kỳ thi sang "${nextStatus === 'active' ? 'Đang diễn ra' : 'Lưu trữ'}"`);
  };

  // If in Live Monitoring mode, render the dedicated dashboard
  if (monitoringExam) {
    return (
      <ExamMonitorDashboard
        exam={monitoringExam}
        students={students}
        teacherId={teacherId}
        onBack={() => {
          setMonitoringExam(null);
          onDataChanged?.();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6 text-indigo-600" />
            <span>Quản Lý Kỳ Thi & Đề Kiểm Tra</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Thiết lập đề thi từ ngân hàng câu hỏi, ma trận độ khó, giám sát trực tiếp thí sinh
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {examinations.length === 0 && (
            <button
              onClick={onSeedSampleData}
              disabled={isSeeding}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors flex items-center gap-1.5"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
              <span>Nạp đề & bài tập mẫu</span>
            </button>
          )}

          <button
            onClick={handleOpenCreateManual}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-xs flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4 text-slate-500" />
            <span>Tạo thủ công</span>
          </button>

          <button
            onClick={() => setIsUploadExamModalOpen(true)}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center gap-2 transition-all"
          >
            <UploadCloud className="w-4 h-4 text-emerald-100" />
            <span>Tạo đề từ tệp tài liệu (AI)</span>
          </button>

          <button
            onClick={() => setIsGeneratorOpen(true)}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-2 transition-all"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Tạo đề tự động (Ma trận)</span>
          </button>
        </div>
      </div>

      {/* Stats Counter Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Tổng số kỳ thi</span>
          <div className="text-2xl font-bold text-slate-900 mt-1">{stats.total}</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Đang diễn ra</span>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stats.active}</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Lên lịch sẵn</span>
          <div className="text-2xl font-bold text-blue-600 mt-1">{stats.scheduled}</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Bản nháp</span>
          <div className="text-2xl font-bold text-amber-600 mt-1">{stats.drafts}</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên bài kiểm tra, đề thi..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={filterCategory}
            onChange={e => {
              const next = e.target.value as 'all' | PracticeCategory;
              setFilterCategory(next);
              if (next === 'thptqg') setFilterChapter('all');
            }}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
          >
            <option value="all">Tất cả phân loại</option>
            <option value="classroom_topic">Ôn tập chuyên đề trên lớp</option>
            <option value="thptqg">Luyện đề THPTQG</option>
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

          {filterCategory !== 'thptqg' && availableFilterChapters.length > 0 && (
            <select
              value={filterChapter}
              onChange={e => setFilterChapter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white max-w-[200px]"
            >
              <option value="all">Tất cả chương học</option>
              {availableFilterChapters.map(ch => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          )}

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
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">🟢 Đang diễn ra</option>
            <option value="scheduled">🔵 Lên lịch</option>
            <option value="draft">🟡 Bản nháp</option>
            <option value="archived">⚪ Lưu trữ</option>
          </select>
        </div>
      </div>

      {/* Exam Cards Grid */}
      {filteredExams.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
          <Layers className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">Chưa có kỳ thi nào phù hợp</p>
          <p className="text-xs text-slate-400 mt-1">
            Bấm &quot;Tạo đề tự động (Ma trận)&quot; hoặc &quot;Tạo thủ công&quot; để thiết lập kỳ thi đầu tiên.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredExams.map(exam => {
            const isActive = exam.status === 'active';
            const isDraft = exam.status === 'draft';
            const isArchived = exam.status === 'archived';
            const category = resolvePracticeCategory(exam);
            const catMeta = PRACTICE_CATEGORY_META[category];
            const chapterName = resolveChapterName(exam, topics);
            const lessonName = resolveLessonName(exam, skills);

            return (
              <div
                key={exam.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${catMeta.badgeClassName}`}>
                        {catMeta.shortLabel}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700">
                        {exam.subjectName}
                      </span>
                      {chapterName && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 truncate max-w-[180px]" title={lessonName ? `${chapterName} · ${lessonName}` : chapterName}>
                          {chapterName}{lessonName ? ` · ${lessonName}` : ''}
                        </span>
                      )}
                      {(exam.examTemplateType === 'standard_10pt' || exam.templateType === 'standard_10pt') && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">
                          Chuẩn 10 điểm (28 câu)
                        </span>
                      )}
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isActive
                          ? 'bg-emerald-100 text-emerald-700'
                          : isDraft
                          ? 'bg-amber-100 text-amber-700'
                          : isArchived
                          ? 'bg-slate-100 text-slate-500'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {isActive
                        ? 'Đang diễn ra'
                        : isDraft
                        ? 'Bản nháp'
                        : isArchived
                        ? 'Lưu trữ'
                        : 'Lên lịch'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 line-clamp-2">{exam.title}</h3>

                  <p className="text-xs text-slate-500 line-clamp-2">
                    {exam.description || 'Kỳ thi trực tuyến có giám sát liêm chính học thuật.'}
                  </p>

                  <div className="pt-2 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Clock className="w-3.5 h-3.5 text-slate-400" /> Thời lượng:
                      </span>
                      <strong className="text-slate-800">{exam.durationMinutes} phút</strong>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Award className="w-3.5 h-3.5 text-slate-400" /> Thang điểm:
                      </span>
                      <strong className="text-slate-800">{exam.totalPoints} đ</strong>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Layers className="w-3.5 h-3.5 text-slate-400" /> Số câu hỏi:
                      </span>
                      <strong className="text-indigo-600 font-bold">
                        {exam.totalQuestions || exam.questions?.length || 0} câu (Snapshot)
                      </strong>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Users className="w-3.5 h-3.5 text-slate-400" /> Lớp tham gia:
                      </span>
                      <span className="text-slate-700 font-medium truncate max-w-[140px]">
                        {exam.classNames?.join(', ') || 'Tất cả lớp'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {/* Exam Leaderboard Button */}
                    <button
                      type="button"
                      onClick={() => setLeaderboardExam(exam)}
                      className="py-2 px-2.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-600" />
                      <span>Bảng xếp hạng</span>
                    </button>

                    {/* Live Proctoring Button */}
                    <button
                      type="button"
                      onClick={() => setMonitoringExam(exam)}
                      className="py-2 px-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Giám sát thi</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-slate-400 pt-1">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setClassifyingExam(exam)}
                        className="px-2 py-1 text-[11px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        title="Chỉnh sửa phân loại & chương học"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>Phân loại</span>
                      </button>

                      <button
                        onClick={() => handleOpenEdit(exam)}
                        className="p-1.5 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Chỉnh sửa kỳ thi"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => onDuplicateExam(exam)}
                        className="p-1.5 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Nhân bản kỳ thi"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleToggleStatus(exam)}
                        className="p-1.5 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                        title={isActive ? 'Lưu trữ' : 'Kích hoạt lại'}
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteExam(exam)}
                      className="p-1.5 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Xóa kỳ thi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Exam Confirmation Modal */}
      {confirmDeleteExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Xác nhận xóa kỳ thi</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              Bạn có chắc chắn muốn xóa kỳ thi <strong>"{confirmDeleteExam.title}"</strong>? Các dữ liệu bài làm và kết quả liên quan đến kỳ thi này cũng sẽ bị xóa.
            </p>
            <div className="flex items-center justify-end space-x-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteExam(null)}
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

      {/* Generator Modal */}
      {isGeneratorOpen && (
        <ExamGeneratorModal
          isOpen={isGeneratorOpen}
          onClose={() => setIsGeneratorOpen(false)}
          subjects={subjects}
          topics={topics}
          skills={skills}
          classes={classes}
          bankQuestions={bankQuestions}
          onGenerate={async criteria => {
            await onGenerateExam(criteria);
            setIsGeneratorOpen(false);
          }}
          isGenerating={isGenerating}
        />
      )}

      {/* Manual Editor Modal */}
      {isEditorOpen && (
        <ExamEditorModal
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          exam={editingExam}
          subjects={subjects}
          topics={topics}
          skills={skills}
          classes={classes}
          bankQuestions={bankQuestions}
          onSave={handleSaveExam}
        />
      )}

      {/* Document to Exam AI Upload Modal */}
      {isUploadExamModalOpen && (
        <ExamDocumentUploadModal
          isOpen={isUploadExamModalOpen}
          onClose={() => setIsUploadExamModalOpen(false)}
          subjects={subjects}
          teacherId={teacherId}
          onExtractionComplete={data => {
            if (onStartDocToExamReview) {
              onStartDocToExamReview(data);
            }
          }}
          showToast={showToast}
        />
      )}

      {/* Exam Leaderboard Modal */}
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
      {/* Exam Classification Editor Modal (Partial metadata-only update) */}
      {classifyingExam && (
        <ClassificationEditorModal
          isOpen={true}
          onClose={() => setClassifyingExam(null)}
          item={{
            id: classifyingExam.id,
            title: classifyingExam.title,
            itemTypeLabel: classifyingExam.isHomeworkQuiz ? 'Bài tập Trắc nghiệm Online' : 'Bài thi Online',
            practiceCategory: classifyingExam.practiceCategory,
            subjectId: classifyingExam.subjectId,
            gradeLevel: classifyingExam.gradeLevel,
            curriculumChapterId: classifyingExam.curriculumChapterId,
            curriculumLessonId: classifyingExam.curriculumLessonId,
            examTemplateType: classifyingExam.examTemplateType,
            templateType: classifyingExam.templateType,
            isHomeworkQuiz: classifyingExam.isHomeworkQuiz
          }}
          subjects={subjects}
          topics={topics}
          skills={skills}
          onSave={async (patch, clearedFields) => {
            if (onUpdateExamClassification) {
              await onUpdateExamClassification(classifyingExam.id, patch, clearedFields);
            } else {
              await updateExaminationClassification(classifyingExam.id, patch, clearedFields);
              showToast('Đã cập nhật phân loại và chương học cho kỳ thi!');
            }
          }}
        />
      )}
    </div>
  );
};
