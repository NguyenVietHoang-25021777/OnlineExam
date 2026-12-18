import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  CheckCircle2,
  Send,
  FileText,
  Award,
  MessageSquare,
  Upload,
  Paperclip,
  Download,
  X,
  ClipboardList,
  Play,
  Layers,
  School,
  RefreshCw,
  History,
  Eye,
  FileDown
} from 'lucide-react';
import {
  Assignment,
  Examination,
  ExamAttempt,
  ExamLaunchMode,
  HomeworkSubmission,
  Subject,
  Topic,
  Skill,
  PracticeCategory,
  ClassRoom,
  Student,
  FileAttachment,
  StudentLearningItemStatus
} from '../../types';
import {
  PRACTICE_CATEGORY_META,
  getChaptersForSubject,
  resolveChapterName,
  resolveLessonName,
  resolvePracticeCategory
} from '../../utils/practiceClassification';
import {
  fetchHomeworkSubmissions,
  submitHomework,
  uploadFileToSupabaseStorage,
  downloadFileWithAuth
} from '../../services/dbService';
import {
  summarizeStudentExamAttempts,
  formatMaxAttemptsLabel
} from '../../utils/examAttempts';
import { ChapterFilterBar } from '../common/ChapterFilterBar';
import { ExamPaperReviewModal } from '../exams/ExamPaperReviewModal';
import { canStudentReviewOrExportExam } from '../../utils/examPaperExport';

interface StudentHomeworkViewProps {
  assignments: Assignment[];
  examinations?: Examination[];
  examAttempts?: ExamAttempt[];
  homeworkSubmissions?: HomeworkSubmission[];
  subjects: Subject[];
  topics?: Topic[];
  skills?: Skill[];
  classes: ClassRoom[];
  student: Student;
  approvedClassIds?: string[];
  onStartExam?: (exam: Examination, options?: { mode?: ExamLaunchMode; attemptId?: string }) => void;
  onRefresh?: () => void | Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_BADGES: Record<
  StudentLearningItemStatus,
  { label: string; enLabel: string; className: string }
> = {
  not_started: {
    label: 'Chưa làm',
    enLabel: 'Not started',
    className: 'bg-slate-100 text-slate-700 border border-slate-200'
  },
  in_progress: {
    label: 'Đang làm',
    enLabel: 'In progress',
    className: 'bg-amber-50 text-amber-700 border border-amber-200'
  },
  submitted: {
    label: 'Đã nộp',
    enLabel: 'Submitted',
    className: 'bg-blue-50 text-blue-700 border border-blue-200'
  },
  graded: {
    label: 'Đã chấm điểm',
    enLabel: 'Graded',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200'
  },
  overdue: {
    label: 'Quá hạn',
    enLabel: 'Overdue',
    className: 'bg-rose-50 text-rose-700 border border-rose-200'
  }
};

const StudentHomeworkView: React.FC<StudentHomeworkViewProps> = ({
  assignments,
  examinations = [],
  examAttempts = [],
  homeworkSubmissions = [],
  subjects,
  topics = [],
  skills = [],
  classes,
  student,
  approvedClassIds = [],
  onStartExam,
  onRefresh,
  showToast
}) => {
  const [submissionsMap, setSubmissionsMap] = useState<Record<string, HomeworkSubmission>>({});
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [answerContent, setAnswerContent] = useState('');
  const [studentAttachments, setStudentAttachments] = useState<FileAttachment[]>([]);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reviewPaperTarget, setReviewPaperTarget] = useState<{
    exam: Examination;
    attempt: ExamAttempt;
  } | null>(null);

  // Unified filters
  const [categoryTab, setCategoryTab] = useState<'all' | PracticeCategory>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'homework' | 'examination'>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentLearningItemStatus>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  // Canonical set of classes this student has been approved for
  const effectiveClassIds = useMemo(() => {
    const set = new Set<string>(approvedClassIds);
    (student.classIds || []).forEach(cid => set.add(cid));
    if (student.classId) set.add(student.classId);
    const stuIds = new Set<string>([student.id, ...(student.userId ? [student.userId] : [])].filter(Boolean));
    classes.forEach(c => {
      if (c.studentIds?.some(id => stuIds.has(id))) set.add(c.id);
    });
    return set;
  }, [approvedClassIds, student, classes]);

  const approvedClasses = useMemo(
    () => classes.filter(c => effectiveClassIds.has(c.id)),
    [classes, effectiveClassIds]
  );

