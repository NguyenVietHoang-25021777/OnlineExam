import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  Play,
  Award,
  Calendar,
  BookOpen,
  FileText,
  MessageSquare,
  Trophy,
  Lock,
  RefreshCw,
  History,
  Eye,
  PenTool,
  FileDown
} from 'lucide-react';
import {
  Examination,
  ExamAttempt,
  ExamLaunchMode,
  Assignment,
  HomeworkSubmission,
  Student,
  Subject,
  Topic,
  Skill,
  PracticeCategory
} from '../../types';
import {
  PRACTICE_CATEGORY_META,
  getChaptersForSubject,
  resolveChapterName,
  resolveLessonName,
  resolvePracticeCategory
} from '../../utils/practiceClassification';
import { ExamLeaderboardModal } from '../exams/ExamLeaderboardModal';
import {
  computeExamLeaderboard,
  resolveLeaderboardVisibilityStatus,
  formatCompletionTime
} from '../../utils/leaderboardUtils';
import {
  summarizeStudentExamAttempts,
  formatMaxAttemptsLabel
} from '../../utils/examAttempts';
import { ChapterFilterBar } from '../common/ChapterFilterBar';
import { ExamPaperReviewModal } from '../exams/ExamPaperReviewModal';
import { canStudentReviewOrExportExam } from '../../utils/examPaperExport';

interface StudentExamsViewProps {
  examinations: Examination[];
  attempts: ExamAttempt[];
  assignments?: Assignment[];
  homeworkSubmissions?: HomeworkSubmission[];
  subjects?: Subject[];
  topics?: Topic[];
  skills?: Skill[];
  approvedClassIds?: string[];
  student: Student;
  onStartExam: (exam: Examination, options?: { mode?: ExamLaunchMode; attemptId?: string }) => void;
  onOpenCorrection?: (exam: Examination) => void;
}

