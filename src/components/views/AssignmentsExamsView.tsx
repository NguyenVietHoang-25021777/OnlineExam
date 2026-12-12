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
  Cloud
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
import { ExamManagement, ExamManagementActionRequest } from '../exams/ExamManagement';
import { HomeworkManagement } from '../homework/HomeworkManagement';
import {
  ClassificationClearableField,
  ClassificationPatch
} from '../../utils/practiceClassification';
import {
  getStorageUsage,
  getStorageProviderStatus
} from '../../services/dbService';
import { isExamLiveForMonitoring } from '../../utils/examDeadline';

type InitialSubTabValue =
  | 'unified'
  | 'homework'
  | 'exams'
  | 'generator'
  | 'monitoring'
  | 'documents';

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
  initialSubTab?: InitialSubTabValue;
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

function resolvePrimaryTab(tab?: InitialSubTabValue): 'homework' | 'exams' {
  if (tab === 'exams' || tab === 'generator' || tab === 'monitoring' || tab === 'documents') {
    return 'exams';
  }
  return 'homework';
}

function resolveInitialExamAction(tab?: InitialSubTabValue): ExamManagementActionRequest['kind'] | null {
  if (tab === 'generator') return 'generator';
  if (tab === 'documents') return 'upload';
  if (tab === 'monitoring') return 'monitoring';
  return null;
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
  initialSubTab = 'homework',
  initialClassFilter = 'all',
  onCreateExam,
  onUpdateExam,
  onUpdateExamClassification,
  onDeleteExam,
  onDuplicateExam,
  onGenerateExam,
  onUpdateAssignmentClassification,
  onRefreshData,
  showToast
}) => {
  const [activeTab, setActiveTab] = useState<'homework' | 'exams'>(() =>
    resolvePrimaryTab(initialSubTab)
  );
  const [requestedExamAction, setRequestedExamAction] =
    useState<ExamManagementActionRequest | null>(() => {
      const initialKind = resolveInitialExamAction(initialSubTab);
      return initialKind ? { kind: initialKind, seq: 1 } : null;
    });

  const [storageInfo, setStorageInfo] = useState<StorageUsageInfo | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageConfigStatus | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setActiveTab(resolvePrimaryTab(initialSubTab));
    const nextAction = resolveInitialExamAction(initialSubTab);
    if (nextAction) {
      setRequestedExamAction(prev => ({ kind: nextAction, seq: (prev?.seq || 0) + 1 }));
    }
  }, [initialSubTab]);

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

  const activeExamsCount = useMemo(
    () => examinations.filter(e => isExamLiveForMonitoring(e, nowMs)).length,
    [examinations, nowMs]
  );

  const homeworkTotalCount = useMemo(() => {
    const fileHwCount = assignments.filter(a => a.status !== 'archived').length;
    const quizHwCount = examinations.filter(e => e.isHomeworkQuiz || e.type === 'homework').length;
    return fileHwCount + quizHwCount;
  }, [assignments, examinations]);

  const triggerExamTool = (kind: ExamManagementActionRequest['kind']) => {
    setActiveTab('exams');
    setRequestedExamAction(prev => ({ kind, seq: (prev?.seq || 0) + 1 }));
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header with Distinct Homework vs Examination Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                Quản lý Bài tập &amp; Bài thi
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tách biệt rõ khu vực quản lý Bài tập về nhà và Bài thi trực tuyến theo từng lớp học.
              </p>
            </div>
          </div>

          {/* Primary Switcher (Bài tập vs Bài thi) + Secondary Exam Tools */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="tablist"
              aria-label="Chọn khu vực Bài tập hoặc Bài thi"
              className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'homework'}
                onClick={() => setActiveTab('homework')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
                  activeTab === 'homework'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>Bài tập</span>
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    activeTab === 'homework' ? 'text-indigo-100' : 'text-slate-400'
                  }`}
                >
                  ({homeworkTotalCount})
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'exams'}
                onClick={() => setActiveTab('exams')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                  activeTab === 'exams'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>Bài thi</span>
                <span
                  className={`text-[11px] font-bold tabular-nums ${
                    activeTab === 'exams' ? 'text-blue-100' : 'text-slate-400'
                  }`}
                >
                  ({examinations.length})
                </span>
              </button>
            </div>

            <div className="hidden sm:block w-px h-7 bg-slate-200" aria-hidden="true" />

            {/* Quick Exam Tools */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerExamTool('generator')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                <span>Sinh đề ma trận AI</span>
              </button>

              <button
                type="button"
                onClick={() => triggerExamTool('upload')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Tải đề (PDF/Word)</span>
              </button>

              <button
                type="button"
                onClick={() => triggerExamTool('monitoring')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Activity className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Giám sát phòng thi</span>
                {activeExamsCount > 0 && (
                  <span className="text-[11px] font-bold text-rose-600 tabular-nums">
                    ({activeExamsCount})
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Supabase Storage Free Tier Usage Bar */}
        {storageInfo && (
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-700">
                    Kho lưu trữ đám mây (Supabase Free Tier 1 GB)
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {storageStatus?.configured
                      ? `Bucket: ${storageStatus.bucket}`
                      : 'Lưu trữ an toàn'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Đã dùng <strong>{storageInfo.usedMB} MB</strong> / {storageInfo.limitMB} MB ({storageInfo.percentUsed}%) ·{' '}
                  {storageInfo.totalFiles} tệp đính kèm &amp; bài nộp (Giới hạn 25MB/tệp)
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

      {/* Distinct Sub-Views: Homework OR Examinations */}
      {activeTab === 'homework' ? (
        <HomeworkManagement
          teacherId={teacherId}
          classes={classes}
          subjects={subjects}
          students={students}
          examinations={examinations}
          bankQuestions={questions}
          topics={topics}
          skills={skills}
          initialClassFilter={initialClassFilter}
          onCreateExam={onCreateExam}
          onUpdateExam={onUpdateExam}
          onUpdateExamClassification={onUpdateExamClassification}
          onUpdateAssignmentClassification={onUpdateAssignmentClassification}
          onDeleteExam={onDeleteExam}
          showToast={showToast}
          onDataChanged={onRefreshData}
        />
      ) : (
        <ExamManagement
          teacherId={teacherId}
          examinations={examinations}
          subjects={subjects}
          topics={topics}
          skills={skills}
          classes={classes}
          students={students}
          bankQuestions={questions}
          initialClassFilter={initialClassFilter}
          requestedAction={requestedExamAction}
          onCreateExam={onCreateExam}
          onUpdateExam={onUpdateExam}
          onUpdateExamClassification={onUpdateExamClassification}
          onDeleteExam={onDeleteExam}
          onDuplicateExam={onDuplicateExam}
          onGenerateExam={async criteria => {
            await onGenerateExam(criteria);
          }}
          onDataChanged={onRefreshData}
          showToast={showToast}
        />
      )}
    </div>
  );
};

export { AssignmentsExamsView };
export default AssignmentsExamsView;