  // Only show homework and examinations assigned to the student's approved classes (Requirement 1 & 3)
  const myAssignments = useMemo(() => {
    const stuIds = new Set<string>([student.id, ...(student.userId ? [student.userId] : [])].filter(Boolean));
    return assignments.filter(a => {
      if (a.status !== 'published' && a.status !== 'closed') return false;
      const itemClassIds = a.classIds || (a.classId ? [a.classId] : []);
      if (itemClassIds.length === 0) return false;
      if (!itemClassIds.some(cid => effectiveClassIds.has(cid))) return false;
      if (Array.isArray(a.studentIds) && a.studentIds.length > 0) {
        return a.studentIds.some(tid => stuIds.has(tid));
      }
      return true;
    });
  }, [assignments, effectiveClassIds, student.id, student.userId]);

  const myExaminations = useMemo(() => {
    return examinations.filter(e => {
      if (!['published', 'scheduled', 'active', 'completed'].includes(e.status)) return false;
      const itemClassIds = e.classIds || (e.classId ? [e.classId] : []);
      if (itemClassIds.length === 0) return false;
      return itemClassIds.some(cid => effectiveClassIds.has(cid));
    });
  }, [examinations, effectiveClassIds]);

  useEffect(() => {
    const loadSubs = async () => {
      const map: Record<string, HomeworkSubmission> = {};
      const stuIds = new Set<string>([student.id, ...(student.userId ? [student.userId] : [])].filter(Boolean));
      const putSub = (sub: HomeworkSubmission) => {
        if (!sub || !sub.assignmentId) return;
        const matchesMe =
          stuIds.has(sub.studentId) ||
          (sub.userId && stuIds.has(sub.userId)) ||
          (sub.studentUid && stuIds.has(sub.studentUid));
        if (!matchesMe) return;
        if (
          !map[sub.assignmentId] ||
          new Date(sub.submittedAt).getTime() >= new Date(map[sub.assignmentId].submittedAt).getTime()
        ) {
          map[sub.assignmentId] = sub;
        }
      };

      homeworkSubmissions.forEach(putSub);

      try {
        const allMySubs = await fetchHomeworkSubmissions(undefined, student.id);
        allMySubs.forEach(putSub);
        if (student.userId && student.userId !== student.id) {
          const uidSubs = await fetchHomeworkSubmissions(undefined, student.userId);
          uidSubs.forEach(putSub);
        }
      } catch {
        for (const asg of myAssignments) {
          const subs = await fetchHomeworkSubmissions(asg.id, student.id);
          if (subs.length > 0) putSub(subs[0]);
        }
      }
      setSubmissionsMap(map);
    };
    if (student.id) {
      loadSubs();
    }
  }, [myAssignments.length, student.id, student.userId, homeworkSubmissions]);