const StudentExamsView: React.FC<StudentExamsViewProps> = ({
  examinations,
  attempts,
  assignments = [],
  homeworkSubmissions = [],
  subjects = [],
  topics = [],
  skills = [],
  approvedClassIds = [],
  student,
  onStartExam,
  onOpenCorrection
}) => {
  const [selectedLeaderboardExam, setSelectedLeaderboardExam] = useState<Examination | null>(null);
  const [reviewPaperTarget, setReviewPaperTarget] = useState<{
    exam: Examination;
    attempt: ExamAttempt;
  } | null>(null);
  const [categoryTab, setCategoryTab] = useState<'all' | PracticeCategory>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const effectiveClassIds = useMemo(() => {
    const set = new Set<string>(approvedClassIds);
    (student.classIds || []).forEach(cid => set.add(cid));
    if (student.classId) set.add(student.classId);
    return set;
  }, [approvedClassIds, student]);

  // Filter exams strictly by student's approved classes
  const myExams = useMemo(() => {
    return examinations.filter(e => {
      if (!['published', 'scheduled', 'active', 'completed'].includes(e.status)) return false;
      const cIds = e.classIds || (e.classId ? [e.classId] : []);
      return cIds.some(cid => effectiveClassIds.has(cid));
    });
  }, [examinations, effectiveClassIds]);

  const myAttempts = useMemo(() => {
    const stuIds = new Set([student.id, student.userId, (student as any).uid].filter(Boolean));
    return attempts.filter(
      a => stuIds.has(a.studentId) || (a.studentUid && stuIds.has(a.studentUid))
    );
  }, [attempts, student]);

  const myHomeworkSubmissions = useMemo(() => {
    const stuIds = new Set([student.id, student.userId, (student as any).uid].filter(Boolean));
    return homeworkSubmissions.filter(
      s =>
        stuIds.has(s.studentId) ||
        (s.studentUid && stuIds.has(s.studentUid)) ||
        (s.userId && stuIds.has(s.userId))
    );
  }, [homeworkSubmissions, student]);

  const examCategoryCounts = useMemo(() => {
    let classroom = 0;
    let thptqg = 0;
    for (const ex of myExams) {
      if (resolvePracticeCategory(ex) === 'thptqg') thptqg += 1;
      else classroom += 1;
    }
    return { all: myExams.length, classroom_topic: classroom, thptqg };
  }, [myExams]);

  const availableSubjects = useMemo(() => {
    const map = new Map<string, string>();
    myExams.forEach(ex => {
      if (ex.subjectId) {
        const name = ex.subjectName || subjects.find(s => s.id === ex.subjectId)?.name || 'Môn học';
        map.set(ex.subjectId, name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [myExams, subjects]);

  const availableChapters = useMemo(() => {
    const baseChapters =
      subjectFilter === 'all'
        ? [...topics].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        : getChaptersForSubject(topics, subjectFilter);
    const usedIds = new Set(
      myExams
        .filter(ex => subjectFilter === 'all' || ex.subjectId === subjectFilter)
        .map(ex => ex.curriculumChapterId)
        .filter(Boolean) as string[]
    );
    return baseChapters.filter(ch => usedIds.has(ch.id));
  }, [topics, subjectFilter, myExams]);

  const chapterExamCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    for (const ex of myExams) {
      const cat = resolvePracticeCategory(ex);
      if (categoryTab !== 'all' && cat !== categoryTab) continue;
      if (subjectFilter !== 'all' && ex.subjectId !== subjectFilter) continue;
      total += 1;
      if (ex.curriculumChapterId) {
        counts[ex.curriculumChapterId] = (counts[ex.curriculumChapterId] || 0) + 1;
      }
    }
    return { counts, total };
  }, [myExams, categoryTab, subjectFilter]);

  const filteredMyExams = useMemo(() => {
    return myExams.filter(ex => {
      const cat = resolvePracticeCategory(ex);
      if (categoryTab !== 'all' && cat !== categoryTab) return false;
      if (subjectFilter !== 'all' && ex.subjectId !== subjectFilter) return false;
      if (chapterFilter !== 'all' && ex.curriculumChapterId !== chapterFilter) return false;
      return true;
    });
  }, [myExams, categoryTab, subjectFilter, chapterFilter]);

  // Accurate Average Grade Calculation (uses each exam's official score per scoring policy)
  const gradeSummary = useMemo(() => {
    const scores10: number[] = [];

    const examById = new Map<string, Examination>(examinations.map(e => [e.id, e]));
    const attemptsByExamId = new Map<string, ExamAttempt[]>();
    for (const att of myAttempts) {
      const list = attemptsByExamId.get(att.examId);
      if (list) list.push(att);
      else attemptsByExamId.set(att.examId, [att]);
    }

    for (const [examId, list] of attemptsByExamId.entries()) {
      const exm = examById.get(examId) || ({ id: examId } as Examination);
      const summary = summarizeStudentExamAttempts(exm, list);
      if (summary.officialAttempt && summary.officialScore !== null) {
        const maxPts =
          summary.officialAttempt.maxScore && summary.officialAttempt.maxScore > 0
            ? summary.officialAttempt.maxScore
            : exm.totalPoints && exm.totalPoints > 0
            ? exm.totalPoints
            : 10;
        scores10.push(Number(((summary.officialScore / maxPts) * 10).toFixed(2)));
      }
    }

    // Deduplicate homework submissions by assignmentId
    const seenAsgIds = new Set<string>();
    for (const sub of myHomeworkSubmissions) {
      if (seenAsgIds.has(sub.assignmentId)) continue;
      if (sub.status === 'graded' && typeof sub.grade === 'number' && !Number.isNaN(sub.grade)) {
        seenAsgIds.add(sub.assignmentId);
        const asg = assignments.find(a => a.id === sub.assignmentId);
        const maxPts = asg?.totalPoints && asg.totalPoints > 0 ? asg.totalPoints : 10;
        scores10.push(Number(((sub.grade / maxPts) * 10).toFixed(2)));
      }
    }

    const average =
      scores10.length > 0
        ? Number((scores10.reduce((sum, v) => sum + v, 0) / scores10.length).toFixed(1))
        : null;

    return {
      average,
      gradedCount: scores10.length
    };
  }, [myAttempts, myHomeworkSubmissions, assignments, examinations]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-2">
            <Award className="w-3.5 h-3.5" />
            Hồ sơ Kết quả Học tập: {student.fullName}
          </span>
          <h2 className="text-2xl font-bold">Kết quả Bài tập & Bài thi</h2>
          <p className="text-xs text-blue-100 mt-1">
            Điểm trung bình chỉ tính trên các bài tập và bài thi đã có điểm chấm chính thức.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/15 text-center">
            <p className="text-xs text-blue-100">Điểm TB tích lũy</p>
            <p className="text-2xl font-black">
              {gradeSummary.average !== null ? `${gradeSummary.average} / 10` : 'Chưa có điểm'}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/15 text-center">
            <p className="text-xs text-blue-100">Số bài đã chấm</p>
            <p className="text-2xl font-black">{gradeSummary.gradedCount}</p>
          </div>
        </div>
      </div>

      {/* Section 1: Graded & Submitted Homework Results */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-600" />
          <span>Kết quả Bài tập về nhà ({myHomeworkSubmissions.length})</span>
        </h3>

        {myHomeworkSubmissions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-xs text-slate-500">Bạn chưa có bài tập nào đã nộp.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myHomeworkSubmissions.map(sub => {
              const asg = assignments.find(a => a.id === sub.assignmentId);
              const maxPoints = asg?.totalPoints || 10;
              return (
                <div
                  key={sub.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-700">
                        Bài tập (Homework)
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          sub.status === 'graded'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {sub.status === 'graded' ? 'Đã chấm điểm' : 'Đã nộp (Chờ chấm)'}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-slate-800">{sub.assignmentTitle}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Nộp lúc: {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">Kết quả chấm:</span>
                      {sub.status === 'graded' && typeof sub.grade === 'number' ? (
                        <span className="text-base font-black text-emerald-600">
                          {sub.grade} / {maxPoints} điểm
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-500">
                          Đang chờ giáo viên chấm
                        </span>
                      )}
                    </div>
                    {sub.feedback && (
                      <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                        <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Nhận xét: </span>
                          <span>{sub.feedback}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Examinations & Attempts */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-600" />
            <span>Kết quả Bài thi trực tuyến ({filteredMyExams.length})</span>
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `Tất cả (${examCategoryCounts.all})` },
                {
                  id: 'classroom_topic',
                  label: `${PRACTICE_CATEGORY_META.classroom_topic.shortLabel} (${examCategoryCounts.classroom_topic})`
                },
                {
                  id: 'thptqg',
                  label: `${PRACTICE_CATEGORY_META.thptqg.shortLabel} (${examCategoryCounts.thptqg})`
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
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  categoryTab === tab.id
                    ? tab.id === 'classroom_topic'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : tab.id === 'thptqg'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {availableSubjects.length > 0 && (
              <select
                value={subjectFilter}
                onChange={e => {
                  setSubjectFilter(e.target.value);
                  setChapterFilter('all');
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="all">Tất cả môn học</option>
                {availableSubjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {categoryTab !== 'thptqg' && availableChapters.length > 0 && (
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
            <ChapterFilterBar
              chapters={availableChapters}
              value={chapterFilter}
              onChange={setChapterFilter}
              chapterCounts={chapterExamCounts.counts}
              totalCount={chapterExamCounts.total}
            />
          </div>
        )}

        {filteredMyExams.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <ClipboardList className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-slate-700">
              {myExams.length === 0
                ? 'Chưa có bài thi nào trong lớp của bạn'
                : 'Không có bài thi nào thuộc phân loại hoặc bộ lọc đã chọn'}
            </h4>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredMyExams.map(exam => {
              const myExamAttempts = myAttempts.filter(a => a.examId === exam.id);
              const summary = summarizeStudentExamAttempts(exam, myExamAttempts, nowMs);
              const officialAttempt = summary.officialAttempt;
              const isCompleted = summary.completedCount > 0;
              const isInProgress = Boolean(summary.inProgressAttempt) && summary.canResume;
              const isExpiredClosed =
                summary.blockedReasonCode === 'DEADLINE_PASSED' ||
                summary.blockedReasonCode === 'EXAM_CLOSED';
              const examAttempts = attempts.filter(a => a.examId === exam.id);
              const visibilityStatus = resolveLeaderboardVisibilityStatus(exam);
              const leaderboard = computeExamLeaderboard(exam, examAttempts, [student]);
              const myEntry = leaderboard.find(
                e =>
                  e.studentId === student.id ||
                  (student as any).uid === e.studentId ||
                  e.studentUid === student.id ||
                  ((student as any).uid && e.studentUid === (student as any).uid)
              );

              return (
                <div
                  key={exam.id}
                  className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700">
                        {exam.subjectName}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isCompleted && visibilityStatus.isVisibleToStudents && myEntry && (
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />
                            Hạng #{myEntry.rank}/{leaderboard.length}
                          </span>
                        )}
                        {isInProgress ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            Đang làm lượt #{summary.inProgressAttempt?.attemptNumber || summary.totalAttemptsCount}
                          </span>
                        ) : isCompleted ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đã hoàn thành ({summary.completedCount} lượt)
                          </span>
                        ) : isExpiredClosed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">
                            <Lock className="w-3.5 h-3.5" />
                            Đã hết hạn
                          </span>
                        ) : (
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                            Chưa làm
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="text-base font-bold text-slate-800 mb-1">{exam.title}</h3>
                    {(() => {
                      const exCat = resolvePracticeCategory(exam);
                      const catMeta = PRACTICE_CATEGORY_META[exCat];
                      const chName = resolveChapterName(exam, topics);
                      const lsName = resolveLessonName(exam, skills);
                      return (
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${catMeta.badgeClassName}`}>
                            {catMeta.shortLabel}
                          </span>
                          {exam.gradeLevel && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700">
                              {exam.gradeLevel}
                            </span>
                          )}
                          {exCat === 'classroom_topic' && chName && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80">
                              {chName}
                              {lsName ? ` • ${lsName}` : ''}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    <p className="text-xs text-slate-500 line-clamp-2 mb-4">
                      {exam.description || 'Đề kiểm tra kiến thức trực tuyến.'}
                    </p>

                    <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Clock className="w-4 h-4 text-blue-500" />
                        <span>
                          Thời gian: <strong>{exam.durationMinutes} phút</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-600">
                        <BookOpen className="w-4 h-4 text-indigo-500" />
                        <span>
                          Số câu: <strong>{exam.totalQuestions} câu</strong>
                        </span>
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-2 text-slate-600 pt-1 border-t border-slate-200/70">
                        <span>
                          Lượt cho phép: <strong>{formatMaxAttemptsLabel(exam)}</strong>
                        </span>
                        <span className="text-[11px] font-semibold text-indigo-700">
                          {summary.isUnlimited
                            ? `Đã nộp: ${summary.completedCount}`
                            : `Đã dùng: ${summary.completedCount}/${summary.maxAttempts} • Còn: ${summary.remainingAttempts ?? 0}`}
                        </span>
                      </div>
                      {exam.deadline && (
                        <div className="col-span-2 flex items-center gap-2 text-slate-600">
                          <Calendar className="w-4 h-4 text-rose-500" />
                          <span>
                            Hạn đóng đề: <strong>{new Date(exam.deadline).toLocaleString('vi-VN')}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    {isCompleted && !visibilityStatus.isVisibleToStudents && (
                      <div className="mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>{visibilityStatus.statusLabel}: {visibilityStatus.reasonMessage}</span>
                      </div>
                    )}

                    {/* Attempt History & Summary when student has attempts */}
                    {summary.attempts.length > 0 && (
                      <div className="mt-3 p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700 flex items-center gap-1">
                            <History className="w-3.5 h-3.5 text-indigo-600" />
                            Lịch sử các lượt làm bài
                          </span>
                          {summary.completedCount > 1 && (
                            <span className="text-slate-500">
                              Cao nhất: <strong className="text-indigo-700">{summary.highestScore}</strong> • Gần nhất: <strong>{summary.latestScore}</strong> • TB: <strong>{summary.averageScore}</strong>
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                          {summary.attemptsNewestFirst.map(att => {
                            const isOfficial = att.id === summary.officialAttemptId;
                            const isInProg = att.status === 'in_progress';
                            const ts = att.submitTime || att.submittedAt || att.startTime || att.createdAt;
                            return (
                              <div
                                key={att.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200/80 text-[11px]"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-slate-800">
                                      Lượt #{att.attemptNumber || 1}
                                    </span>
                                    {isOfficial && (
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                                        Chính thức
                                      </span>
                                    )}
                                    {isInProg && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                                        Đang làm
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {ts ? new Date(ts).toLocaleString('vi-VN') : ''}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-black text-indigo-700">
                                    {typeof att.score === 'number'
                                      ? `${att.score}/${att.maxScore || exam.totalPoints || 10}`
                                      : '--'}
                                  </span>
                                  {isInProg && !summary.canResume ? (
                                    <span className="px-2 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-bold inline-flex items-center gap-1">
                                      <Lock className="w-3 h-3" />
                                      <span>Đã hết hạn</span>
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onStartExam(exam, {
                                          mode: isInProg ? 'resume_or_start' : 'view_result',
                                          attemptId: att.id
                                        })
                                      }
                                      className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>{isInProg ? 'Tiếp tục' : 'Xem'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {officialAttempt?.feedback && (
                      <div className="mt-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                        <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Nhận xét của GV: </span>
                          <span>{officialAttempt.feedback}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    {isCompleted && officialAttempt ? (
                      <>
                        <div className="flex items-center justify-between w-full">
                          <div>
                            <span className="text-xs text-slate-400 block">
                              Điểm chính thức ({summary.scoringPolicy === 'latest' ? 'Lần gần nhất' : 'Cao nhất'})
                              {officialAttempt.completionTimeSeconds !== undefined
                                ? ` • ${formatCompletionTime(officialAttempt.completionTimeSeconds)}`
                                : ''}
                            </span>
                            <span className="text-lg font-black text-emerald-600">
                              {officialAttempt.score} / {officialAttempt.maxScore || exam.totalPoints || 10} điểm ({officialAttempt.percentage}%)
                            </span>
                          </div>
                          <span
                            className={`px-3 py-1 rounded-xl text-xs font-bold ${
                              officialAttempt.passed
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {officialAttempt.passed ? 'ĐẠT YÊU CẦU' : 'CẦN CỐ GẮNG'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {summary.canResume && summary.inProgressAttempt && (
                            <button
                              type="button"
                              onClick={() =>
                                onStartExam(exam, {
                                  mode: 'resume_or_start',
                                  attemptId: summary.inProgressAttempt!.id
                                })
                              }
                              className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Tiếp tục lượt #{summary.inProgressAttempt.attemptNumber || summary.totalAttemptsCount}</span>
                            </button>
                          )}
                          {summary.canRetake && (
                            <button
                              type="button"
                              onClick={() => onStartExam(exam, { mode: 'retake' })}
                              className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>
                                {summary.isUnlimited
                                  ? `Làm lại (Lượt #${summary.totalAttemptsCount + 1})`
                                  : `Làm lại (${summary.completedCount}/${summary.maxAttempts})`}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedLeaderboardExam(exam)}
                            className="py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <Trophy className="w-3.5 h-3.5 text-amber-600" />
                            <span>Bảng xếp hạng</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onStartExam(exam, {
                                mode: 'view_result',
                                attemptId: officialAttempt.id
                              })
                            }
                            className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                          >
                            Xem chi tiết
                          </button>
                          {canStudentReviewOrExportExam(exam, myAttempts).allowed && (
                            <button
                              type="button"
                              onClick={() =>
                                setReviewPaperTarget({ exam, attempt: officialAttempt })
                              }
                              className="py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>Xem lại đề / PDF</span>
                            </button>
                          )}
                          {onOpenCorrection && (
                            <button
                              type="button"
                              onClick={() => onOpenCorrection(exam)}
                              className="py-2 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <PenTool className="w-3.5 h-3.5" />
                              <span>Xem chữa đề</span>
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!summary.canStartOrRetake}
                          onClick={() => onStartExam(exam, { mode: 'resume_or_start' })}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition ${
                            summary.canStartOrRetake
                              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 cursor-pointer'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>
                            {isInProgress
                              ? 'Tiếp tục làm bài'
                              : summary.canStartFirst
                              ? 'Bắt đầu làm bài ngay'
                              : summary.blockedReasonCode === 'DEADLINE_PASSED'
                              ? 'Đã quá hạn'
                              : 'Không khả dụng'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedLeaderboardExam(exam)}
                          className="py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                          title="Xem Bảng xếp hạng kỳ thi"
                        >
                          <Trophy className="w-4 h-4 text-amber-600" />
                          <span className="hidden sm:inline">Bảng xếp hạng</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Exam Leaderboard Modal */}
      {selectedLeaderboardExam && (
        <ExamLeaderboardModal
          isOpen={Boolean(selectedLeaderboardExam)}
          onClose={() => setSelectedLeaderboardExam(null)}
          exam={selectedLeaderboardExam}
          currentUserId={student.id}
          currentUserRole="student"
          currentStudent={student}
          approvedClassIds={Array.from(effectiveClassIds)}
          students={[student]}
          initialAttempts={attempts.filter(a => a.examId === selectedLeaderboardExam.id)}
        />
      )}

      {/* Post-Exam Paper Review & PDF Export Modal (Completed Exams Only) */}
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

export { StudentExamsView };
export default StudentExamsView;
