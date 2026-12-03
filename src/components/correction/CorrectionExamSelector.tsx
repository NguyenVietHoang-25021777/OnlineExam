import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  FileText,
  PenTool,
  RefreshCw,
  Search,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import type { Examination, PracticeCategory, Subject } from '../../types';
import type { ExamCorrectionWorkspace } from '../../types/correction';
import {
  fetchCorrectionSourceExaminations,
  fetchTeacherCorrectionWorkspaces,
} from '../../services/correctionService';
import {
  CorrectionSelectorLoader,
  WORKSPACE_PERMISSION_WARNING_GENERIC_MESSAGE,
  type CorrectionLoadErrorKind,
  type CorrectionSelectorLoadState,
} from '../../utils/correctionExamLoader';
import {
  PRACTICE_CATEGORY_META,
  resolvePracticeCategory,
} from '../../utils/practiceClassification';

interface CorrectionExamSelectorProps {
  subjects: Subject[];
  isAdmin: boolean;
  currentUid?: string | null;
  openingExamId: string | null;
  onSelectExam: (exam: Examination) => void;
}

type CategoryFilter = 'all' | PracticeCategory;

function getWorkspaceWarningTitle(kind: CorrectionLoadErrorKind): string {
  switch (kind) {
    case 'permission_denied':
      return 'Chưa có quyền truy cập dữ liệu không gian chữa đề';
    case 'unauthenticated':
      return 'Phiên đăng nhập chưa được xác thực cho không gian chữa đề';
    case 'network_or_unavailable':
      return 'Không thể kết nối tới dữ liệu không gian chữa đề';
    default:
      return 'Không thể tải trạng thái không gian chữa đề đã mở';
  }
}