  // Unified learning items list (unfiltered by category/subject/chapter for accurate tab counts)
  const allUnifiedItems = useMemo(() => {
    const hwItems = myAssignments.map(asg => {
      const sub = submissionsMap[asg.id];
      const dueStr = asg.deadline || asg.dueDate;
      const dueMs = dueStr ? new Date(dueStr).getTime() : Infinity;

      let status: StudentLearningItemStatus = 'not_started';
      if (sub) {
        if (sub.status === 'graded' && typeof sub.grade === 'number') {
          status = 'graded';
        } else {
          status = 'submitted';
        }
      } else if (nowMs > dueMs || asg.status === 'closed') {
        status = 'overdue';
      }

      const itemClassIds = asg.classIds || (asg.classId ? [asg.classId] : []);
      const classNames = classes
        .filter(c => itemClassIds.includes(c.id))
        .map(c => c.name);

      return {
        id: asg.id,
        type: 'homework' as const,
        title: asg.title,
        description: asg.description,
        subjectId: asg.subjectId,
        subjectName: asg.subjectName || subjects.find(s => s.id === asg.subjectId)?.name || 'Môn học',
        practiceCategory: resolvePracticeCategory(asg),
        gradeLevel: asg.gradeLevel,
        chapterId: asg.curriculumChapterId,
        chapterName: resolveChapterName(asg, topics),
        lessonName: resolveLessonName(asg, skills),
        classIds: itemClassIds,
        classNames,
        assignedDate: asg.createdAt,
        deadline: asg.deadline || asg.dueDate || asg.createdAt,
        durationMinutes: undefined as number | undefined,
        totalPoints: asg.totalPoints || 10,
        attachments: asg.attachments || [],
        status,
        grade: sub?.status === 'graded' ? sub.grade : undefined,
        feedback: sub?.feedback,
        rawAssignment: asg,
        rawSubmission: sub,
        rawExam: undefined as Examination | undefined,
        rawAttempt: undefined as ExamAttempt | undefined
      };
    });

    const studentIdsSet = new Set([student.id, student.userId, (student as any).uid].filter(Boolean));
    const examItems = myExaminations.map(exm => {
      const matchingAttempts = examAttempts.filter(
        a =>
          a.examId === exm.id &&
          (studentIdsSet.has(a.studentId) || (a.studentUid && studentIdsSet.has(a.studentUid)))
      );
      const attemptSummary = summarizeStudentExamAttempts(exm, matchingAttempts, nowMs);
      const att = attemptSummary.inProgressAttempt || attemptSummary.officialAttempt || attemptSummary.latestAttempt || undefined;

      let status: StudentLearningItemStatus = 'not_started';
      if (attemptSummary.inProgressAttempt && attemptSummary.canResume) {
        status = 'in_progress';
      } else if (attemptSummary.completedCount > 0) {
        status = attemptSummary.officialScore !== null ? 'graded' : 'submitted';
      } else if (
        attemptSummary.blockedReasonCode === 'DEADLINE_PASSED' ||
        attemptSummary.blockedReasonCode === 'EXAM_CLOSED'
      ) {
        status = 'overdue';
      }

      const itemClassIds = exm.classIds || (exm.classId ? [exm.classId] : []);
      const classNames = classes
        .filter(c => itemClassIds.includes(c.id))
        .map(c => c.name);

      return {
        id: exm.id,
        type: 'examination' as const,
        title: exm.title,
        description: exm.description || `${exm.totalQuestions} câu hỏi • Làm bài trực tuyến`,
        subjectId: exm.subjectId,
        subjectName: exm.subjectName || subjects.find(s => s.id === exm.subjectId)?.name || 'Môn học',
        practiceCategory: resolvePracticeCategory(exm),
        gradeLevel: exm.gradeLevel,
        chapterId: exm.curriculumChapterId,
        chapterName: resolveChapterName(exm, topics),
        lessonName: resolveLessonName(exm, skills),
        classIds: itemClassIds,
        classNames,
        assignedDate: exm.createdAt,
        deadline: exm.deadline || exm.startTime || exm.createdAt,
        durationMinutes: exm.durationMinutes,
        totalPoints: exm.totalPoints || 10,
        attachments: [] as {
          name: string;
          url: string;
          type: string;
          size: number;
          fileId?: string;
          storagePath?: string;
        }[],
        status,
        grade: attemptSummary.officialScore !== null ? attemptSummary.officialScore : undefined,
        feedback: attemptSummary.officialAttempt?.feedback || attemptSummary.latestAttempt?.feedback,
        completedAttemptsCount: attemptSummary.completedCount,
        maxAttempts: attemptSummary.maxAttempts,
        isUnlimitedAttempts: attemptSummary.isUnlimited,
        canStartOrRetry: attemptSummary.canStartOrRetake,
        attemptSummary,
        rawAssignment: undefined as Assignment | undefined,
        rawSubmission: undefined as HomeworkSubmission | undefined,
        rawExam: exm,
        rawAttempt: att
      };
    });

    return [...hwItems, ...examItems].sort(
      (a, b) => new Date(b.assignedDate).getTime() - new Date(a.assignedDate).getTime()
    );
  }, [
    myAssignments,
    myExaminations,
    submissionsMap,
    examAttempts,
    student.id,
    student.userId,
    classes,
    subjects,
    topics,
    skills,
    nowMs
  ]);

  const categoryCounts = useMemo(() => {
    let classroom = 0;
    let thptqg = 0;
    for (const item of allUnifiedItems) {
      if (item.practiceCategory === 'thptqg') thptqg += 1;
      else classroom += 1;
    }
    return { all: allUnifiedItems.length, classroom_topic: classroom, thptqg };
  }, [allUnifiedItems]);

  const availableSubjects = useMemo(() => {
    const map = new Map<string, string>();
    allUnifiedItems.forEach(item => {
      if (item.subjectId) map.set(item.subjectId, item.subjectName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allUnifiedItems]);

  const availableChapters = useMemo(() => {
    const baseChapters =
      subjectFilter === 'all'
        ? [...topics].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        : getChaptersForSubject(topics, subjectFilter);
    const usedIds = new Set(
      allUnifiedItems
        .filter(item => subjectFilter === 'all' || item.subjectId === subjectFilter)
        .map(item => item.chapterId)
        .filter(Boolean) as string[]
    );
    return baseChapters.filter(ch => usedIds.has(ch.id));
  }, [topics, subjectFilter, allUnifiedItems]);

  const chapterItemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    for (const item of allUnifiedItems) {
      if (categoryTab !== 'all' && item.practiceCategory !== categoryTab) continue;
      if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) continue;
      if (typeFilter !== 'all' && item.type !== typeFilter) continue;
      if (classFilter !== 'all' && !item.classIds.includes(classFilter)) continue;
      if (statusFilter !== 'all' && item.status !== statusFilter) continue;
      total += 1;
      if (item.chapterId) {
        counts[item.chapterId] = (counts[item.chapterId] || 0) + 1;
      }
    }
    return { counts, total };
  }, [allUnifiedItems, categoryTab, subjectFilter, typeFilter, classFilter, statusFilter]);

