import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Edit3,
  FileText,
  Loader2,
  Lock,
  Megaphone,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Assignment,
  ClassAnnouncement,
  ClassAnnouncementAudienceType,
  ClassAnnouncementLinkedType,
  ClassAnnouncementPriority,
  ClassJoinRequest,
  ClassRoom,
  ExamAttempt,
  Examination,
  HomeworkSubmission,
  Student,
} from '../../types';
import {
  createClassAnnouncement,
  deleteClassAnnouncement,
  subscribeToClassAnnouncements,
  updateClassAnnouncement,
} from '../../services/dbService';
import {
  CLASS_ANNOUNCEMENT_LIMITS,
  getAnnouncementDueMeta,
} from '../../utils/classAnnouncements';
import { isExamHardClosedByDeadline } from '../../utils/examDeadline';
import { buildStudentIdentityAliases } from '../../utils/homeworkCompletionUtils';

interface ClassAnnouncementsBoardProps {
  mode: 'teacher' | 'student';
  classRoom: ClassRoom;
  authorName?: string;
  classStudents?: Student[];
  classJoinRequests?: ClassJoinRequest[];
  classAssignments?: Assignment[];
  classExaminations?: Examination[];
  homeworkSubmissions?: HomeworkSubmission[];
  examAttempts?: ExamAttempt[];
  studentUid?: string;
  onOpenAssignment?: (assignment: Assignment, existingSubmission?: HomeworkSubmission) => void;
  onStartExam?: (exam: Examination) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  composerTriggerKey?: number;
  preselectedStudentId?: string | null;
}

const PRIORITY_META: Record<
  ClassAnnouncementPriority,
  {
    label: string;
    badgeClass: string;
    cardClass: string;
    accentBarClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  important: {
    label: 'Quan trọng / Gấp',
    badgeClass: 'bg-rose-100 text-rose-700 border border-rose-200',
    cardClass: 'bg-rose-50/45 border-rose-200/90',
    accentBarClass: 'bg-rose-500',
    icon: AlertTriangle,
  },
  reminder: {
    label: 'Nhắc làm bài',
    badgeClass: 'bg-blue-100 text-blue-700 border border-blue-200',
    cardClass: 'bg-blue-50/40 border-blue-200/90',
    accentBarClass: 'bg-blue-600',
    icon: BellRing,
  },
  general: {
    label: 'Thông báo chung',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    cardClass: 'bg-white border-slate-200',
    accentBarClass: 'bg-slate-400',
    icon: Megaphone,
  },
};