function formatRelativeDate(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export const CorrectionExamSelector: React.FC<CorrectionExamSelectorProps> = ({
  subjects,
  isAdmin,
  currentUid,
  openingExamId,
  onSelectExam,
}) => {
  const loaderRef = useRef<CorrectionSelectorLoader | null>(null);
  if (!loaderRef.current) {
    loaderRef.current = new CorrectionSelectorLoader({
      fetchExaminations: () => fetchCorrectionSourceExaminations(isAdmin),
      fetchWorkspaces: () => fetchTeacherCorrectionWorkspaces(),
    });
  }

  const [loadState, setLoadState] = useState<CorrectionSelectorLoadState>(() =>
    loaderRef.current!.getState()
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  useEffect(() => {
    const loader = loaderRef.current!;
    const unsubscribe = loader.subscribe(setLoadState);
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const loader = loaderRef.current!;
    loader.updateDeps({
      fetchExaminations: () => fetchCorrectionSourceExaminations(isAdmin),
      fetchWorkspaces: () => fetchTeacherCorrectionWorkspaces(),
    });
    void loader.loadAll({ invalidateInFlight: true });
  }, [isAdmin, currentUid]);

  useEffect(() => {
    return () => {
      loaderRef.current?.dispose();
    };
  }, []);

  const examinations = loadState.examinations.data;
  const workspaces = loadState.workspaces.data;
  const examsLoading = loadState.examinations.loading;
  const examsError = loadState.examinations.error;
  const workspacesLoading = loadState.workspaces.loading;
  const workspacesError = loadState.workspaces.error;
  const isAnyLoading = examsLoading || workspacesLoading;

  const handleRefreshAll = () => {
    void loaderRef.current?.loadAll({ invalidateInFlight: false });
  };

  const handleRetryExams = () => {
    void loaderRef.current?.retryExaminations();
  };

  const handleRetryWorkspaces = () => {
    void loaderRef.current?.retryWorkspaces();
  };

  const workspaceByExamId = useMemo(() => {
    const map = new Map<string, ExamCorrectionWorkspace>();
    for (const ws of workspaces) {
      if (ws.examId && (ws.sessionKey === 'default' || !map.has(ws.examId))) {
        map.set(ws.examId, ws);
      }
    }
    return map;
  }, [workspaces]);

  const subjectOptions = useMemo(() => {
    const byId = new Map<string, string>();
    for (const s of subjects) {
      if (s.id) byId.set(s.id, s.name);
    }
    for (const ex of examinations) {
      if (ex.subjectId && !byId.has(ex.subjectId)) {
        byId.set(ex.subjectId, ex.subjectName || 'Môn học');
      }
    }
    return Array.from(byId.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [subjects, examinations]);

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return examinations.filter((exam) => {
      if (subjectFilter !== 'all' && exam.subjectId !== subjectFilter) {
        return false;
      }
      const category = resolvePracticeCategory(exam);
      if (categoryFilter !== 'all' && category !== categoryFilter) {
        return false;
      }
      if (q) {
        const subjectName =
          subjects.find((s) => s.id === exam.subjectId)?.name || exam.subjectName || '';
        const haystack = [
          exam.title || '',
          exam.description || '',
          subjectName,
          exam.curriculumChapterName || '',
          exam.curriculumLessonName || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [examinations, searchQuery, subjectFilter, categoryFilter, subjects]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || subjectFilter !== 'all' || categoryFilter !== 'all';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Editorial Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200/90">
        <div>
          <div className="flex items-center gap-2.5 text-slate-500 text-xs font-medium tracking-wide uppercase">
            <PenTool className="w-3.5 h-3.5 text-slate-600" />
            <span>Không gian chữa bài riêng tư của giáo viên</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            Chữa đề
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Chọn một đề thi đã có trong SmartExam để mở không gian chữa đề dạng trang giấy.
            Dữ liệu đề gốc và kết quả của học sinh luôn được giữ nguyên vẹn.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={isAnyLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isAnyLoading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </header>

      {/* Filter Bar */}
      <section
        aria-label="Bộ lọc đề thi"
        className="flex flex-col lg:flex-row lg:items-center gap-3"
      >
        {/* Search */}
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm đề thi theo tên, mô tả hoặc môn học..."
            className="w-full pl-10 pr-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition"
          />
        </div>

        {/* Subject filter */}
        <select
          aria-label="Lọc theo môn học"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 transition cursor-pointer lg:w-52"
        >
          <option value="all">Tất cả môn học</option>
          {subjectOptions.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </select>

        {/* Practice category segmented control */}
        <div
          role="group"
          aria-label="Phân loại đề thi"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 shrink-0"
        >
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'classroom_topic', label: 'Theo chương trình' },
              { id: 'thptqg', label: 'Luyện đề THPTQG' },
            ] as const
          ).map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Independent Examination-List Error State */}
      {examsError && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-red-200 bg-red-50/70 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-900">Không thể tải danh sách đề thi</p>
              <p className="text-xs text-red-700 mt-0.5">{examsError.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetryExams}
            disabled={examsLoading}
            className="px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-medium text-red-800 hover:bg-red-50 disabled:opacity-50 transition cursor-pointer shrink-0"
          >
            {examsLoading ? 'Đang thử lại...' : 'Thử lại danh sách đề'}
          </button>
        </div>
      )}

      {/* Independent Workspace Metadata Warning (never hides loaded examinations) */}
      {workspacesError && (
        <div
          role="status"
          className="p-4 rounded-xl border border-amber-200 bg-amber-50/80 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-950">
                {getWorkspaceWarningTitle(workspacesError.kind)}
              </p>
              <p className="text-xs text-amber-900/90 mt-0.5">
                {workspacesError.kind === 'permission_denied' &&
                (examsError !== null || !loadState.examinations.hasLoadedOnce)
                  ? WORKSPACE_PERMISSION_WARNING_GENERIC_MESSAGE
                  : workspacesError.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetryWorkspaces}
            disabled={workspacesLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-medium text-amber-900 hover:bg-amber-50 disabled:opacity-50 transition cursor-pointer shrink-0"
          >
            {workspacesLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{workspacesLoading ? 'Đang tải...' : 'Thử tải lại không gian'}</span>
          </button>
        </div>
      )}

      {/* Loading State (examinations only) */}
      {examsLoading && !loadState.examinations.hasLoadedOnce && (
        <div className="py-16 flex flex-col items-center justify-center text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          <p className="mt-3 text-sm">Đang tải danh sách đề thi...</p>
        </div>
      )}

      {/* Empty State */}
      {!examsLoading && !examsError && filteredExams.length === 0 && (
        <div className="py-16 px-6 rounded-xl border border-slate-200 bg-white text-center">
          <FileText className="w-8 h-8 text-slate-300 mx-auto" />
          <h2 className="mt-3 text-base font-medium text-slate-900">
            {hasActiveFilters ? 'Không tìm thấy đề thi phù hợp' : 'Chưa có đề thi nào để chữa'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            {hasActiveFilters
              ? 'Hãy thử thay đổi từ khóa tìm kiếm, môn học hoặc phân loại ôn luyện.'
              : 'Hãy tạo hoặc nhập đề thi trong mục Bài tập & Bài thi trước khi mở không gian Chữa đề.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSubjectFilter('all');
                setCategoryFilter('all');
              }}
              className="mt-4 px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      )}

      {/* Exam List (renders even if workspace metadata is loading or failed) */}
      {!examsError && (!examsLoading || loadState.examinations.hasLoadedOnce) && filteredExams.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-500 px-0.5">
            <span className="tabular-nums">
              Hiển thị {filteredExams.length} / {examinations.length} đề thi
            </span>
            {workspacesLoading ? (
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Đang kiểm tra không gian chữa đề...</span>
              </span>
            ) : workspaces.length > 0 ? (
              <span className="tabular-nums">
                {workspaces.length} không gian chữa đề đã mở
              </span>
            ) : null}
          </div>

          <div className="bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-200/80 overflow-hidden">
            {filteredExams.map((exam) => {
              const existingWorkspace = workspaceByExamId.get(exam.id);
              const questionCount = Array.isArray(exam.questions) ? exam.questions.length : 0;
              const stimulusCount = Array.isArray(exam.stimulusGroups)
                ? exam.stimulusGroups.length
                : 0;
              const subjectName =
                subjects.find((s) => s.id === exam.subjectId)?.name ||
                exam.subjectName ||
                'Môn học';
              const category = resolvePracticeCategory(exam);
              const categoryLabel = PRACTICE_CATEGORY_META[category].shortLabelVi;
              const isOpening = openingExamId === exam.id;
              const chapterDetail =
                category === 'classroom_topic' && exam.curriculumChapterName
                  ? exam.curriculumChapterName
                  : null;

              return (
                <div
                  key={exam.id}
                  className="p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                        {exam.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{subjectName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{questionCount} câu hỏi</span>
                      {stimulusCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <BookOpen className="w-3 h-3 text-slate-400" />
                            {stimulusCount} nhóm dữ kiện
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{categoryLabel}</span>
                      {chapterDetail && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-xs">{chapterDetail}</span>
                        </>
                      )}
                    </div>

                    {existingWorkspace && (
                      <p className="text-xs text-slate-500 tabular-nums">
                        Đã mở không gian chữa đề
                        {existingWorkspace.updatedAt
                          ? ` · Cập nhật ${formatRelativeDate(existingWorkspace.updatedAt)}`
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectExam(exam)}
                      disabled={openingExamId !== null}
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                        existingWorkspace
                          ? 'bg-slate-900 text-white hover:bg-slate-800'
                          : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-900 hover:text-white hover:border-slate-900'
                      }`}
                    >
                      {isOpening ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Đang mở...</span>
                        </>
                      ) : (
                        <>
                          <span>
                            {existingWorkspace ? 'Tiếp tục chữa đề' : 'Mở không gian Chữa đề'}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