  const unifiedLearningItems = useMemo(() => {
    return allUnifiedItems.filter(item => {
      if (categoryTab !== 'all' && item.practiceCategory !== categoryTab) return false;
      if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) return false;
      if (chapterFilter !== 'all' && item.chapterId !== chapterFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (classFilter !== 'all' && !item.classIds.includes(classFilter)) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      return true;
    });
  }, [allUnifiedItems, categoryTab, subjectFilter, chapterFilter, typeFilter, classFilter, statusFilter]);

  const groupedByChapter = useMemo(() => {
    if (categoryTab !== 'classroom_topic') return null;
    const groups = new Map<string, { key: string; subjectName: string; chapterLabel: string; items: typeof unifiedLearningItems }>();
    for (const item of unifiedLearningItems) {
      const chLabel = item.chapterName || 'Chưa gắn chương';
      const key = `${item.subjectId || 'unknown'}::${item.chapterId || 'unchaptered'}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(key, {
          key,
          subjectName: item.subjectName,
          chapterLabel: chLabel,
          items: [item]
        });
      }
    }
    return Array.from(groups.values());
  }, [categoryTab, unifiedLearningItems]);

  const handleOpenSubmit = (asg: Assignment) => {
    setSelectedAssignment(asg);
    const existing = submissionsMap[asg.id];
    setAnswerContent(existing?.content || '');
    setStudentAttachments(existing?.attachments || []);
  };

  const handleStudentFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !selectedAssignment) return;
    setIsUploadingFile(true);
    setUploadProgress(0);
    try {
      const uploadedList: FileAttachment[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const res = await uploadFileToSupabaseStorage(f, {
          purpose: 'submissions',
          uploaderId: student.id,
          uploaderRole: 'student',
          assignmentId: selectedAssignment.id,
          classId: selectedAssignment.classIds?.[0],
          onProgress: pct => setUploadProgress(pct)
        });
        uploadedList.push({
          name: res.name,
          url: res.fileUrl,
          type: res.type,
          size: res.size,
          fileId: res.fileId,
          storagePath: res.storagePath
        });
      }
      setStudentAttachments(prev => [...prev, ...uploadedList]);
      showToast(`Đã tải lên ${uploadedList.length} tệp bài làm thành công!`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi tải tệp bài làm lên máy chủ.', 'error');
    } finally {
      setIsUploadingFile(false);
      setUploadProgress(0);
      e.target.value = '';
    }
  };

  const removeStudentAttachment = (index: number) => {
    setStudentAttachments(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    if (!answerContent.trim() && studentAttachments.length === 0) {
      showToast('Vui lòng nhập nội dung bài làm hoặc đính kèm ít nhất 1 tệp bài làm.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const sub = await submitHomework({
        assignmentId: selectedAssignment.id,
        assignmentTitle: selectedAssignment.title,
        studentId: student.id,
        studentUid: student.userId || student.id,
        studentEmail: student.email || '',
        studentName: student.fullName,
        classId: selectedAssignment.classId || selectedAssignment.classIds?.[0] || '',
        teacherId: selectedAssignment.teacherId,
        content:
          answerContent.trim() ||
          `[Đã nộp ${studentAttachments.length} tệp đính kèm: ${studentAttachments.map(a => a.name).join(', ')}]`,
        attachments: studentAttachments,
        submittedAt: new Date().toISOString()
      });

      setSubmissionsMap(prev => ({ ...prev, [selectedAssignment.id]: sub }));
      showToast('Đã nộp bài tập thành công!', 'success');
      setSelectedAssignment(null);
      await onRefresh?.();
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi nộp bài tập.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">
              Bài tập & Bài thi (Assignments & Examinations)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tổng hợp toàn bộ bài tập về nhà và bài thi trực tuyến từ các lớp học bạn đã được phê duyệt tham gia ({approvedClasses.length} lớp).
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'homework', label: 'Bài tập' },
                { id: 'examination', label: 'Bài thi' }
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
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50"
          >
            <option value="all">Tất cả lớp đã tham gia</option>
            {approvedClasses.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-slate-50"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="not_started">Chưa làm (Not started)</option>
            <option value="in_progress">Đang làm (In progress)</option>
            <option value="submitted">Đã nộp (Submitted)</option>
            <option value="graded">Đã chấm điểm (Graded)</option>
            <option value="overdue">Quá hạn (Overdue)</option>
          </select>
        </div>
      </div>

      {/* Practice Category Navigation & Subject/Chapter Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `Tất cả (${categoryCounts.all})` },
                {
                  id: 'classroom_topic',
                  label: `${PRACTICE_CATEGORY_META.classroom_topic.label} (${categoryCounts.classroom_topic})`
                },
                {
                  id: 'thptqg',
                  label: `${PRACTICE_CATEGORY_META.thptqg.label} (${categoryCounts.thptqg})`
                }
              ] as const
            ).map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategoryTab(tab.id);
                  if (tab.id === 'thptqg') setChapterFilter('all');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  categoryTab === tab.id
                    ? tab.id === 'classroom_topic'
                      ? 'bg-teal-600 text-white shadow-sm'
                      : tab.id === 'thptqg'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {availableSubjects.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={subjectFilter}
                onChange={e => {
                  setSubjectFilter(e.target.value);
                  setChapterFilter('all');
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-slate-50"
              >
                <option value="all">Tất cả môn học</option>
                {availableSubjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {categoryTab !== 'thptqg' && availableChapters.length > 0 && (
          <ChapterFilterBar
            chapters={availableChapters}
            value={chapterFilter}
            onChange={setChapterFilter}
            chapterCounts={chapterItemCounts.counts}
            totalCount={chapterItemCounts.total}
            className="pt-3 border-t border-slate-100"
          />
        )}
      </div>

      {/* Items List */}
      {approvedClasses.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <School className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700 mb-1">
            Bạn chưa tham gia lớp học chính thức nào
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Hãy vào mục <strong>"Lớp học của tôi"</strong> và nhập mã lớp để tham gia. Sau khi được giáo viên duyệt, toàn bộ bài tập và bài thi của lớp sẽ hiển thị tại đây.
          </p>
        </div>
      ) : unifiedLearningItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">
            Không có Bài tập hoặc Bài thi nào trong danh mục này
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Hãy thử chuyển bộ lọc hoặc kiểm tra lại sau khi giáo viên phát hành bài mới.
          </p>
        </div>
      ) : groupedByChapter ? (
        <div className="space-y-6">
          {groupedByChapter.map(group => (
            <div key={group.key} className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-teal-50/80 border border-teal-200/80">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-600 text-white shrink-0">
                    {group.subjectName}
                  </span>
                  <h3 className="text-sm font-bold text-teal-950 truncate">{group.chapterLabel}</h3>
                </div>
                <span className="text-xs font-bold text-teal-700 shrink-0">
                  {group.items.length} bài
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {group.items.map(item => {
                  const badge = STATUS_BADGES[item.status];
                  return (
                    <div
                      key={`${item.type}_${item.id}`}
                      className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-blue-300 transition"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                                item.type === 'homework'
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              {item.type === 'homework' ? (
                                <>
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Bài tập</span>
                                </>
                              ) : (
                                <>
                                  <ClipboardList className="w-3.5 h-3.5" />
                                  <span>
                                    {item.rawExam?.isHomeworkQuiz
                                      ? `Bài tập Trắc nghiệm (${item.durationMinutes}p)`
                                      : `Bài thi (${item.durationMinutes}p)`}
                                  </span>
                                </>
                              )}
                            </span>
                            {item.gradeLevel && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                                {item.gradeLevel}
                              </span>
                            )}
                            {item.lessonName && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200/80">
                                {item.lessonName}
                              </span>
                            )}
                          </div>
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${badge.className}`}>
                            {badge.label}
                          </span>
                        </div>

                        <h4 className="text-base font-bold text-slate-800 mb-1">{item.title}</h4>
                        <p className="text-xs text-slate-600 whitespace-pre-line mb-3">{item.description}</p>

                        {typeof item.grade === 'number' && (
                          <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 mb-3 flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                              <Award className="w-4 h-4 text-emerald-600" />
                              Điểm:
                            </span>
                            <span className="text-sm font-black text-emerald-700">
                              {item.grade} / {item.totalPoints}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Hạn: {new Date(item.deadline).toLocaleString('vi-VN')}
                        </span>

                        {item.type === 'homework' && item.rawAssignment && (
                          <button
                            type="button"
                            onClick={() => handleOpenSubmit(item.rawAssignment!)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer flex items-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{item.rawSubmission ? 'Xem / Sửa bài nộp' : 'Làm & Nộp bài'}</span>
                          </button>
                        )}

                        {item.type === 'examination' && item.rawExam && 'attemptSummary' in item && item.attemptSummary && onStartExam && (
                          <div className="flex flex-wrap items-center gap-2">
                            {item.attemptSummary.completedCount > 0 && item.attemptSummary.officialAttempt && (
                              <button
                                type="button"
                                onClick={() =>
                                  onStartExam(item.rawExam!, {
                                    mode: 'view_result',
                                    attemptId: item.attemptSummary!.officialAttempt!.id
                                  })
                                }
                                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer flex items-center gap-1.5"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem kết quả</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!item.attemptSummary.canStartOrRetake}
                              onClick={() => {
                                if (item.attemptSummary!.canResume && item.attemptSummary!.inProgressAttempt) {
                                  onStartExam(item.rawExam!, {
                                    mode: 'resume_or_start',
                                    attemptId: item.attemptSummary!.inProgressAttempt!.id
                                  });
                                } else if (item.attemptSummary!.canRetake) {
                                  onStartExam(item.rawExam!, { mode: 'retake' });
                                } else {
                                  onStartExam(item.rawExam!, { mode: 'resume_or_start' });
                                }
                              }}
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                                item.attemptSummary.canStartOrRetake
                                  ? item.attemptSummary.canRetake
                                    ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                                    : 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {item.attemptSummary.canRetake ? (
                                <RefreshCw className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {item.attemptSummary.canResume
                                  ? `Tiếp tục lượt #${item.attemptSummary.inProgressAttempt?.attemptNumber || item.attemptSummary.totalAttemptsCount}`
                                  : item.attemptSummary.canRetake
                                  ? item.attemptSummary.isUnlimited
                                    ? `Làm lại (Lượt #${item.attemptSummary.totalAttemptsCount + 1})`
                                    : `Làm lại (${item.attemptSummary.completedCount}/${item.attemptSummary.maxAttempts})`
                                  : item.attemptSummary.completedCount > 0
                                  ? 'Đã hoàn thành'
                                  : item.status === 'overdue'
                                  ? 'Đã quá hạn'
                                  : 'Bắt đầu làm bài'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {unifiedLearningItems.map(item => {
            const badge = STATUS_BADGES[item.status];
            return (
              <div
                key={`${item.type}_${item.id}`}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-blue-300 transition"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                          item.type === 'homework'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {item.type === 'homework' ? (
                          <>
                            <FileText className="w-3.5 h-3.5" />
                            <span>Bài tập</span>
                          </>
                        ) : (
                          <>
                            <ClipboardList className="w-3.5 h-3.5" />
                            <span>
                              {item.rawExam?.isHomeworkQuiz
                                ? `Bài tập Trắc nghiệm (${item.durationMinutes}p)`
                                : `Bài thi (${item.durationMinutes}p)`}
                            </span>
                          </>
                        )}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {item.subjectName}
                      </span>
                      {item.classNames.map((cname, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-50/80 text-blue-700"
                        >
                          {cname}
                        </span>
                      ))}
                    </div>

                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-800 mb-1">{item.title}</h3>
                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        PRACTICE_CATEGORY_META[item.practiceCategory].badgeClassName
                      }`}
                    >
                      {PRACTICE_CATEGORY_META[item.practiceCategory].shortLabel}
                    </span>
                    {item.gradeLevel && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                        {item.gradeLevel}
                      </span>
                    )}
                    {item.practiceCategory === 'classroom_topic' && item.chapterName && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80">
                        {item.chapterName}
                        {item.lessonName ? ` • ${item.lessonName}` : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 whitespace-pre-line mb-3">{item.description}</p>

                  {/* Teacher Attachments */}
                  {item.attachments && item.attachments.length > 0 && (
                    <div className="mb-3 p-3 rounded-xl bg-blue-50/50 border border-blue-100 space-y-1.5">
                      <p className="text-[11px] font-bold text-blue-700 flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5" />
                        Tài liệu đề bài đính kèm ({item.attachments.length}):
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {item.attachments.map((att, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              downloadFileWithAuth({
                                fileId: att.fileId,
                                storagePath: att.storagePath,
                                url: att.url,
                                name: att.name
                              }).catch((err: any) =>
                                showToast(err.message || 'Không thể tải tệp', 'error')
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs font-semibold text-blue-700 hover:bg-blue-600 hover:text-white transition cursor-pointer shadow-xs"
                          >
                            <Download className="w-3 h-3" />
                            <span className="truncate max-w-[180px]">{att.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Grade & Feedback Display */}
                  {typeof item.grade === 'number' && (
                    <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 mb-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                          <Award className="w-4 h-4 text-emerald-600" />
                          {'attemptSummary' in item && item.attemptSummary
                            ? `Điểm chính thức (${item.attemptSummary.scoringPolicy === 'latest' ? 'Gần nhất' : 'Cao nhất'}):`
                            : 'Điểm đạt được:'}
                        </span>
                        <span className="text-base font-black text-emerald-700">
                          {item.grade} / {item.totalPoints} điểm
                        </span>
                      </div>
                      {'attemptSummary' in item && item.attemptSummary && item.attemptSummary.completedCount > 1 && (
                        <div className="text-[11px] text-emerald-800 flex flex-wrap items-center gap-x-3 gap-y-0.5 pt-1 border-t border-emerald-200/70">
                          <span>Cao nhất: <strong>{item.attemptSummary.highestScore} đ</strong></span>
                          <span>Gần nhất: <strong>{item.attemptSummary.latestScore} đ</strong></span>
                          <span>Trung bình: <strong>{item.attemptSummary.averageScore} đ</strong></span>
                        </div>
                      )}
                      {item.feedback && (
                        <p className="text-xs text-emerald-800 flex items-start gap-1.5 pt-1">
                          <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                          <span>
                            <strong>Nhận xét của GV:</strong> {item.feedback}
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Per-Attempt History List for Online Quizzes / Exams */}
                  {'attemptSummary' in item && item.attemptSummary && item.attemptSummary.attempts.length > 0 && item.rawExam && onStartExam && (
                    <div className="mb-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span className="font-bold flex items-center gap-1">
                          <History className="w-3.5 h-3.5 text-indigo-600" />
                          Lịch sử làm bài ({item.attemptSummary.attempts.length} lượt)
                        </span>
                        <span className="font-semibold text-indigo-700">
                          {formatMaxAttemptsLabel(item.rawExam)}
                        </span>
                      </div>
                      <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
                        {item.attemptSummary.attemptsNewestFirst.map(attItem => {
                          const isOff = attItem.id === item.attemptSummary!.officialAttemptId;
                          const isInProg = attItem.status === 'in_progress';
                          const ts = attItem.submitTime || attItem.submittedAt || attItem.startTime || attItem.createdAt;
                          return (
                            <div
                              key={attItem.id}
                              className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white border border-slate-200/70 text-[11px]"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-slate-800">Lượt #{attItem.attemptNumber || 1}</span>
                                {isOff && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                                    Chính thức
                                  </span>
                                )}
                                <span className="text-[10px] text-slate-400">
                                  {ts ? new Date(ts).toLocaleString('vi-VN') : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-bold text-indigo-700">
                                  {typeof attItem.score === 'number'
                                    ? `${attItem.score}/${attItem.maxScore || item.totalPoints}`
                                    : isInProg
                                    ? 'Đang làm'
                                    : '--'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onStartExam(item.rawExam!, {
                                      mode: isInProg ? 'resume_or_start' : 'view_result',
                                      attemptId: attItem.id
                                    })
                                  }
                                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>{isInProg ? 'Tiếp tục' : 'Xem'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-rose-500" />
                      <span>
                        Hạn nộp:{' '}
                        <strong className="text-slate-700">
                          {item.deadline
                            ? new Date(item.deadline).toLocaleString('vi-VN')
                            : 'Không giới hạn'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {item.type === 'homework' && item.rawAssignment && (
                    <button
                      onClick={() => handleOpenSubmit(item.rawAssignment!)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                        item.rawSubmission
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{item.rawSubmission ? 'Xem / Sửa bài nộp' : 'Làm & Nộp bài'}</span>
                    </button>
                  )}

                  {item.type === 'examination' && item.rawExam && 'attemptSummary' in item && item.attemptSummary && onStartExam && (
                    <div className="flex flex-wrap items-center gap-2">
                      {(item.attemptSummary.isUnlimited || item.attemptSummary.maxAttempts > 1) && (
                        <span className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-slate-100 text-slate-600">
                          {item.attemptSummary.isUnlimited
                            ? `Đã nộp: ${item.attemptSummary.completedCount} (Không giới hạn)`
                            : `Lượt: ${item.attemptSummary.completedCount}/${item.attemptSummary.maxAttempts}`}
                        </span>
                      )}
                      {item.attemptSummary.completedCount > 0 && item.attemptSummary.officialAttempt && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onStartExam(item.rawExam!, {
                                mode: 'view_result',
                                attemptId: item.attemptSummary!.officialAttempt!.id
                              })
                            }
                            className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Xem kết quả</span>
                          </button>
                          {canStudentReviewOrExportExam(item.rawExam, examAttempts).allowed && (
                            <button
                              type="button"
                              onClick={() =>
                                setReviewPaperTarget({
                                  exam: item.rawExam!,
                                  attempt: item.attemptSummary!.officialAttempt!
                                })
                              }
                              className="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition cursor-pointer flex items-center gap-1.5"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>Xem đề / PDF</span>
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        disabled={!item.attemptSummary.canStartOrRetake}
                        onClick={() => {
                          if (item.attemptSummary!.canResume && item.attemptSummary!.inProgressAttempt) {
                            onStartExam(item.rawExam!, {
                              mode: 'resume_or_start',
                              attemptId: item.attemptSummary!.inProgressAttempt!.id
                            });
                          } else if (item.attemptSummary!.canRetake) {
                            onStartExam(item.rawExam!, { mode: 'retake' });
                          } else {
                            onStartExam(item.rawExam!, { mode: 'resume_or_start' });
                          }
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                          item.attemptSummary.canStartOrRetake
                            ? item.attemptSummary.canRetake
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 cursor-pointer'
                              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 cursor-pointer'
                            : item.attemptSummary.completedCount > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {item.attemptSummary.canRetake ? (
                          <RefreshCw className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {item.attemptSummary.canResume
                            ? `Tiếp tục lượt #${item.attemptSummary.inProgressAttempt?.attemptNumber || item.attemptSummary.totalAttemptsCount}`
                            : item.attemptSummary.canRetake
                            ? item.attemptSummary.isUnlimited
                              ? `Làm lại (Lượt #${item.attemptSummary.totalAttemptsCount + 1})`
                              : `Làm lại (${item.attemptSummary.completedCount}/${item.attemptSummary.maxAttempts})`
                            : item.attemptSummary.completedCount > 0
                            ? item.attemptSummary.maxAttempts > 1
                              ? 'Hết lượt làm bài'
                              : 'Đã hoàn thành'
                            : item.status === 'overdue'
                            ? 'Đã quá hạn'
                            : 'Bắt đầu làm bài'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Homework Submission Modal */}
      {selectedAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 animate-fadeIn my-8">
            <h3 className="text-lg font-bold text-slate-900 mb-1">{selectedAssignment.title}</h3>
            <p className="text-xs text-slate-500 mb-4 whitespace-pre-line">
              {selectedAssignment.description}
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nội dung bài làm hoặc đường dẫn tài liệu *
                </label>
                <textarea
                  rows={5}
                  value={answerContent}
                  onChange={e => setAnswerContent(e.target.value)}
                  placeholder="Nhập lời giải chi tiết, ghi chú hoặc đính kèm tệp bài làm bên dưới..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Student File Attachment Section */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Đính kèm tệp bài làm (PDF, Word, Excel, Ảnh...)
                    </label>
                    <p className="text-[11px] text-slate-400">
                      Hỗ trợ tải lên nhiều tệp (tối đa 25MB/tệp)
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-400 text-xs font-bold text-blue-600 cursor-pointer shadow-xs transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {isUploadingFile ? `Đang tải (${uploadProgress}%)...` : 'Chọn tệp từ máy'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"
                      onChange={handleStudentFileUpload}
                      disabled={isUploadingFile}
                      className="hidden"
                    />
                  </label>
                </div>

                {isUploadingFile && (
                  <div className="w-full bg-blue-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-600 h-full transition-all duration-200"
                      style={{ width: `${Math.max(5, uploadProgress)}%` }}
                    />
                  </div>
                )}

                {studentAttachments.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {studentAttachments.map((att, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Paperclip className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <button
                            type="button"
                            onClick={() =>
                              downloadFileWithAuth({
                                fileId: att.fileId,
                                storagePath: att.storagePath,
                                url: att.url,
                                name: att.name
                              })
                            }
                            className="font-semibold text-slate-700 hover:text-blue-600 truncate cursor-pointer"
                          >
                            {att.name}
                          </button>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            ({((att.size || 0) / 1024).toFixed(1)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeStudentAttachment(index)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedAssignment(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingFile}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Đang gửi...' : 'Gửi bài nộp'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewPaperTarget && (
        <ExamPaperReviewModal
          isOpen={true}
          onClose={() => setReviewPaperTarget(null)}
          exam={reviewPaperTarget.exam}
          viewerRole="student"
          attempt={reviewPaperTarget.attempt}
          studentName={student.fullName}
          studentClassName={reviewPaperTarget.attempt.className}
          callerUid={student.userId || student.id}
        />
      )}
    </div>
  );
};

export { StudentHomeworkView };
export default StudentHomeworkView;