const QUICK_REMINDER_TEMPLATES: Array<{
  label: string;
  title: string;
  content: string;
  priority: ClassAnnouncementPriority;
}> = [
  {
    label: 'Nhắc làm BTVN',
    title: 'Nhắc hoàn thành bài tập về nhà đúng hạn',
    content:
      'Các em vào làm và nộp đầy đủ bài tập được giao trước thời hạn. Chú ý trình bày rõ ràng các bước tính toán và kiểm tra kỹ đáp án trước khi nộp.',
    priority: 'reminder',
  },
  {
    label: 'Nhắc lịch kiểm tra',
    title: 'Thông báo lịch kiểm tra trực tuyến sắp tới',
    content:
      'Cả lớp ôn tập kỹ kiến thức trọng tâm trước khi vào làm bài kiểm tra. Chuẩn bị máy tính/mạng ổn định và không rời khỏi màn hình trong quá trình thi.',
    priority: 'important',
  },
  {
    label: 'Nhắc nộp bài riêng',
    title: 'Nhắc nhở bổ sung bài tập chưa hoàn thành',
    content:
      'Thầy/Cô nhận thấy em vẫn còn bài tập chưa nộp. Em tranh thủ hoàn thành và nộp sớm để kịp chấm và nhận xét nhé.',
    priority: 'reminder',
  },
];

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const ClassAnnouncementsBoard: React.FC<ClassAnnouncementsBoardProps> = ({
  mode,
  classRoom,
  authorName,
  classStudents = [],
  classJoinRequests = [],
  classAssignments = [],
  classExaminations = [],
  homeworkSubmissions = [],
  examAttempts = [],
  studentUid,
  onOpenAssignment,
  onStartExam,
  showToast,
  composerTriggerKey = 0,
  preselectedStudentId = null,
}) => {
  const [announcements, setAnnouncements] = useState<ClassAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Teacher composer state
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<ClassAnnouncementPriority>('reminder');
  const [isPinned, setIsPinned] = useState(true);
  const [audienceType, setAudienceType] = useState<ClassAnnouncementAudienceType>('all');
  const [selectedStudentRecordIds, setSelectedStudentRecordIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [linkedSelection, setLinkedSelection] = useState(''); // "assignment:<id>" | "examination:<id>" | ""
  const [dueAtLocal, setDueAtLocal] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Per-item busy & inline delete confirmation
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    setShowAll(false);
    setIsComposerOpen(false);
    setEditingId(null);
    setConfirmDeleteId(null);

    const unsubscribe = subscribeToClassAnnouncements(
      classRoom.id,
      items => {
        setAnnouncements(items);
        setLoading(false);
      },
      err => {
        setLoadError(err?.message || 'Không thể tải thông báo lớp học.');
        setLoading(false);
      },
      { role: mode }
    );

    return () => unsubscribe();
  }, [classRoom.id, mode]);

  // Precompute identity aliases per student in class so Auth UIDs are always included in targetStudentIds
  const studentAliasMap = useMemo(() => {
    const map = new Map<string, string[]>();
    classStudents.forEach(stu => {
      const { idSet } = buildStudentIdentityAliases(stu, classJoinRequests, classRoom.id);
      map.set(stu.id, Array.from(idSet));
    });
    return map;
  }, [classStudents, classJoinRequests, classRoom.id]);

  // Allow parent teacher button (or roster per-student quick remind button) to open composer
  useEffect(() => {
    if (mode !== 'teacher' || composerTriggerKey <= 0) return;
    resetComposer();
    if (preselectedStudentId && classStudents.some(s => s.id === preselectedStudentId)) {
      setAudienceType('specific');
      setSelectedStudentRecordIds([preselectedStudentId]);
    }
    setIsComposerOpen(true);
    setTimeout(() => {
      boardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      titleInputRef.current?.focus();
    }, 60);
  }, [composerTriggerKey, preselectedStudentId, mode]);

  const linkableAssignments = useMemo(
    () => classAssignments.filter(a => a.status !== 'archived'),
    [classAssignments]
  );

  const linkableExaminations = useMemo(
    () => classExaminations.filter(e => e.status !== 'draft'),
    [classExaminations]
  );

  const assignmentById = useMemo(() => {
    const map = new Map<string, Assignment>();
    classAssignments.forEach(a => map.set(a.id, a));
    return map;
  }, [classAssignments]);

  const examById = useMemo(() => {
    const map = new Map<string, Examination>();
    classExaminations.forEach(e => map.set(e.id, e));
    return map;
  }, [classExaminations]);

  const filteredClassStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return classStudents;
    return classStudents.filter(
      stu =>
        (stu.fullName || '').toLowerCase().includes(q) ||
        (stu.email || '').toLowerCase().includes(q) ||
        (stu.studentCode || '').toLowerCase().includes(q)
    );
  }, [classStudents, studentSearch]);

  const selectedStudentsList = useMemo(() => {
    const selectedSet = new Set(selectedStudentRecordIds);
    return classStudents.filter(stu => selectedSet.has(stu.id));
  }, [classStudents, selectedStudentRecordIds]);

  const resetComposer = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setPriority('reminder');
    setIsPinned(true);
    setAudienceType('all');
    setSelectedStudentRecordIds([]);
    setStudentSearch('');
    setLinkedSelection('');
    setDueAtLocal('');
    setFormError(null);
  };

  const handleOpenNewComposer = () => {
    resetComposer();
    setIsComposerOpen(true);
    setTimeout(() => titleInputRef.current?.focus(), 40);
  };

  const handleStartEdit = (ann: ClassAnnouncement) => {
    setEditingId(ann.id);
    setTitle(ann.title);
    setContent(ann.content);
    setPriority(ann.priority);
    setIsPinned(ann.isPinned);

    const annAudience: ClassAnnouncementAudienceType =
      ann.audienceType === 'specific' ? 'specific' : 'all';
    setAudienceType(annAudience);

    if (annAudience === 'specific' && Array.isArray(ann.targetStudentIds)) {
      const targetSet = new Set(ann.targetStudentIds);
      const matchedRecordIds = classStudents
        .filter(stu => {
          const aliases = studentAliasMap.get(stu.id) || [stu.id];
          return aliases.some(alias => targetSet.has(alias));
        })
        .map(stu => stu.id);
      setSelectedStudentRecordIds(matchedRecordIds);
    } else {
      setSelectedStudentRecordIds([]);
    }

    setStudentSearch('');
    setLinkedSelection(
      ann.linkedItemType && ann.linkedItemId
        ? `${ann.linkedItemType}:${ann.linkedItemId}`
        : ''
    );
    setDueAtLocal(toDatetimeLocalValue(ann.dueAt));
    setFormError(null);
    setIsComposerOpen(true);
    setTimeout(() => titleInputRef.current?.focus(), 40);
  };

  const handleToggleStudentSelection = (studentId: string) => {
    setSelectedStudentRecordIds(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleSelectLinkedTask = (val: string) => {
    setLinkedSelection(val);
    if (!val) return;
    const sepIdx = val.indexOf(':');
    if (sepIdx <= 0) return;
    const type = val.slice(0, sepIdx) as ClassAnnouncementLinkedType;
    const id = val.slice(sepIdx + 1);
    if (type === 'assignment') {
      const asg = assignmentById.get(id);
      if (asg) {
        if (!title.trim()) {
          setTitle(`Nhắc làm bài tập: ${asg.title}`);
        }
        if (!dueAtLocal && asg.dueDate) {
          setDueAtLocal(toDatetimeLocalValue(asg.dueDate));
        }
      }
    } else if (type === 'examination') {
      const exam = examById.get(id);
      if (exam) {
        if (!title.trim()) {
          setTitle(`Nhắc làm bài thi: ${exam.title}`);
        }
        if (!dueAtLocal && exam.endTime) {
          setDueAtLocal(toDatetimeLocalValue(exam.endTime));
        }
      }
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle) {
      setFormError('Vui lòng nhập tiêu đề thông báo.');
      return;
    }
    if (!cleanContent) {
      setFormError('Vui lòng nhập nội dung nhắc nhở hoặc hướng dẫn cho học sinh.');
      return;
    }

    let targetStudentIds: string[] | null = null;
    let targetStudentNames: string[] | null = null;

    if (audienceType === 'specific') {
      if (selectedStudentsList.length === 0) {
        setFormError('Vui lòng chọn ít nhất 1 học sinh để gửi thông báo riêng.');
        return;
      }
      const idSet = new Set<string>();
      const names: string[] = [];
      selectedStudentsList.forEach(stu => {
        const aliases = studentAliasMap.get(stu.id) || [stu.id];
        aliases.forEach(alias => idSet.add(alias));
        if (stu.fullName?.trim()) {
          names.push(stu.fullName.trim());
        }
      });
      targetStudentIds = Array.from(idSet);
      targetStudentNames = names;
    }

    let linkedItemType: ClassAnnouncementLinkedType | null = null;
    let linkedItemId: string | null = null;
    let linkedItemTitle: string | null = null;

    if (linkedSelection) {
      const sepIdx = linkedSelection.indexOf(':');
      if (sepIdx > 0) {
        const rawType = linkedSelection.slice(0, sepIdx) as ClassAnnouncementLinkedType;
        const rawId = linkedSelection.slice(sepIdx + 1);
        if (rawType === 'assignment') {
          const asg = assignmentById.get(rawId);
          linkedItemType = 'assignment';
          linkedItemId = rawId;
          linkedItemTitle = asg?.title || 'Bài tập về nhà';
        } else if (rawType === 'examination') {
          const exam = examById.get(rawId);
          linkedItemType = 'examination';
          linkedItemId = rawId;
          linkedItemTitle = exam?.title || 'Bài thi trực tuyến';
        }
      }
    }

    const dueAtIso = dueAtLocal ? new Date(dueAtLocal).toISOString() : null;

    setIsSaving(true);
    try {
      if (editingId) {
        await updateClassAnnouncement(editingId, {
          title: cleanTitle,
          content: cleanContent,
          priority,
          isPinned,
          audienceType,
          targetStudentIds,
          targetStudentNames,
          linkedItemType,
          linkedItemId,
          linkedItemTitle,
          dueAt: dueAtIso,
        });
        showToast?.('Đã cập nhật thông báo lớp học thành công.', 'success');
      } else {
        await createClassAnnouncement({
          classId: classRoom.id,
          className: classRoom.name,
          authorName: authorName || classRoom.teacherName || 'Giáo viên',
          title: cleanTitle,
          content: cleanContent,
          priority,
          isPinned,
          audienceType,
          targetStudentIds,
          targetStudentNames,
          linkedItemType,
          linkedItemId,
          linkedItemTitle,
          dueAt: dueAtIso,
        });
        showToast?.(
          audienceType === 'specific'
            ? `Đã gửi thông báo riêng cho ${selectedStudentsList.length} học sinh.`
            : 'Đã đăng thông báo cho toàn lớp học.',
          'success'
        );
      }
      resetComposer();
      setIsComposerOpen(false);
    } catch (err: any) {
      const msg = err?.message || 'Không thể lưu thông báo. Vui lòng thử lại.';
      setFormError(msg);
      showToast?.(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePin = async (ann: ClassAnnouncement) => {
    setBusyId(ann.id);
    try {
      const normalizedAudience = ann.audienceType === 'specific' ? 'specific' : 'all';
      await updateClassAnnouncement(ann.id, {
        isPinned: !ann.isPinned,
        audienceType: normalizedAudience,
        ...(normalizedAudience === 'specific'
          ? {
              targetStudentIds: ann.targetStudentIds || [],
              targetStudentNames: ann.targetStudentNames || [],
            }
          : {}),
      });
      showToast?.(
        ann.isPinned ? 'Đã bỏ ghim thông báo.' : 'Đã ghim thông báo lên đầu lớp học.',
        'info'
      );
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể cập nhật trạng thái ghim.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (announcementId: string) => {
    setBusyId(announcementId);
    try {
      await deleteClassAnnouncement(announcementId);
      setConfirmDeleteId(null);
      if (editingId === announcementId) {
        resetComposer();
        setIsComposerOpen(false);
      }
      showToast?.('Đã xóa thông báo khỏi lớp học.', 'success');
    } catch (err: any) {
      showToast?.(err?.message || 'Không thể xóa thông báo.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const pinnedCount = useMemo(
    () => announcements.filter(a => a.isPinned).length,
    [announcements]
  );

  const privateCount = useMemo(
    () => announcements.filter(a => a.audienceType === 'specific').length,
    [announcements]
  );

  const defaultVisibleCount = Math.max(2, pinnedCount);
  const visibleAnnouncements = showAll
    ? announcements
    : announcements.slice(0, defaultVisibleCount);
  const hiddenCount = Math.max(0, announcements.length - visibleAnnouncements.length);

  // For students: if loaded and 0 announcements, render a compact 1-line bar
  if (mode === 'student' && !loading && !loadError && announcements.length === 0) {
    return (
      <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-slate-500">
          <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-400 flex items-center justify-center shrink-0">
            <Megaphone className="w-3.5 h-3.5" />
          </div>
          <span>
            <strong className="text-slate-700 font-semibold">Thông báo lớp học:</strong>{' '}
            Hiện chưa có lời nhắc mới từ giáo viên. Khi có dặn dò chung hoặc nhắc riêng cho bạn, thông báo sẽ luôn hiển thị tại đây.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={boardRef}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-5 py-4 bg-gradient-to-r from-amber-50/80 via-blue-50/50 to-white border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                {mode === 'teacher'
                  ? 'Thông báo & Nhắc nhở lớp học'
                  : 'Thông báo & Nhắc nhở từ Giáo viên'}
              </h3>
              {announcements.length > 0 && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  {announcements.length} thông báo
                </span>
              )}
              {pinnedCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                  <Pin className="w-3 h-3" />
                  <span>{pinnedCount} đã ghim</span>
                </span>
              )}
              {privateCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
                  <UserCheck className="w-3 h-3" />
                  <span>
                    {mode === 'student'
                      ? `${privateCount} nhắc riêng cho bạn`
                      : `${privateCount} gửi riêng`}
                  </span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'teacher'
                ? 'Đăng thông báo chung cho cả lớp hoặc gửi nhắc nhở riêng từng học sinh — luôn hiển thị nổi bật ngay trong lớp học.'
                : 'Luôn theo dõi lời nhắc chung của lớp và lời nhắc riêng từ giáo viên để hoàn thành bài đúng hạn.'}
            </p>
          </div>
        </div>

        {mode === 'teacher' && (
          <div className="flex items-center gap-2 shrink-0">
            {isComposerOpen ? (
              <button
                type="button"
                onClick={() => {
                  resetComposer();
                  setIsComposerOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Đóng khung soạn</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenNewComposer}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tạo thông báo / Nhắc làm bài</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Teacher Inline Composer */}
      {mode === 'teacher' && isComposerOpen && (
        <form
          onSubmit={handleSubmitForm}
          className="p-5 bg-slate-50/70 border-b border-slate-200/80 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {editingId ? 'Chỉnh sửa thông báo lớp học' : 'Soạn thông báo / Lời nhắc mới'}
            </h4>
            {!editingId && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 font-medium">Mẫu nhanh:</span>
                {QUICK_REMINDER_TEMPLATES.map(tpl => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setTitle(tpl.title);
                      setContent(tpl.content);
                      setPriority(tpl.priority);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[11px] font-semibold text-slate-700 hover:text-blue-700 transition cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Recipient Audience Scope Selector: Whole Class vs Specific Students */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-700">
              Đối tượng nhận thông báo
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAudienceType('all')}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                  audienceType === 'all'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">Toàn bộ lớp học</div>
                    <div
                      className={`text-[11px] ${
                        audienceType === 'all' ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      Tất cả {classStudents.length} học sinh trong lớp đều xem được
                    </div>
                  </div>
                </div>
                {audienceType === 'all' && <Check className="w-4 h-4 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setAudienceType('specific')}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                  audienceType === 'specific'
                    ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <div>
                    <div className="text-xs font-bold">
                      Báo riêng từng học sinh
                      {selectedStudentsList.length > 0 && (
                        <span
                          className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            audienceType === 'specific'
                              ? 'bg-white/20 text-white'
                              : 'bg-violet-100 text-violet-700'
                          }`}
                        >
                          {selectedStudentsList.length} đã chọn
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-[11px] ${
                        audienceType === 'specific' ? 'text-violet-100' : 'text-slate-400'
                      }`}
                    >
                      Chỉ những học sinh được chọn mới nhìn thấy thông báo này
                    </div>
                  </div>
                </div>
                {audienceType === 'specific' && <Check className="w-4 h-4 shrink-0" />}
              </button>
            </div>

            {/* Specific Student Multi-Select Picker */}
            {audienceType === 'specific' && (
              <div className="p-3.5 rounded-xl bg-white border border-violet-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={e => setStudentSearch(e.target.value)}
                      placeholder="Tìm học sinh theo họ tên, email hoặc mã số..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] shrink-0">
                    <span className="font-bold text-violet-700">
                      Đã chọn: {selectedStudentsList.length}/{classStudents.length} HS
                    </span>
                    {classStudents.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedStudentRecordIds(classStudents.map(s => s.id))}
                          className="px-2 py-1 rounded-md bg-violet-50 hover:bg-violet-100 text-violet-700 font-semibold transition cursor-pointer"
                        >
                          Chọn tất cả
                        </button>
                        {selectedStudentRecordIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedStudentRecordIds([])}
                            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold transition cursor-pointer"
                          >
                            Bỏ chọn
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Selected Students Summary Chips */}
                {selectedStudentsList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStudentsList.map(stu => (
                      <span
                        key={stu.id}
                        className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-lg bg-violet-50 text-violet-800 border border-violet-200 text-[11px] font-semibold"
                      >
                        <span>{stu.fullName}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleStudentSelection(stu.id)}
                          className="p-0.5 rounded hover:bg-violet-200/70 text-violet-600 cursor-pointer"
                          title="Bỏ chọn học sinh này"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Student Checklist Grid */}
                {classStudents.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-3">
                    Lớp học hiện chưa có học sinh nào để chọn gửi thông báo riêng.
                  </p>
                ) : filteredClassStudents.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-3">
                    Không tìm thấy học sinh phù hợp với từ khóa "{studentSearch}".
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto pr-1">
                    {filteredClassStudents.map(stu => {
                      const checked = selectedStudentRecordIds.includes(stu.id);
                      return (
                        <button
                          key={stu.id}
                          type="button"
                          onClick={() => handleToggleStudentSelection(stu.id)}
                          className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition cursor-pointer ${
                            checked
                              ? 'bg-violet-50 border-violet-400 text-violet-950'
                              : 'bg-slate-50/60 border-slate-200/80 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition ${
                              checked
                                ? 'bg-violet-600 border-violet-600 text-white'
                                : 'bg-white border-slate-300'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold truncate">{stu.fullName}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {stu.email || stu.studentCode || 'Học sinh lớp'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Priority selector & Linked Task */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Phân loại thông báo
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['reminder', 'important', 'general'] as ClassAnnouncementPriority[]).map(p => {
                  const meta = PRIORITY_META[p];
                  const Icon = meta.icon;
                  const active = priority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        active
                          ? p === 'important'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : p === 'reminder'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-800 text-white border-slate-800 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Gắn kèm Bài tập / Bài thi của lớp (để học sinh bấm làm ngay)
              </label>
              <select
                value={linkedSelection}
                onChange={e => handleSelectLinkedTask(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Không gắn kèm bài cụ thể --</option>
                {linkableAssignments.length > 0 && (
                  <optgroup label={`Bài tập về nhà (${linkableAssignments.length})`}>
                    {linkableAssignments.map(asg => (
                      <option key={`assignment:${asg.id}`} value={`assignment:${asg.id}`}>
                        [Bài tập] {asg.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                {linkableExaminations.length > 0 && (
                  <optgroup label={`Bài thi trực tuyến (${linkableExaminations.length})`}>
                    {linkableExaminations.map(exam => (
                      <option key={`examination:${exam.id}`} value={`examination:${exam.id}`}>
                        [Bài thi] {exam.title}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          {/* Title & Deadline */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Tiêu đề thông báo <span className="text-rose-500">*</span>
              </label>
              <input
                ref={titleInputRef}
                type="text"
                maxLength={CLASS_ANNOUNCEMENT_LIMITS.titleMax}
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="VD: Nhắc hoàn thành Đề ôn tập Chương 1 trước 21h tối Thứ 6"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Mốc hạn nhắc nhở (tùy chọn)
              </label>
              <input
                type="datetime-local"
                value={dueAtLocal}
                onChange={e => setDueAtLocal(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Content */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700">
                Nội dung dặn dò / hướng dẫn học sinh làm theo <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {content.length}/{CLASS_ANNOUNCEMENT_LIMITS.contentMax}
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={CLASS_ANNOUNCEMENT_LIMITS.contentMax}
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="Nhập hướng dẫn cụ thể các bước học sinh cần làm, yêu cầu trình bày, lưu ý khi làm bài..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
            />
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Footer Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={e => setIsPinned(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <Pin className="w-3.5 h-3.5 text-amber-600" />
              <span>Ghim lên vị trí đầu tiên trong lớp học</span>
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  resetComposer();
                  setIsComposerOpen(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl disabled:opacity-60 text-white text-xs font-bold shadow-sm transition cursor-pointer ${
                  audienceType === 'specific'
                    ? 'bg-violet-600 hover:bg-violet-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {editingId
                    ? 'Lưu thay đổi'
                    : audienceType === 'specific'
                    ? `Gửi riêng (${selectedStudentsList.length} HS)`
                    : 'Đăng thông báo toàn lớp'}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Body: Loading / Error / Empty / List */}
      <div className="p-4 sm:p-5 space-y-3">
        {loading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>Đang tải thông báo lớp học...</span>
          </div>
        ) : loadError ? (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        ) : announcements.length === 0 ? (
          <div className="py-6 px-4 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60">
            <BellRing className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">
              Chưa có thông báo nào cho lớp {classRoom.name}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 max-w-md mx-auto">
              Hãy tạo thông báo chung cho cả lớp hoặc nhắc riêng từng học sinh — nội dung sẽ luôn hiển thị nổi bật khi học sinh mở lớp học này.
            </p>
          </div>
        ) : (
          <>
            {visibleAnnouncements.map(ann => {
              const meta = PRIORITY_META[ann.priority] || PRIORITY_META.reminder;
              const PriorityIcon = meta.icon;
              const dueMeta = getAnnouncementDueMeta(ann.dueAt, nowMs);
              const isPrivate = ann.audienceType === 'specific';
              const recipientNames = ann.targetStudentNames || [];

              const linkedAssignment =
                ann.linkedItemType === 'assignment' && ann.linkedItemId
                  ? assignmentById.get(ann.linkedItemId)
                  : undefined;
              const linkedExam =
                ann.linkedItemType === 'examination' && ann.linkedItemId
                  ? examById.get(ann.linkedItemId)
                  : undefined;

              const existingHwSubmission =
                mode === 'student' && linkedAssignment && studentUid
                  ? homeworkSubmissions.find(
                      s =>
                        s.assignmentId === linkedAssignment.id &&
                        (s.studentUid === studentUid || s.studentId === studentUid)
                    )
                  : undefined;

              const linkedExamCompletedAttempt =
                mode === 'student' && linkedExam && studentUid
                  ? examAttempts.find(
                      a =>
                        a.examId === linkedExam.id &&
                        (a.studentUid === studentUid || a.studentId === studentUid) &&
                        (a.status === 'submitted' || a.status === 'graded' || a.status === 'timeout')
                    )
                  : undefined;

              const isLinkedExamExpired = linkedExam
                ? isExamHardClosedByDeadline(linkedExam, nowMs)
                : false;

              return (
                <div
                  key={ann.id}
                  className={`relative rounded-xl border overflow-hidden transition ${
                    isPrivate
                      ? 'bg-violet-50/45 border-violet-200/90'
                      : meta.cardClass
                  }`}
                >
                  {/* Left accent strip */}
                  <div
                    className={`absolute left-0 top-0 bottom-0 w-1 ${
                      isPrivate ? 'bg-violet-600' : meta.accentBarClass
                    }`}
                  />

                  <div className="pl-4 pr-4 py-3.5 space-y-2.5">
                    {/* Top row: badges & teacher controls */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ann.isPinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <Pin className="w-3 h-3" />
                            <span>Ghim</span>
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          <PriorityIcon className="w-3 h-3" />
                          <span>{meta.label}</span>
                        </span>

                        {/* Audience indicator badge */}
                        {isPrivate ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-violet-100 text-violet-800 border border-violet-200"
                            title={
                              mode === 'teacher' && recipientNames.length > 0
                                ? `Học sinh nhận: ${recipientNames.join(', ')}`
                                : 'Thông báo riêng tư'
                            }
                          >
                            <Lock className="w-3 h-3" />
                            <span>
                              {mode === 'student'
                                ? 'Nhắc riêng cho bạn'
                                : recipientNames.length > 0
                                ? `Gửi riêng (${recipientNames.length} HS): ${
                                    recipientNames.slice(0, 2).join(', ')
                                  }${recipientNames.length > 2 ? ` +${recipientNames.length - 2}` : ''}`
                                : 'Gửi riêng học sinh'}
                            </span>
                          </span>
                        ) : (
                          mode === 'teacher' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white/80 text-slate-600 border border-slate-200">
                              <Users className="w-3 h-3" />
                              <span>Toàn lớp</span>
                            </span>
                          )
                        )}

                        {dueMeta && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                              dueMeta.state === 'overdue'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : dueMeta.state === 'urgent'
                                ? 'bg-amber-50 text-amber-800 border-amber-300'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            <CalendarClock className="w-3 h-3" />
                            <span>
                              Hạn: {dueMeta.formattedDate} ({dueMeta.label})
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Teacher Quick Controls */}
                      {mode === 'teacher' && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === ann.id}
                            onClick={() => handleTogglePin(ann)}
                            title={ann.isPinned ? 'Bỏ ghim thông báo' : 'Ghim lên đầu lớp'}
                            className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                              ann.isPinned
                                ? 'bg-amber-100/80 text-amber-800 hover:bg-amber-200/80'
                                : 'text-slate-500 hover:bg-white hover:text-amber-700'
                            }`}
                          >
                            {ann.isPinned ? (
                              <PinOff className="w-3.5 h-3.5" />
                            ) : (
                              <Pin className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === ann.id}
                            onClick={() => handleStartEdit(ann)}
                            title="Chỉnh sửa thông báo"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-blue-600 transition cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === ann.id ? (
                            <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                              <span className="text-[11px] font-bold text-rose-700">Xóa?</span>
                              <button
                                type="button"
                                disabled={busyId === ann.id}
                                onClick={() => handleDelete(ann.id)}
                                className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                              >
                                Có
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-0.5 rounded bg-white hover:bg-slate-100 text-slate-600 text-[10px] font-bold cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === ann.id}
                              onClick={() => setConfirmDeleteId(ann.id)}
                              title="Xóa thông báo"
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Title & Message Content */}
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{ann.title}</h4>
                      <p className="text-xs sm:text-[13px] text-slate-700 mt-1 whitespace-pre-line leading-relaxed">
                        {ann.content}
                      </p>
                    </div>

                    {/* Linked Homework / Exam Action Strip */}
                    {ann.linkedItemType && ann.linkedItemId && (
                      <div className="pt-1">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-white/90 border border-slate-200/90">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                ann.linkedItemType === 'assignment'
                                  ? 'bg-indigo-50 text-indigo-600'
                                  : 'bg-blue-50 text-blue-600'
                              }`}
                            >
                              {ann.linkedItemType === 'assignment' ? (
                                <FileText className="w-3.5 h-3.5" />
                              ) : (
                                <ClipboardList className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                                {ann.linkedItemType === 'assignment'
                                  ? 'Bài tập được nhắc nhở'
                                  : 'Bài thi được nhắc nhở'}
                              </span>
                              <span className="text-xs font-bold text-slate-800 truncate block">
                                {linkedAssignment?.title ||
                                  linkedExam?.title ||
                                  ann.linkedItemTitle ||
                                  'Bài học đính kèm'}
                              </span>
                            </div>
                          </div>

                          {mode === 'student' && linkedAssignment && onOpenAssignment && (
                            <div className="flex items-center gap-2 shrink-0">
                              {existingHwSubmission && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Đã nộp</span>
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenAssignment(linkedAssignment, existingHwSubmission)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
                              >
                                <span>{existingHwSubmission ? 'Xem / Nộp lại' : 'Mở bài tập'}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {mode === 'student' && linkedExam && onStartExam && (
                            <div className="flex items-center gap-2 shrink-0">
                              {linkedExamCompletedAttempt && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Đã làm</span>
                                </span>
                              )}
                              {isLinkedExamExpired ? (
                                <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                                  Đã hết hạn làm bài
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onStartExam(linkedExam)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
                                >
                                  <span>{linkedExamCompletedAttempt ? 'Mở bài thi' : 'Làm bài thi ngay'}</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Meta Footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-0.5">
                      <span>
                        Đăng bởi{' '}
                        <strong className="text-slate-600 font-semibold">
                          {ann.authorName || 'Giáo viên'}
                        </strong>
                      </span>
                      <span>
                        {new Date(ann.createdAt).toLocaleString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {ann.updatedAt && ann.updatedAt !== ann.createdAt ? ' (đã chỉnh sửa)' : ''}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

            {(hiddenCount > 0 || (showAll && announcements.length > defaultVisibleCount)) && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAll(prev => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  {showAll ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      <span>Thu gọn bớt thông báo</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      <span>Xem thêm {hiddenCount} thông báo khác</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
