import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Send,
  RotateCcw,
  WifiOff,
  AlertTriangle,
  Award,
  Lock,
  Layers,
  Check,
  X,
  Trophy,
  Users,
  History,
  RefreshCw,
  Eye,
  FileText,
  FileDown
} from 'lucide-react';
import {
  Examination,
  ExamAttempt,
  ExamLaunchMode,
  Question,
  StudentAnswerItem,
  Student,
  TrueFalseStatementKey,
  StandardExamSectionId
} from '../../types';
import {
  startExamAttempt,
  fetchExamAttempts,
  fetchExamAttemptById,
  autosaveExamAnswers,
  submitExamAttempt,
  logExamMonitoringEvent,
  subscribeToExamAttempts
} from '../../services/dbService';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { SharedStimulusCard } from '../common/SharedStimulusCard';
import { StudentAnswerDisplay } from './StudentAnswerDisplay';
import {
  STANDARD_10PT_SECTIONS,
  inferStandardSectionId,
  ensureFourStatements,
  normalizeSingleChoiceAnswer,
  selectSingleChoiceOption,
  validateShortAnswerInput,
  sanitizeAttemptForStudentView
} from '../../utils/examStandard';
import { resolveOrderedExamQuestions } from '../../utils/sharedStimulus';
import {
  computeExamLeaderboard,
  resolveLeaderboardVisibilityStatus,
  formatCompletionTime
} from '../../utils/leaderboardUtils';
import {
  isCompletedAttemptStatus,
  summarizeStudentExamAttempts,
  formatMaxAttemptsLabel
} from '../../utils/examAttempts';
import { parseExamDeadlineMs } from '../../utils/examDeadline';
import { ExamLeaderboardModal } from './ExamLeaderboardModal';
import { ExamPaperReviewModal } from './ExamPaperReviewModal';
import { canStudentReviewOrExportExam } from '../../utils/examPaperExport';

interface OnlineExamEngineProps {
  exam: Examination;
  student: Student;
  launchMode?: ExamLaunchMode;
  initialAttemptId?: string;
  existingStudentAttempts?: ExamAttempt[];
  onAttemptCreated?: (attempt: ExamAttempt) => void;
  onFinishExam: (attempt: ExamAttempt) => void;
  onExit: () => void;
}

function isQuestionAnswered(q: Question, ansItem?: StudentAnswerItem): boolean {
  if (!ansItem || ansItem.answer === undefined || ansItem.answer === null) return false;
  const qType = q.questionType || q.type;
  const val: any = ansItem.answer;

  if (qType === 'true_false') {
    const hasFourStatements =
      q.sectionId === 'part_2_tf' ||
      (q.options && q.options.length === 4) ||
      Boolean(q.statementAnswers);

    if (hasFourStatements) {
      let parsed: Record<string, any> | null = null;
      if (typeof val === 'object' && !Array.isArray(val)) {
        parsed = val;
      } else if (typeof val === 'string' && val.trim().startsWith('{')) {
        try {
          parsed = JSON.parse(val);
        } catch {
          parsed = null;
        }
      }
      if (!parsed) return false;
      return ['a', 'b', 'c', 'd'].some(k => typeof parsed![k] === 'boolean');
    }
  }

  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'object') return Object.keys(val).length > 0;
  return String(val).trim() !== '';
}

function parseTrueFalseAnswerRecord(
  rawAnswer: any
): Partial<Record<TrueFalseStatementKey, boolean>> {
  if (!rawAnswer) return {};
  if (typeof rawAnswer === 'object' && !Array.isArray(rawAnswer)) {
    const out: Partial<Record<TrueFalseStatementKey, boolean>> = {};
    (['a', 'b', 'c', 'd'] as TrueFalseStatementKey[]).forEach(k => {
      if (typeof rawAnswer[k] === 'boolean') out[k] = rawAnswer[k];
    });
    return out;
  }
  if (typeof rawAnswer === 'string' && rawAnswer.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawAnswer);
      const out: Partial<Record<TrueFalseStatementKey, boolean>> = {};
      (['a', 'b', 'c', 'd'] as TrueFalseStatementKey[]).forEach(k => {
        if (typeof parsed[k] === 'boolean') out[k] = parsed[k];
      });
      return out;
    } catch {
      return {};
    }
  }
  return {};
}

export const OnlineExamEngine: React.FC<OnlineExamEngineProps> = ({
  exam,
  student,
  launchMode = 'resume_or_start',
  initialAttemptId,
  existingStudentAttempts = [],
  onAttemptCreated,
  onFinishExam,
  onExit
}) => {
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<{ message: string; reasonCode?: string } | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, StudentAnswerItem>>({});
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error' | 'offline'>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isExamCompleted, setIsExamCompleted] = useState(false);
  const [completedAttempt, setCompletedAttempt] = useState<ExamAttempt | null>(null);
  const [focusLossWarning, setFocusLossWarning] = useState<string | null>(null);
  const [submitErrorMsg, setSubmitErrorMsg] = useState<string | null>(null);
  const [shortAnswerWarning, setShortAnswerWarning] = useState<string | null>(null);
  const [examAttemptsList, setExamAttemptsList] = useState<ExamAttempt[]>([]);
  const [studentAttemptsHistory, setStudentAttemptsHistory] = useState<ExamAttempt[]>(
    existingStudentAttempts
  );
  const [isLeaderboardModalOpen, setIsLeaderboardModalOpen] = useState(false);
  const [isStartingRetake, setIsStartingRetake] = useState(false);
  const [showRetakeConfirm, setShowRetakeConfirm] = useState(false);
  const [retakeErrorMsg, setRetakeErrorMsg] = useState<string | null>(null);
  const [loadingHistoryAttemptId, setLoadingHistoryAttemptId] = useState<string | null>(null);
  const [resultQuestionFilter, setResultQuestionFilter] = useState<'all' | 'wrong' | 'correct'>('all');
  const [reviewPaperModalState, setReviewPaperModalState] = useState<{
    open: boolean;
    autoPrint: boolean;
  }>({ open: false, autoPrint: false });

  const isStandard10Pt =
    exam.examTemplateType === 'standard_10pt' || exam.templateType === 'standard_10pt';

  // References for debounce, periodic autosave, timer, unmount safety, and double-click guards
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAnswersRef = useRef<Record<string, StudentAnswerItem>>({});
  const attemptRef = useRef<ExamAttempt | null>(null);
  const retakeInFlightRef = useRef<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const deadlineMsRef = useRef<number>(0);
  const autoSubmittedAttemptIdRef = useRef<string | null>(null);
  const historyLoadSeqRef = useRef<number>(0);
  const handleFinalSubmitRef = useRef<(isTimeout?: boolean) => Promise<void>>(async () => {});
  attemptRef.current = attempt;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
    };
  }, []);

  const upsertStudentAttemptHistory = useCallback((incoming: ExamAttempt) => {
    setStudentAttemptsHistory(prev => [
      incoming,
      ...prev.filter(a => a.id !== incoming.id),
    ]);
  }, []);

  const activateFreshInProgressAttempt = useCallback((freshAttempt: ExamAttempt) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    isSubmittingRef.current = false;
    autoSubmittedAttemptIdRef.current = null;
    setAttempt(freshAttempt);
    const freshAnswers = (freshAttempt.answers || {}) as Record<string, StudentAnswerItem>;
    setAnswers(freshAnswers);
    pendingAnswersRef.current = freshAnswers;
    setCurrentIndex(0);
    setIsExamCompleted(false);
    setCompletedAttempt(null);
    setShowSubmitModal(false);
    setShowRetakeConfirm(false);
    setSubmitErrorMsg(null);
    setShortAnswerWarning(null);
    setFocusLossWarning(null);
    setRetakeErrorMsg(null);
    setInitError(null);
    setSaveStatus('saved');

    const attemptDeadlineMs = new Date(freshAttempt.deadline).getTime();
    const examDeadlineMs = parseExamDeadlineMs(exam);
    const now = Date.now();
    const fallbackSeconds = Math.max(60, (exam.durationMinutes || 45) * 60);
    let effectiveDeadlineMs = Number.isFinite(attemptDeadlineMs)
      ? attemptDeadlineMs
      : now + fallbackSeconds * 1000;
    if (examDeadlineMs !== null && !exam.allowLateSubmission) {
      effectiveDeadlineMs = Math.min(effectiveDeadlineMs, examDeadlineMs);
    }
    const diffSeconds = Math.max(0, Math.floor((effectiveDeadlineMs - now) / 1000));
    deadlineMsRef.current = now + diffSeconds * 1000;
    setTimeRemainingSeconds(diffSeconds);
    setLastSavedTime(new Date().toLocaleTimeString('vi-VN'));
  }, [exam, exam.durationMinutes]);

  // Initialize attempt according to launchMode ('resume_or_start' | 'retake' | 'view_result') and initialAttemptId
  useEffect(() => {
    let isMounted = true;
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    async function init() {
      try {
        setLoading(true);
        setInitError(null);
        setRetakeErrorMsg(null);
        setSubmitErrorMsg(null);
        setShowSubmitModal(false);
        setShowRetakeConfirm(false);
        setExamAttemptsList([]);
        setStudentAttemptsHistory(existingStudentAttempts);

        const userAttempt = await startExamAttempt(exam, student.id, student.fullName, {
          teacherId: exam.teacherId,
          mode: launchMode,
          targetAttemptId: initialAttemptId,
        });
        if (!isMounted) return;

        // Fetch full attempt history for this student on this exam
        const historyList = await fetchExamAttempts(exam.id, student.id).catch(() => []);
        if (!isMounted) return;
        const mergedHistory = [
          userAttempt,
          ...historyList.filter(a => a.id !== userAttempt.id),
          ...existingStudentAttempts.filter(
            a => a.id !== userAttempt.id && !historyList.some(h => h.id === a.id)
          ),
        ];
        setStudentAttemptsHistory(mergedHistory);

        if (isCompletedAttemptStatus(userAttempt.status)) {
          setAttempt(userAttempt);
          setAnswers((userAttempt.answers || {}) as Record<string, StudentAnswerItem>);
          pendingAnswersRef.current = (userAttempt.answers || {}) as Record<string, StudentAnswerItem>;
          setIsExamCompleted(true);
          setCompletedAttempt(userAttempt);
          setLoading(false);
          return;
        }

        // Active in_progress attempt (new attempt #1, new retake #N, or resumed in_progress)
        onAttemptCreated?.(userAttempt);
        activateFreshInProgressAttempt(userAttempt);
      } catch (err: any) {
        console.error('Failed to initialize exam attempt:', err);
        if (!isMounted) return;
        const historyList = await fetchExamAttempts(exam.id, student.id).catch(() => []);
        if (!isMounted) return;
        if (historyList.length > 0) {
          setStudentAttemptsHistory(historyList);
        }
        setInitError({
          message: err?.message || 'Không thể khởi tạo lượt làm bài thi. Vui lòng thử lại.',
          reasonCode: err?.reasonCode,
        });
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    init();

    return () => {
      isMounted = false;
    };
  }, [exam.id, student.id, student.fullName, launchMode, initialAttemptId]);

  // Subscribe to student's attempts for this exam when completed so rank, leaderboard & history update in real time
  useEffect(() => {
    if (!isExamCompleted || !exam?.id) return;
    const unsubscribe = subscribeToExamAttempts(
      exam.id,
      list => {
        setExamAttemptsList(list);
      },
      undefined,
      {
        studentId: student.userId || student.id,
      }
    );
    return () => {
      unsubscribe();
    };
  }, [isExamCompleted, exam?.id, student.userId, student.id]);

  const mergedAttemptsForLeaderboard = useMemo(() => {
    const byId = new Map<string, ExamAttempt>();
    for (const a of examAttemptsList) byId.set(a.id, a);
    for (const a of studentAttemptsHistory) {
      if (!byId.has(a.id)) byId.set(a.id, a);
    }
    if (completedAttempt) byId.set(completedAttempt.id, completedAttempt);
    return Array.from(byId.values());
  }, [examAttemptsList, studentAttemptsHistory, completedAttempt]);

  const myStudentAttemptsForExam = useMemo(() => {
    const targetIds = new Set(
      [student.id, (student as any).uid, student.userId].filter(Boolean)
    );
    return mergedAttemptsForLeaderboard.filter(
      a =>
        a.examId === exam.id &&
        (targetIds.has(a.studentId) ||
          (a.studentUid && targetIds.has(a.studentUid)) ||
          (a.userId && targetIds.has(a.userId)))
    );
  }, [mergedAttemptsForLeaderboard, exam.id, student]);

  const attemptSummary = useMemo(
    () => summarizeStudentExamAttempts(exam, myStudentAttemptsForExam),
    [exam, myStudentAttemptsForExam]
  );

  // Start a genuine brand-new retake attempt from the completed result screen
  const handleStartRetake = async () => {
    if (retakeInFlightRef.current || isStartingRetake) return;
    retakeInFlightRef.current = true;
    setIsStartingRetake(true);
    setRetakeErrorMsg(null);
    try {
      const freshAttempt = await startExamAttempt(exam, student.id, student.fullName, {
        teacherId: exam.teacherId,
        mode: 'retake',
      });
      upsertStudentAttemptHistory(freshAttempt);
      onAttemptCreated?.(freshAttempt);
      activateFreshInProgressAttempt(freshAttempt);
    } catch (err: any) {
      console.error('Retake attempt failed:', err);
      setRetakeErrorMsg(
        err?.message || 'Không thể bắt đầu lượt làm lại mới theo quy định của kỳ thi.'
      );
      setShowRetakeConfirm(false);
    } finally {
      retakeInFlightRef.current = false;
      setIsStartingRetake(false);
    }
  };

  // Switch between individual historical attempts on the result screen by exact attemptId
  const handleViewHistoricalAttempt = async (target: ExamAttempt) => {
    if (!target?.id) return;
    const reqSeq = ++historyLoadSeqRef.current;
    if (target.status === 'in_progress') {
      setLoadingHistoryAttemptId(null);
      activateFreshInProgressAttempt(target);
      return;
    }
    setLoadingHistoryAttemptId(target.id);
    try {
      let fullAttempt = target;
      if (!target.gradingResults && !target.questionGradingResults) {
        const fetched = await fetchExamAttemptById(target.id);
        if (fetched) {
          fullAttempt = fetched;
          upsertStudentAttemptHistory(fetched);
        }
      }
      if (!isMountedRef.current || reqSeq !== historyLoadSeqRef.current) return;
      setAttempt(fullAttempt);
      const histAnswers = (fullAttempt.answers || {}) as Record<string, StudentAnswerItem>;
      setAnswers(histAnswers);
      pendingAnswersRef.current = histAnswers;
      setCompletedAttempt(fullAttempt);
      setIsExamCompleted(true);
      setInitError(null);
    } catch (err) {
      if (!isMountedRef.current || reqSeq !== historyLoadSeqRef.current) return;
      console.warn('Could not load full historical attempt, showing summary:', err);
      setAttempt(target);
      const targetAnswers = (target.answers || {}) as Record<string, StudentAnswerItem>;
      setAnswers(targetAnswers);
      pendingAnswersRef.current = targetAnswers;
      setCompletedAttempt(target);
      setIsExamCompleted(true);
      setInitError(null);
    } finally {
      if (isMountedRef.current && reqSeq === historyLoadSeqRef.current) {
        setLoadingHistoryAttemptId(null);
      }
    }
  };

  const leaderboardVisibilityStatus = useMemo(
    () => resolveLeaderboardVisibilityStatus(exam),
    [exam]
  );

  const leaderboardEntries = useMemo(
    () => computeExamLeaderboard(exam, mergedAttemptsForLeaderboard, [student]),
    [exam, mergedAttemptsForLeaderboard, student]
  );

  const myLeaderboardEntry = useMemo(() => {
    const targetIds = new Set(
      [student.id, (student as any).uid, completedAttempt?.studentId, completedAttempt?.studentUid].filter(Boolean)
    );
    return leaderboardEntries.find(
      e => targetIds.has(e.studentId) || (e.studentUid && targetIds.has(e.studentUid))
    );
  }, [leaderboardEntries, student, completedAttempt]);

  // Questions in group-preserving randomized or standard section order for this attempt
  const orderedQuestions: Question[] = useMemo(() => {
    const rawQuestions = exam.questions || [];
    if (isStandard10Pt) {
      // Keep Part I -> Part II -> Part III order while preserving shared-stimulus blocks inside each section
      const p1 = resolveOrderedExamQuestions(
        rawQuestions.filter(q => inferStandardSectionId(q) === 'part_1_mcq'),
        exam.stimulusGroups
      );
      const p2 = resolveOrderedExamQuestions(
        rawQuestions.filter(q => inferStandardSectionId(q) === 'part_2_tf'),
        exam.stimulusGroups
      );
      const p3 = resolveOrderedExamQuestions(
        rawQuestions.filter(q => inferStandardSectionId(q) === 'part_3_short'),
        exam.stimulusGroups
      );
      return [...p1, ...p2, ...p3];
    }
    return resolveOrderedExamQuestions(
      rawQuestions,
      exam.stimulusGroups,
      attempt?.randomizedQuestionIds
    );
  }, [attempt, exam.questions, exam.stimulusGroups, isStandard10Pt]);

  const currentQuestion = orderedQuestions[currentIndex] || orderedQuestions[0];
  const currentSectionId: StandardExamSectionId | undefined = useMemo(() => {
    if (!currentQuestion) return undefined;
    return inferStandardSectionId(currentQuestion);
  }, [currentQuestion]);

  // Lookup shared stimulus group for current question (if any)
  const currentStimulusContext = useMemo(() => {
    if (!currentQuestion?.stimulusGroupId || !exam.stimulusGroups?.length) return null;
    const group = exam.stimulusGroups.find(g => g.id === currentQuestion.stimulusGroupId);
    if (!group) return null;
    const groupDisplayIndices: number[] = [];
    orderedQuestions.forEach((q, idx) => {
      if (q.stimulusGroupId === group.id) {
        groupDisplayIndices.push(idx + 1);
      }
    });
    const positionInGroup = groupDisplayIndices.indexOf(currentIndex + 1) + 1;
    return {
      group,
      displayQuestionNumbers: groupDisplayIndices,
      positionInGroup: positionInGroup > 0 ? positionInGroup : 1,
      totalInGroup: groupDisplayIndices.length || group.linkedQuestionIds.length,
    };
  }, [currentQuestion, currentIndex, exam.stimulusGroups, orderedQuestions]);

  // Clear short answer warning when switching questions
  useEffect(() => {
    setShortAnswerWarning(null);
  }, [currentIndex]);

  // Options randomized order for current question (except Part II 4 statements which stay a, b, c, d)
  const currentOptions = useMemo(() => {
    if (!currentQuestion || !currentQuestion.options) return [];
    const qType = currentQuestion.questionType || currentQuestion.type;
    if (qType === 'true_false') {
      return ensureFourStatements(currentQuestion.options);
    }
    if (!attempt?.randomizedOptionsMap || !attempt.randomizedOptionsMap[currentQuestion.id]) {
      return currentQuestion.options;
    }
    const order = attempt.randomizedOptionsMap[currentQuestion.id];
    const optMap = new Map(currentQuestion.options.map(o => [o.id, o]));
    const ordered = order.map(id => optMap.get(id)).filter(Boolean) as typeof currentQuestion.options;
    return ordered.length === currentQuestion.options.length ? ordered : currentQuestion.options;
  }, [currentQuestion, attempt]);

  // --- AUTOSAVE LOGIC ---
  const triggerAutosave = useCallback(
    async (latestAnswers: Record<string, StudentAnswerItem>) => {
      if (
        !isMountedRef.current ||
        isSubmittingRef.current ||
        !attemptRef.current ||
        attemptRef.current.status !== 'in_progress'
      ) {
        return;
      }
      setSaveStatus('saving');
      try {
        await autosaveExamAnswers(attemptRef.current.id, latestAnswers);
        if (!isMountedRef.current) return;
        setSaveStatus('saved');
        setLastSavedTime(new Date().toLocaleTimeString('vi-VN'));
      } catch (error) {
        console.error('Autosave failed:', error);
        if (!isMountedRef.current) return;
        if (!navigator.onLine) {
          setSaveStatus('offline');
        } else {
          setSaveStatus('error');
        }
      }
    },
    []
  );

  // Answer handler
  const handleAnswerChange = (
    questionId: string,
    answerValue: string | string[] | Partial<Record<TrueFalseStatementKey, boolean>>
  ) => {
    if (isExamCompleted || isSubmittingRef.current) return;

    const nowIso = new Date().toISOString();
    const existingRef = pendingAnswersRef.current[questionId];
    const nextRefSnapshot: Record<string, StudentAnswerItem> = {
      ...pendingAnswersRef.current,
      [questionId]: {
        questionId,
        answer: answerValue,
        markedForReview: existingRef?.markedForReview || false,
        updatedAt: nowIso
      }
    };
    // Update ref synchronously BEFORE React state batching so an immediate Submit click never reads stale answers
    pendingAnswersRef.current = nextRefSnapshot;
    setAnswers(nextRefSnapshot);

    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null;
      triggerAutosave(pendingAnswersRef.current);
    }, 800);
  };

  const handleShortAnswerChange = (questionId: string, rawVal: string) => {
    if (rawVal.length > 4) {
      setShortAnswerWarning('Đáp án trả lời ngắn chỉ cho phép tối đa 4 ký tự (1–4 ký tự).');
      return;
    }
    const validation = validateShortAnswerInput(rawVal);
    if (!validation.valid) {
      setShortAnswerWarning(validation.error || 'Đáp án không hợp lệ.');
      return;
    }
    setShortAnswerWarning(null);
    handleAnswerChange(questionId, rawVal);
  };

  const handleTrueFalseStatementSelect = (
    questionId: string,
    stmtKey: TrueFalseStatementKey,
    val: boolean
  ) => {
    const existingRaw = pendingAnswersRef.current[questionId]?.answer ?? answers[questionId]?.answer;
    const currentMap = parseTrueFalseAnswerRecord(existingRaw);
    const nextMap: Partial<Record<TrueFalseStatementKey, boolean>> = {
      ...currentMap,
      [stmtKey]: val
    };
    handleAnswerChange(questionId, nextMap);
  };

  const toggleMarkForReview = (questionId: string) => {
    if (isExamCompleted || isSubmittingRef.current) return;
    const existing = pendingAnswersRef.current[questionId];
    const updated: Record<string, StudentAnswerItem> = {
      ...pendingAnswersRef.current,
      [questionId]: {
        questionId,
        answer: existing ? existing.answer : '',
        markedForReview: !existing?.markedForReview,
        updatedAt: new Date().toISOString()
      }
    };
    pendingAnswersRef.current = updated;
    setAnswers(updated);
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    triggerAutosave(updated);
  };

  // Periodic autosave every 20s
  useEffect(() => {
    if (isExamCompleted) return;
    const interval = setInterval(() => {
      if (attemptRef.current && Object.keys(pendingAnswersRef.current).length > 0) {
        triggerAutosave(pendingAnswersRef.current);
      }
    }, 20000);
    return () => clearInterval(interval);
  }, [triggerAutosave, isExamCompleted]);

  // Countdown timer (deadline-anchored to prevent tab-throttle drift; triggers submit outside state updater)
  useEffect(() => {
    if (isExamCompleted || loading || !attempt || attempt.status !== 'in_progress') return;

    const attemptId = attempt.id;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadlineMsRef.current - Date.now()) / 1000));
      setTimeRemainingSeconds(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        if (autoSubmittedAttemptIdRef.current !== attemptId) {
          autoSubmittedAttemptIdRef.current = attemptId;
          void handleFinalSubmitRef.current(true);
        }
      }
    };

    const timer = setInterval(tick, 1000);
    // Immediate check in case a resumed attempt is already at or past deadline
    if (deadlineMsRef.current > 0 && deadlineMsRef.current <= Date.now()) {
      tick();
    }

    return () => clearInterval(timer);
  }, [isExamCompleted, loading, attempt]);

  // --- BROWSER EVENT MONITORING ---
  useEffect(() => {
    if (isExamCompleted || !attempt) return;

    let blurStartTime = 0;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        blurStartTime = Date.now();
        setFocusLossWarning(
          'Hệ thống phát hiện bạn vừa rời khỏi tab bài thi! Hành động đã được ghi vào hồ sơ thi.'
        );
        logExamMonitoringEvent({
          attemptId: attempt.id,
          examId: exam.id,
          studentId: student.id,
          studentName: student.fullName,
          teacherId: exam.teacherId,
          eventType: 'tab_hidden',
          timestamp: new Date().toISOString(),
          details: 'Học sinh chuyển tab trình duyệt hoặc thu nhỏ cửa sổ'
        });
      } else {
        const durationMs = blurStartTime ? Date.now() - blurStartTime : undefined;
        logExamMonitoringEvent({
          attemptId: attempt.id,
          examId: exam.id,
          studentId: student.id,
          studentName: student.fullName,
          teacherId: exam.teacherId,
          eventType: 'tab_visible',
          timestamp: new Date().toISOString(),
          durationMs,
          details: 'Học sinh đã quay trở lại tab làm bài'
        });
      }
    };

    const handleWindowBlur = () => {
      logExamMonitoringEvent({
        attemptId: attempt.id,
        examId: exam.id,
        studentId: student.id,
        studentName: student.fullName,
        teacherId: exam.teacherId,
        eventType: 'window_blur',
        timestamp: new Date().toISOString(),
        details: 'Cửa sổ trình duyệt mất tiêu điểm (Window blur)'
      });
    };

    const handleWindowFocus = () => {
      logExamMonitoringEvent({
        attemptId: attempt.id,
        examId: exam.id,
        studentId: student.id,
        studentName: student.fullName,
        teacherId: exam.teacherId,
        eventType: 'window_focus',
        timestamp: new Date().toISOString(),
        details: 'Cửa sổ trình duyệt nhận lại tiêu điểm (Window focus)'
      });
    };

    const handleOffline = () => {
      setSaveStatus('offline');
      setFocusLossWarning('Mất kết nối mạng! Các câu trả lời đang được lưu cục bộ an toàn.');
      logExamMonitoringEvent({
        attemptId: attempt.id,
        examId: exam.id,
        studentId: student.id,
        studentName: student.fullName,
        teacherId: exam.teacherId,
        eventType: 'offline',
        timestamp: new Date().toISOString(),
        details: 'Mất kết nối Internet'
      });
    };

    const handleOnline = () => {
      setSaveStatus('saving');
      triggerAutosave(pendingAnswersRef.current);
      setFocusLossWarning(null);
      logExamMonitoringEvent({
        attemptId: attempt.id,
        examId: exam.id,
        studentId: student.id,
        studentName: student.fullName,
        teacherId: exam.teacherId,
        eventType: 'online',
        timestamp: new Date().toISOString(),
        details: 'Đã khôi phục kết nối mạng'
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [attempt, exam, student, isExamCompleted, triggerAutosave]);

  // Final submit handler
  const handleFinalSubmit = async (isTimeout = false) => {
    const activeAttempt = attemptRef.current || attempt;
    if (!activeAttempt || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitErrorMsg(null);
    try {
      // Cancel any pending debounced autosave so it cannot race with submission
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }

      // Merge latest answers from both state and synchronous ref (keeping the newest timestamp per questionId)
      const mergedAnswers: Record<string, StudentAnswerItem> = { ...answers };
      for (const [qId, refItem] of Object.entries(pendingAnswersRef.current)) {
        const stateItem = mergedAnswers[qId];
        if (
          !stateItem ||
          (refItem?.updatedAt && (!stateItem.updatedAt || refItem.updatedAt >= stateItem.updatedAt))
        ) {
          mergedAnswers[qId] = refItem;
        }
      }
      pendingAnswersRef.current = mergedAnswers;

      // Best-effort flush latest answers to Firestore before authoritative grading
      if (activeAttempt.status === 'in_progress') {
        await autosaveExamAnswers(activeAttempt.id, mergedAnswers).catch(() => {});
      }

      const finalAttempt = await submitExamAttempt(
        activeAttempt.id,
        exam,
        mergedAnswers,
        isTimeout
      );
      if (!isMountedRef.current) return;
      setAttempt(finalAttempt);
      setCompletedAttempt(finalAttempt);
      upsertStudentAttemptHistory(finalAttempt);
      setIsExamCompleted(true);
      setShowSubmitModal(false);
      onFinishExam(finalAttempt);
    } catch (error: any) {
      console.error('Error submitting exam:', error);
      if (!isMountedRef.current) return;
      setSubmitErrorMsg(
        error?.message || 'Có lỗi khi nộp bài. Vui lòng kiểm tra lại kết nối mạng và thử lại!'
      );
    } finally {
      isSubmittingRef.current = false;
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };
  handleFinalSubmitRef.current = handleFinalSubmit;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Stats calculation
  const totalQuestions = orderedQuestions.length;
  const answeredCount = orderedQuestions.filter(q => isQuestionAnswered(q, answers[q.id])).length;
  const flaggedCount = Object.values(answers).filter(a => a.markedForReview).length;
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  if (loading) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center p-8 bg-white rounded-2xl border border-slate-200">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4" />
        <h3 className="text-base font-bold text-slate-800">
          {launchMode === 'retake'
            ? 'Đang khởi tạo lượt làm bài mới...'
            : 'Đang chuẩn bị phòng thi bảo mật...'}
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Hệ thống đang đồng bộ đề thi cá nhân hóa và thiết lập cơ chế tự động sao lưu.
        </p>
      </div>
    );
  }

  // --- BLOCKED / ERROR STATE WHEN ATTEMPT START IS REFUSED ---
  if (initError) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white rounded-3xl border border-rose-200 shadow-lg p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">Không thể bắt đầu lượt làm bài mới</h3>
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3.5">
          {initError.message}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {attemptSummary.latestAttempt && (
            <button
              type="button"
              onClick={() => handleViewHistoricalAttempt(attemptSummary.latestAttempt!)}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Xem kết quả lượt gần nhất (#{attemptSummary.latestAttempt.attemptNumber || 1})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
          >
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  // --- RESULT VIEW IF COMPLETED ---
  if (isExamCompleted && completedAttempt) {
    const safeCompletedAttempt = sanitizeAttemptForStudentView(completedAttempt);
    const sectionScores = safeCompletedAttempt.sectionScores || [];
    const gradingResultsList = Array.isArray(safeCompletedAttempt.questionGradingResults)
      ? safeCompletedAttempt.questionGradingResults
      : safeCompletedAttempt.gradingResults
      ? Object.values(safeCompletedAttempt.gradingResults)
      : [];
    const viewingAttemptNum =
      safeCompletedAttempt.attemptNumber ||
      attemptSummary.attempts.find(a => a.id === safeCompletedAttempt.id)?.attemptNumber ||
      1;
    const isViewingOfficial = attemptSummary.officialAttemptId === safeCompletedAttempt.id;

    const questionStatusItems = orderedQuestions.map((q, idx) => {
      const res = gradingResultsList.find(r => r.questionId === q.id);
      const earned = res?.earnedPoints ?? res?.score ?? 0;
      const maxPts = res?.maxPoints ?? res?.maxScore ?? q.points ?? 0.25;
      const status = res?.gradingStatus;
      const isPendingReview = status === 'pending_review';
      const isUnanswered = status === 'unanswered';
      const isFull = !isPendingReview && !isUnanswered && earned >= maxPts && maxPts > 0;
      const isPartial = !isPendingReview && !isUnanswered && earned > 0 && earned < maxPts;
      const isWrong = !isPendingReview && !isFull;
      return { q, idx, res, earned, maxPts, isPendingReview, isUnanswered, isFull, isPartial, isWrong };
    });

    const correctQuestionsCount = questionStatusItems.filter(item => item.isFull).length;
    const wrongOrIncompleteCount = questionStatusItems.filter(item => item.isWrong).length;
    const filteredQuestionItems = questionStatusItems.filter(item => {
      if (resultQuestionFilter === 'wrong') return item.isWrong;
      if (resultQuestionFilter === 'correct') return item.isFull;
      return true;
    });

    return (
      <div className="max-w-4xl mx-auto py-6 px-4 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden p-6 sm:p-8">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8" />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 mb-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                Lượt làm bài #{viewingAttemptNum}
                {!attemptSummary.isUnlimited
                  ? ` / ${attemptSummary.maxAttempts}`
                  : ' • Không giới hạn'}
              </span>
              {isViewingOfficial && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Điểm chính thức ({attemptSummary.scoringPolicy === 'latest' ? 'Lần gần nhất' : 'Điểm cao nhất'})
                </span>
              )}
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              Bài Thi Đã Được Chấm Điểm Tự Động!
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Mã lượt nộp: <strong className="text-slate-700">{completedAttempt.id}</strong> | Thời
              gian nộp:{' '}
              {completedAttempt.submitTime
                ? new Date(completedAttempt.submitTime).toLocaleString('vi-VN')
                : 'Vừa xong'}
            </p>
            {canStudentReviewOrExportExam(exam, [safeCompletedAttempt, ...studentAttemptsHistory]).allowed && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setReviewPaperModalState({ open: true, autoPrint: false })}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>Xem lại đề thi đầy đủ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReviewPaperModalState({ open: true, autoPrint: true })}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  <span>Xuất đề ra file PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* Primary Score & Rank Card */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl mx-auto">
            <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-blue-50 border border-indigo-200 text-center shadow-xs flex flex-col justify-between">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                  Tổng điểm bài thi (Thang điểm {completedAttempt.maxScore || exam.totalPoints || 10})
                </span>
                <div className="text-5xl font-black text-indigo-600 my-2">
                  {completedAttempt.score !== undefined ? completedAttempt.score : '--'}
                  <span className="text-2xl text-slate-400 font-bold">
                    {' '}
                    / {completedAttempt.maxScore || exam.totalPoints || 10}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-slate-600 mt-3 pt-3 border-t border-indigo-100">
                <span>Tỷ lệ đạt: {completedAttempt.percentage ?? 0}%</span>
                <span>•</span>
                {completedAttempt.completionTimeSeconds !== undefined && (
                  <>
                    <span>Thời gian: {formatCompletionTime(completedAttempt.completionTimeSeconds)}</span>
                    <span>•</span>
                  </>
                )}
                <span
                  className={
                    completedAttempt.passed ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'
                  }
                >
                  {completedAttempt.passed ? 'ĐẠT YÊU CẦU' : 'CHƯA ĐẠT'}
                </span>
              </div>
            </div>

            {/* Live Rank & Leaderboard Card */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-orange-50 border border-amber-200 text-center shadow-xs flex flex-col justify-between">
              {leaderboardVisibilityStatus.isVisibleToStudents ? (
                <>
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      <Trophy className="w-4 h-4 text-amber-600" />
                      Thứ hạng hiện tại của bạn
                    </span>
                    <div className="text-4xl font-black text-amber-600 my-2">
                      {myLeaderboardEntry ? `#${myLeaderboardEntry.rank}` : '#1'}
                      <span className="text-lg text-slate-500 font-bold">
                        {' '}
                        / {Math.max(1, leaderboardEntries.length)} thí sinh
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Tổng số thí sinh có kết quả hợp lệ:{' '}
                      <strong className="text-slate-900">
                        {Math.max(1, leaderboardEntries.length)} học sinh
                      </strong>
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-amber-200/60">
                    <button
                      type="button"
                      onClick={() => setIsLeaderboardModalOpen(true)}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                    >
                      <Trophy className="w-4 h-4" />
                      <span>Xem Bảng xếp hạng (View Leaderboard)</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      <Lock className="w-4 h-4 text-amber-600" />
                      {leaderboardVisibilityStatus.statusLabel}
                    </span>
                    <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                      {leaderboardVisibilityStatus.reasonMessage}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-amber-200/60">
                    <button
                      type="button"
                      onClick={() => setIsLeaderboardModalOpen(true)}
                      className="w-full py-2 px-4 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-700" />
                      <span>Kiểm tra trạng thái Bảng xếp hạng</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Accuracy Counts Bar */}
          {(completedAttempt.mcqCorrectCount !== undefined ||
            completedAttempt.trueFalseCorrectStatementsCount !== undefined ||
            completedAttempt.shortAnswerCorrectCount !== undefined) && (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-center">
                <div className="text-[11px] font-bold text-indigo-800 uppercase">
                  Phần I • Trắc nghiệm 4 lựa chọn
                </div>
                <div className="text-xl font-black text-indigo-700 mt-1">
                  {completedAttempt.mcqCorrectCount ?? 0} câu đúng
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">0.25 điểm / câu đúng</div>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-100 text-center">
                <div className="text-[11px] font-bold text-purple-800 uppercase">
                  Phần II • Đúng / Sai (4 ý a,b,c,d)
                </div>
                <div className="text-xl font-black text-purple-700 mt-1">
                  {completedAttempt.trueFalseCorrectStatementsCount ?? 0} ý đúng
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  1ý: 0.1đ • 2ý: 0.25đ • 3ý: 0.5đ • 4ý: 1.0đ
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 text-center">
                <div className="text-[11px] font-bold text-emerald-800 uppercase">
                  Phần III • Trả lời ngắn (1–4 ký tự)
                </div>
                <div className="text-xl font-black text-emerald-700 mt-1">
                  {completedAttempt.shortAnswerCorrectCount ?? 0} câu đúng
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">0.25 điểm / câu đúng</div>
              </div>
            </div>
          )}

          {/* Section Breakdown Table */}
          {sectionScores.length > 0 && (
            <div className="mt-6 rounded-2xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>Bảng Điểm Chi Tiết Theo Phần</span>
                <span>Thang điểm 10.0</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {sectionScores.map(sec => (
                  <div
                    key={sec.sectionId}
                    className="px-4 py-3 flex items-center justify-between hover:bg-slate-50/80"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{sec.title}</div>
                      <div className="text-[11px] text-slate-500">
                        Hoàn thành chính xác: {sec.correctCount} / {sec.questionCount ?? sec.totalCount ?? 0} câu
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-black text-indigo-600">
                        {sec.earnedPoints ?? sec.score}
                      </span>
                      <span className="text-slate-400 font-semibold">
                        {' '}
                        / {sec.maxPoints ?? sec.maxScore} điểm
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Release Mode Notice (Always hides correct answers & solutions for students) */}
          <div className="mt-6">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3 text-xs text-amber-900">
              <Lock className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <div className="font-bold">Chỉ hiển thị kết quả và câu đúng / sai (Ẩn đáp án đúng)</div>
                <div className="text-amber-700 mt-0.5">
                  Bạn có thể xem tổng điểm và biết chính xác câu nào làm đúng, làm sai hoặc chưa trả lời.
                  Đáp án đúng và lời giải chi tiết được ẩn để đảm bảo tính bảo mật cho đề thi.
                </div>
              </div>
            </div>
          </div>

          {/* Question-level breakdown (Right / Wrong status only — NEVER reveals correct answers) */}
          {gradingResultsList.length > 0 && (
            <div className="mt-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Chi Tiết Đúng / Sai Từng Câu ({questionStatusItems.length} câu)
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setResultQuestionFilter('all')}
                    className={`px-3 py-1 rounded-lg font-semibold border transition cursor-pointer ${
                      resultQuestionFilter === 'all'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Tất cả ({questionStatusItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultQuestionFilter('wrong')}
                    className={`px-3 py-1 rounded-lg font-semibold border transition cursor-pointer ${
                      resultQuestionFilter === 'wrong'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    Câu sai / chưa đạt ({wrongOrIncompleteCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultQuestionFilter('correct')}
                    className={`px-3 py-1 rounded-lg font-semibold border transition cursor-pointer ${
                      resultQuestionFilter === 'correct'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    Câu đúng ({correctQuestionsCount})
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {filteredQuestionItems.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                    {resultQuestionFilter === 'wrong'
                      ? 'Xuất sắc! Bạn không có câu nào làm sai.'
                      : 'Chưa có câu nào trong nhóm lọc này.'}
                  </div>
                ) : (
                  filteredQuestionItems.map((item, listIdx) => {
                    const { q, idx, res, earned, maxPts, isPendingReview, isUnanswered, isFull, isPartial } = item;
                    const tfCorrectCnt = res?.trueFalseCorrectCount ?? res?.correctStatementsCount;
                    const prevItem = listIdx > 0 ? filteredQuestionItems[listIdx - 1] : undefined;
                    const stimulusGroup = q.stimulusGroupId
                      ? exam.stimulusGroups?.find(g => g.id === q.stimulusGroupId)
                      : undefined;
                    const showStimulusHeader = Boolean(
                      stimulusGroup && prevItem?.q.stimulusGroupId !== stimulusGroup.id
                    );
                    const studentRawAns =
                      res?.studentAnswer !== undefined
                        ? res.studentAnswer
                        : safeCompletedAttempt.answers?.[q.id];

                    const statusBadge = isPendingReview
                      ? { label: 'Chờ chấm tự luận', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' }
                      : isFull
                      ? { label: 'Đúng', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
                      : isPartial
                      ? { label: 'Đúng một phần', cls: 'bg-amber-100 text-amber-800 border-amber-200' }
                      : isUnanswered
                      ? { label: 'Chưa trả lời', cls: 'bg-slate-200 text-slate-700 border-slate-300' }
                      : { label: 'Sai', cls: 'bg-rose-100 text-rose-800 border-rose-200' };

                    return (
                      <React.Fragment key={q.id}>
                        {showStimulusHeader && stimulusGroup && (
                          <SharedStimulusCard group={stimulusGroup} collapsible compact />
                        )}
                        <div
                          className={`p-4 rounded-2xl border text-xs transition-all ${
                            isFull
                              ? 'bg-emerald-50/40 border-emerald-200'
                              : isPartial
                              ? 'bg-amber-50/40 border-amber-200'
                              : isPendingReview
                              ? 'bg-indigo-50/40 border-indigo-200'
                              : 'bg-rose-50/30 border-rose-200'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-md font-bold bg-white border border-slate-200 text-slate-800">
                                Câu {idx + 1}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-md font-bold border ${statusBadge.cls}`}
                              >
                                {statusBadge.label}
                              </span>
                              {tfCorrectCnt !== undefined && (
                                <span className="px-2 py-0.5 rounded-md font-bold bg-purple-100 text-purple-800">
                                  Đúng {tfCorrectCnt}/4 ý
                                </span>
                              )}
                            </div>
                            <span
                              className={`font-black text-sm ${
                                isFull
                                  ? 'text-emerald-700'
                                  : isPartial
                                  ? 'text-amber-700'
                                  : isPendingReview
                                  ? 'text-indigo-700'
                                  : 'text-rose-600'
                              }`}
                            >
                              +{earned} / {maxPts} đ
                            </span>
                          </div>

                          <div className="text-slate-800 font-medium mb-2 space-y-2.5">
                            <MathRenderer content={q.questionText || q.content || ''} />
                            <DiagramRenderer diagrams={q.diagrams} images={q.images} compact />
                          </div>

                          <div className="text-xs text-slate-600 bg-white/90 px-3 py-2.5 rounded-xl border border-slate-200/80 space-y-1.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <StudentAnswerDisplay
                                  question={q}
                                  rawAnswer={studentRawAns}
                                  prefixLabel="Đáp án bạn chọn:"
                                />
                              </div>
                              {!isFull && !isPendingReview && (
                                <span className="text-[11px] text-slate-400 italic shrink-0">
                                  Đáp án đúng đã được ẩn
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Multi-Attempt Summary & Attempt History Panel */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600" />
                <span>Lịch sử các lượt làm bài ({attemptSummary.totalAttemptsCount})</span>
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                {attemptSummary.isUnlimited
                  ? `Đã nộp: ${attemptSummary.completedCount} lượt • Không giới hạn`
                  : `Đã dùng: ${attemptSummary.completedCount}/${attemptSummary.maxAttempts} lượt • Còn lại: ${attemptSummary.remainingAttempts ?? 0}`}
              </span>
            </div>

            {attemptSummary.completedCount > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-white border border-emerald-200">
                  <div className="text-[11px] font-semibold text-emerald-700">
                    Điểm chính thức ({attemptSummary.scoringPolicy === 'latest' ? 'Gần nhất' : 'Cao nhất'})
                  </div>
                  <div className="text-lg font-black text-emerald-700 mt-0.5">
                    {attemptSummary.officialScore !== null ? `${attemptSummary.officialScore} đ` : '--'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500">Điểm cao nhất</div>
                  <div className="text-lg font-black text-indigo-700 mt-0.5">
                    {attemptSummary.highestScore !== null ? `${attemptSummary.highestScore} đ` : '--'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500">Điểm gần nhất</div>
                  <div className="text-lg font-black text-slate-800 mt-0.5">
                    {attemptSummary.latestScore !== null ? `${attemptSummary.latestScore} đ` : '--'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-500">Điểm trung bình</div>
                  <div className="text-lg font-black text-slate-800 mt-0.5">
                    {attemptSummary.averageScore !== null ? `${attemptSummary.averageScore} đ` : '--'}
                  </div>
                </div>
              </div>
            )}

            <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200 bg-white overflow-hidden">
              {attemptSummary.attemptsNewestFirst.map(attItem => {
                const isSelected = attItem.id === completedAttempt.id;
                const isOfficial = attItem.id === attemptSummary.officialAttemptId;
                const isInProg = attItem.status === 'in_progress';
                const attTime = attItem.submitTime || attItem.submittedAt || attItem.startTime || attItem.createdAt;
                return (
                  <div
                    key={attItem.id}
                    className={`px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">
                        Lượt #{attItem.attemptNumber || 1}
                      </span>
                      {isOfficial && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Điểm chính thức
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isInProg
                            ? 'bg-amber-100 text-amber-800'
                            : attItem.status === 'timeout'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {isInProg
                          ? 'Đang làm dở'
                          : attItem.status === 'timeout'
                          ? 'Hết giờ'
                          : 'Đã nộp'}
                      </span>
                      <span className="text-slate-500">
                        {attTime ? new Date(attTime).toLocaleString('vi-VN') : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-black text-indigo-700">
                        {typeof attItem.score === 'number'
                          ? `${attItem.score}/${attItem.maxScore || exam.totalPoints || 10} đ`
                          : '--'}
                      </span>
                      <button
                        type="button"
                        disabled={isSelected || loadingHistoryAttemptId === attItem.id}
                        onClick={() => handleViewHistoricalAttempt(attItem)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          isSelected
                            ? 'bg-indigo-600 text-white cursor-default'
                            : isInProg
                            ? 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer'
                        }`}
                      >
                        {loadingHistoryAttemptId === attItem.id
                          ? 'Đang tải...'
                          : isSelected
                          ? 'Đang xem'
                          : isInProg
                          ? 'Tiếp tục'
                          : 'Xem kết quả'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {retakeErrorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{retakeErrorMsg}</span>
              </div>
            )}

            {showRetakeConfirm && attemptSummary.canRetake && (
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-indigo-950">
                  <div className="font-bold">
                    Bắt đầu lượt làm bài mới (Lượt #{attemptSummary.totalAttemptsCount + 1})?
                  </div>
                  <div className="text-indigo-800 mt-0.5">
                    Lượt làm bài mới sẽ có thời gian đếm ngược mới và bài làm trắng hoàn toàn. Kết quả các lượt trước vẫn được lưu giữ nguyên vẹn.
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isStartingRetake}
                    onClick={() => setShowRetakeConfirm(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={isStartingRetake}
                    onClick={handleStartRetake}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isStartingRetake ? 'animate-spin' : ''}`} />
                    <span>{isStartingRetake ? 'Đang khởi tạo...' : 'Xác nhận làm lại'}</span>
                  </button>
                </div>
              </div>
            )}

            {!attemptSummary.canRetake && !attemptSummary.canResume && attemptSummary.blockedReasonMessage && (
              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{attemptSummary.blockedReasonMessage}</span>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {attemptSummary.canResume && attemptSummary.inProgressAttempt && (
              <button
                type="button"
                onClick={() => activateFreshInProgressAttempt(attemptSummary.inProgressAttempt!)}
                className="px-6 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Tiếp tục lượt #{attemptSummary.inProgressAttempt.attemptNumber || attemptSummary.totalAttemptsCount}</span>
              </button>
            )}
            {attemptSummary.canRetake && (
              <button
                type="button"
                disabled={isStartingRetake}
                onClick={() => setShowRetakeConfirm(true)}
                className="px-6 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${isStartingRetake ? 'animate-spin' : ''}`} />
                <span>
                  {isStartingRetake
                    ? 'Đang tạo lượt mới...'
                    : attemptSummary.isUnlimited
                    ? `Làm lại bài thi (Lượt #${attemptSummary.totalAttemptsCount + 1})`
                    : `Làm lại bài thi (Còn ${attemptSummary.remainingAttempts} lượt)`}
                </span>
              </button>
            )}
            {canStudentReviewOrExportExam(exam, [safeCompletedAttempt, ...studentAttemptsHistory]).allowed && (
              <button
                type="button"
                onClick={() => setReviewPaperModalState({ open: true, autoPrint: false })}
                className="px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Xem lại đề / Xuất PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsLeaderboardModalOpen(true)}
              className="px-6 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-md flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              <span>Xem Bảng xếp hạng kỳ thi</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-6 py-2.5 rounded-xl text-sm font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-md transition-colors cursor-pointer"
            >
              Quay lại Bảng điều khiển học sinh
            </button>
          </div>
        </div>

        {isLeaderboardModalOpen && (
          <ExamLeaderboardModal
            isOpen={isLeaderboardModalOpen}
            onClose={() => setIsLeaderboardModalOpen(false)}
            exam={exam}
            currentUserId={student.id}
            currentUserRole="student"
            currentStudent={student}
            students={[student]}
            initialAttempts={mergedAttemptsForLeaderboard}
          />
        )}

        {reviewPaperModalState.open &&
          canStudentReviewOrExportExam(exam, [safeCompletedAttempt, ...studentAttemptsHistory]).allowed && (
            <ExamPaperReviewModal
              isOpen={reviewPaperModalState.open}
              onClose={() => setReviewPaperModalState({ open: false, autoPrint: false })}
              exam={exam}
              viewerRole="student"
              attempt={safeCompletedAttempt}
              studentName={student.fullName}
              studentClassName={safeCompletedAttempt.className}
              callerUid={student.userId || student.id}
              autoStartPrint={reviewPaperModalState.autoPrint}
            />
          )}
      </div>
    );
  }

  // --- ACTIVE EXAM TAKING INTERFACE ---
  const currentAnswerItem = currentQuestion ? answers[currentQuestion.id] : undefined;
  const currentAnswerValue = currentAnswerItem?.answer ?? '';
  const isFlagged = currentAnswerItem?.markedForReview || false;
  const currentQType = currentQuestion
    ? currentQuestion.questionType || currentQuestion.type
    : 'single_choice';
  const isPart2FourStatementTF =
    currentQType === 'true_false' &&
    (currentSectionId === 'part_2_tf' ||
      isStandard10Pt ||
      (currentQuestion?.options && currentQuestion.options.length === 4) ||
      Boolean(currentQuestion?.statementAnswers));

  const currentTFMap = isPart2FourStatementTF
    ? parseTrueFalseAnswerRecord(currentAnswerValue)
    : {};

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {submitErrorMsg && !showSubmitModal && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start justify-between gap-3 shadow-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-rose-900">Không thể hoàn tất nộp bài</p>
              <p className="text-xs text-rose-700 mt-0.5">{submitErrorMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubmitErrorMsg(null)}
            className="text-xs font-semibold text-rose-700 hover:text-rose-900 shrink-0 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}
      {/* Top Floating Header */}
      <div className="sticky top-2 z-40 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200/90 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
            SE
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                {exam.title}
              </h1>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-indigo-100 text-indigo-800 border border-indigo-200">
                Lượt làm bài #{attempt?.attemptNumber || 1} ({formatMaxAttemptsLabel(exam)})
              </span>
              {isStandard10Pt && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">
                  Chuẩn 10 điểm
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span>{exam.subjectName}</span>
              <span>•</span>
              <span>
                Thí sinh: <strong>{student.fullName}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Autosave status indicator */}
        <div className="flex items-center gap-4">
          <div className="flex items-center space-x-1.5 text-xs">
            {saveStatus === 'saving' ? (
              <span className="text-amber-600 font-medium flex items-center gap-1">
                <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                Đang lưu...
              </span>
            ) : saveStatus === 'offline' ? (
              <span className="text-purple-600 font-semibold flex items-center gap-1 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                <WifiOff className="w-3.5 h-3.5" />
                Lưu cục bộ (Offline)
              </span>
            ) : saveStatus === 'error' ? (
              <span className="text-rose-600 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Lỗi kết nối
              </span>
            ) : (
              <span className="text-emerald-700 font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Đã lưu ({lastSavedTime})
              </span>
            )}
          </div>

          {/* Countdown Timer */}
          <div
            className={`px-3.5 py-1.5 rounded-xl border flex items-center gap-2 font-mono font-bold text-sm sm:text-base transition-colors ${
              timeRemainingSeconds <= 300
                ? 'bg-rose-50 border-rose-300 text-rose-600 animate-pulse'
                : 'bg-slate-900 border-slate-900 text-white'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatTime(timeRemainingSeconds)}</span>
          </div>

          {/* Submit button */}
          <button
            onClick={() => setShowSubmitModal(true)}
            className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Nộp bài</span>
          </button>
        </div>
      </div>

      {/* Section Navigation Bar for Standard 10-Point Exam */}
      {isStandard10Pt && (
        <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-2">
          {STANDARD_10PT_SECTIONS.map(sec => {
            const secQuestions = orderedQuestions.filter(
              q => inferStandardSectionId(q) === sec.id
            );
            const firstIdx = orderedQuestions.findIndex(
              q => inferStandardSectionId(q) === sec.id
            );
            const secAnswered = secQuestions.filter(q =>
              isQuestionAnswered(q, answers[q.id])
            ).length;
            const isCurrentSection = currentSectionId === sec.id;

            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  if (firstIdx >= 0 && exam.allowNavigation) setCurrentIndex(firstIdx);
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                  isCurrentSection
                    ? 'bg-indigo-50/90 border-indigo-500 text-indigo-950 shadow-xs'
                    : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{sec.title.split('—')[0].trim()}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {sec.questionCount} câu • Tối đa {sec.totalPoints} điểm
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    secAnswered === secQuestions.length && secQuestions.length > 0
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {secAnswered}/{secQuestions.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Focus loss / Anti-cheat alert notice */}
      {focusLossWarning && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-900 text-xs flex items-center justify-between gap-3 animate-bounce">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold">{focusLossWarning}</span>
          </div>
          <button
            onClick={() => setFocusLossWarning(null)}
            className="text-amber-700 hover:text-amber-900 font-bold px-2 py-0.5"
          >
            Đã hiểu
          </button>
        </div>
      )}

      {/* Main Examination Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Left 3 cols: Question Content & Input */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 flex flex-col justify-between min-h-[520px]">
          {currentQuestion ? (
            <div className="space-y-6">
              {/* Question header */}
              <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-2">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="px-3 py-1 rounded-lg text-xs font-bold bg-indigo-100 text-indigo-700">
                    Câu {currentIndex + 1} / {totalQuestions}
                  </span>
                  {currentSectionId && (
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700">
                      {currentSectionId === 'part_1_mcq'
                        ? 'Phần I: Trắc nghiệm (0.25đ)'
                        : currentSectionId === 'part_2_tf'
                        ? 'Phần II: Đúng/Sai 4 ý (Tối đa 1.0đ)'
                        : 'Phần III: Trả lời ngắn (0.25đ)'}
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      currentQuestion.difficulty === 'easy'
                        ? 'bg-emerald-100 text-emerald-700'
                        : currentQuestion.difficulty === 'medium'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {currentQuestion.difficulty === 'easy'
                      ? 'Dễ'
                      : currentQuestion.difficulty === 'medium'
                      ? 'Trung bình'
                      : 'Khó'}
                  </span>
                </div>

                {/* Mark for review toggle */}
                <button
                  type="button"
                  onClick={() => toggleMarkForReview(currentQuestion.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                    isFlagged
                      ? 'bg-amber-50 text-amber-700 border-amber-300'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Flag
                    className={`w-3.5 h-3.5 ${isFlagged ? 'fill-amber-500 text-amber-500' : ''}`}
                  />
                  <span>{isFlagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu câu này'}</span>
                </button>
              </div>

              {/* Shared Stimulus Panel (collapsible on mobile/desktop, remains accessible across linked questions) */}
              {currentStimulusContext && (
                <SharedStimulusCard
                  group={currentStimulusContext.group}
                  questionPositionInGroup={currentStimulusContext.positionInGroup}
                  totalQuestionsInGroup={currentStimulusContext.totalInGroup}
                  displayQuestionNumbers={currentStimulusContext.displayQuestionNumbers}
                  collapsible
                />
              )}

              {/* Question prompt text & diagrams with KaTeX MathRenderer and DiagramRenderer */}
              <div className="space-y-3">
                <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed font-sans">
                  <MathRenderer
                    content={currentQuestion.questionText || currentQuestion.content || ''}
                  />
                </div>

                <DiagramRenderer
                  diagrams={currentQuestion.diagrams}
                  images={currentQuestion.images}
                />
              </div>

              {/* Answer options based on Question Type */}
              <div className="pt-2">
                {/* 1. Standard Single-Choice MCQ (applies to both 'single_choice' and standard 'multiple_choice') */}
                {(currentQType === 'single_choice' || currentQType === 'multiple_choice') && (
                  <div
                    role="radiogroup"
                    aria-label={`Chọn một đáp án đúng cho câu ${currentIndex + 1}`}
                    className="space-y-2.5"
                  >
                    <p className="text-xs text-slate-500 font-medium mb-1">
                      Chọn 1 đáp án đúng nhất
                    </p>
                    {(() => {
                      const normalizedCurrent = normalizeSingleChoiceAnswer(currentAnswerValue);
                      const hasDirectIdMatch = Boolean(
                        normalizedCurrent && currentOptions.some(o => o.id === normalizedCurrent)
                      );
                      const isOptionsShuffled = Boolean(
                        attempt?.randomizedOptionsMap?.[currentQuestion.id]
                      );
                      const radioName = `exam_q_${currentQuestion.id}`;
                      return currentOptions.map((opt, oIdx) => {
                        const letter = String.fromCharCode(65 + oIdx);
                        const canonicalLabel = opt.label ? opt.label.toUpperCase() : '';
                        const optText = opt.text || opt.content || '';
                        const isSelected = Boolean(
                          normalizedCurrent &&
                            (hasDirectIdMatch
                              ? normalizedCurrent === opt.id
                              : (canonicalLabel &&
                                  normalizedCurrent.toUpperCase() === canonicalLabel) ||
                                (!isOptionsShuffled &&
                                  !canonicalLabel &&
                                  normalizedCurrent.toUpperCase() === letter) ||
                                (optText && normalizedCurrent === optText))
                        );
                        return (
                          <label
                            key={opt.id}
                            className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-all focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-1 ${
                              isSelected
                                ? 'bg-indigo-50/80 border-indigo-500 text-indigo-950 font-medium shadow-xs'
                                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <input
                              type="radio"
                              name={radioName}
                              value={opt.id}
                              checked={isSelected}
                              onChange={() => {
                                const nextVal = selectSingleChoiceOption(currentAnswerValue, opt.id, false);
                                handleAnswerChange(currentQuestion.id, nextVal);
                              }}
                              className="mt-1.5 h-4 w-4 text-indigo-600 border-slate-300 focus:ring-indigo-500 shrink-0 cursor-pointer"
                            />
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                                isSelected
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {letter}
                            </div>
                            <div className="text-sm flex-1 min-w-0 space-y-2 pt-0.5">
                              {(opt.text || opt.content) && (
                                <MathRenderer content={opt.text || opt.content || ''} />
                              )}
                              {opt.diagrams && opt.diagrams.length > 0 && (
                                <DiagramRenderer
                                  diagrams={opt.diagrams}
                                  compact
                                  variant="option"
                                />
                              )}
                            </div>
                          </label>
                        );
                      });
                    })()}
                  </div>
                )}

                {/* 3A. Part II Standardized 4-Statement True / False (a, b, c, d) */}
                {currentQType === 'true_false' && isPart2FourStatementTF && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 flex flex-wrap items-center justify-between gap-2 text-xs text-purple-900">
                      <span>
                        Hãy chọn <strong>Đúng</strong> hoặc <strong>Sai</strong> cho từng mệnh đề{' '}
                        <strong>a), b), c), d)</strong> dưới đây:
                      </span>
                      <span className="font-bold bg-white px-2.5 py-1 rounded-lg border border-purple-200 text-purple-700">
                        Đã chọn: {Object.keys(currentTFMap).length} / 4 ý
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {(['a', 'b', 'c', 'd'] as TrueFalseStatementKey[]).map((stmtKey, sIdx) => {
                        const opt = currentOptions[sIdx];
                        const selectedBool = currentTFMap[stmtKey];

                        return (
                          <div
                            key={stmtKey}
                            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 flex-1">
                              <span className="w-7 h-7 rounded-lg bg-purple-100 text-purple-800 font-black text-xs flex items-center justify-center shrink-0 mt-0.5 uppercase">
                                {stmtKey})
                              </span>
                              <div className="text-sm text-slate-800 leading-relaxed flex-1 min-w-0 space-y-2">
                                {(opt?.text || opt?.content || !(opt?.diagrams && opt.diagrams.length > 0)) && (
                                  <MathRenderer
                                    content={opt?.text || opt?.content || `Mệnh đề ${stmtKey}`}
                                  />
                                )}
                                {opt?.diagrams && opt.diagrams.length > 0 && (
                                  <DiagramRenderer
                                    diagrams={opt.diagrams}
                                    compact
                                    variant="option"
                                  />
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() =>
                                  handleTrueFalseStatementSelect(currentQuestion.id, stmtKey, true)
                                }
                                className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                                  selectedBool === true
                                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Đúng</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleTrueFalseStatementSelect(currentQuestion.id, stmtKey, false)
                                }
                                className={`px-4 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                                  selectedBool === false
                                    ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-rose-50 hover:border-rose-300'
                                }`}
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Sai</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3B. Legacy Single True / False */}
                {currentQType === 'true_false' && !isPart2FourStatementTF && (
                  <div className="grid grid-cols-2 gap-3 max-w-md">
                    {['true', 'false'].map(val => {
                      const isSelected = String(currentAnswerValue) === val;
                      const isTrue = val === 'true';
                      return (
                        <div
                          key={val}
                          onClick={() => handleAnswerChange(currentQuestion.id, val)}
                          className={`p-4 rounded-xl border text-center cursor-pointer transition-all ${
                            isSelected
                              ? isTrue
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold'
                                : 'bg-rose-50 border-rose-500 text-rose-900 font-bold'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span className="text-base">{isTrue ? 'ĐÚNG (True)' : 'SAI (False)'}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 4. Part III Short Answer / Fill in the blank / Numeric (1-4 chars enforced) */}
                {['fill_in_the_blank', 'numeric', 'short_answer'].includes(currentQType || '') && (
                  <div className="max-w-md space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700">
                        Nhập đáp án trả lời ngắn (1 – 4 ký tự):
                      </label>
                      <span
                        className={`text-xs font-mono font-bold px-2 py-0.5 rounded-md ${
                          typeof currentAnswerValue === 'string' &&
                          currentAnswerValue.trim().length > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {typeof currentAnswerValue === 'string' ? currentAnswerValue.length : 0} / 4
                        ký tự
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={4}
                      value={typeof currentAnswerValue === 'string' ? currentAnswerValue : ''}
                      onChange={e => handleShortAnswerChange(currentQuestion.id, e.target.value)}
                      placeholder="VD: 12, -3.5, 1/2..."
                      className="w-full px-4 py-3 text-base font-mono font-bold tracking-wider rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                    <p className="text-[11px] text-slate-500">
                      Quy định: Đáp án chứa tối đa <strong>4 ký tự</strong> (chữ số, dấu âm{' '}
                      <code>-</code>, dấu thập phân <code>.</code> hoặc <code>,</code>). Để trống
                      nếu bỏ qua câu hỏi này.
                    </p>
                    {shortAnswerWarning && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{shortAnswerWarning}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Essay */}
                {currentQType === 'essay' && (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Nội dung bài luận / lời giải chi tiết:
                    </label>
                    <textarea
                      rows={6}
                      value={typeof currentAnswerValue === 'string' ? currentAnswerValue : ''}
                      onChange={e => handleAnswerChange(currentQuestion.id, e.target.value)}
                      placeholder="Trình bày lời giải chi tiết..."
                      className="w-full p-4 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400">Không có câu hỏi nào.</div>
          )}

          {/* Navigation Controls bottom */}
          <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
              disabled={currentIndex === 0 || !exam.allowNavigation}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Câu trước</span>
            </button>

            <span className="text-xs text-slate-500 hidden sm:inline">
              Đã làm: <strong className="text-indigo-600">{answeredCount}</strong> /{' '}
              {totalQuestions} câu
            </span>

            <button
              onClick={() => setCurrentIndex(prev => Math.min(totalQuestions - 1, prev + 1))}
              disabled={currentIndex === totalQuestions - 1}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Câu sau</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right 1 col: Question Map Navigation & Summary */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Mục lục câu hỏi ({totalQuestions})
              </h3>
              <span className="text-xs font-bold text-indigo-600">{progressPercent}%</span>
            </div>

            {/* Progress bar */}
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Questions Grid 1..N */}
            <div className="grid grid-cols-5 gap-2 max-h-72 overflow-y-auto p-1">
              {orderedQuestions.map((q, idx) => {
                const ansItem = answers[q.id];
                const isAnswered = isQuestionAnswered(q, ansItem);
                const isMarked = ansItem?.markedForReview;
                const isCurrent = idx === currentIndex;
                const hasSharedGroup = Boolean(
                  q.stimulusGroupId && exam.stimulusGroups?.some(g => g.id === q.stimulusGroupId)
                );

                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      if (exam.allowNavigation || idx === currentIndex) {
                        setCurrentIndex(idx);
                      }
                    }}
                    disabled={!exam.allowNavigation && idx !== currentIndex}
                    title={hasSharedGroup ? `Câu ${idx + 1} (Có dữ kiện dùng chung)` : `Câu ${idx + 1}`}
                    className={`relative h-9 rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                      isCurrent ? 'ring-2 ring-indigo-600 ring-offset-2' : ''
                    } ${
                      isMarked
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : isAnswered
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {isMarked && (
                      <Flag className="w-2.5 h-2.5 fill-amber-500 text-amber-500 absolute top-1 right-1" />
                    )}
                    {hasSharedGroup && (
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full absolute bottom-1 left-1/2 -translate-x-1/2 ${
                          isAnswered ? 'bg-sky-200' : 'bg-sky-500'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Status Legend */}
            <div className="pt-3 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-sm bg-indigo-600 shrink-0" />
                <span>Đã trả lời ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-sm bg-amber-100 border border-amber-300 shrink-0" />
                <span>Đánh dấu xem lại ({flaggedCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-sm bg-slate-100 shrink-0" />
                <span>Chưa làm ({totalQuestions - answeredCount})</span>
              </div>
              {exam.stimulusGroups && exam.stimulusGroups.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="w-3.5 h-3.5 rounded-sm bg-slate-100 flex items-end justify-center pb-0.5 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                  </div>
                  <span>Thuộc nhóm dữ kiện chung ({exam.stimulusGroups.length} nhóm)</span>
                </div>
              )}
            </div>

            {/* Security notice */}
            <div className="pt-2">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Kỳ thi tự động chấm điểm ngay sau khi nộp bài. Mọi thao tác được đồng bộ thời
                  gian thực.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Submit Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-900">Xác Nhận Nộp Bài Thi</h3>
            <p className="text-xs text-slate-500 mt-1">
              Hệ thống sẽ chấm điểm tự động trên thang điểm {exam.totalPoints || 10} ngay sau khi
              bạn xác nhận nộp bài.
            </p>

            <div className="my-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-600">Tổng số câu hỏi:</span>
                <strong className="text-slate-900">{totalQuestions} câu</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-emerald-700">Đã trả lời:</span>
                <strong className="text-emerald-700">{answeredCount} câu</strong>
              </div>
              {totalQuestions - answeredCount > 0 && (
                <div className="flex justify-between text-rose-600 font-medium">
                  <span>Còn lại chưa làm:</span>
                  <strong>{totalQuestions - answeredCount} câu</strong>
                </div>
              )}
              {flaggedCount > 0 && (
                <div className="flex justify-between text-amber-600 font-medium">
                  <span>Đang đánh dấu xem lại:</span>
                  <strong>{flaggedCount} câu</strong>
                </div>
              )}
            </div>

            {totalQuestions - answeredCount > 0 && (
              <p className="text-xs text-amber-600 font-medium mb-4 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Bạn vẫn còn câu hỏi chưa trả lời!</span>
              </p>
            )}

            {submitErrorMsg && (
              <div className="p-3 mb-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{submitErrorMsg}</span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={() => handleFinalSubmit(false)}
                disabled={isSubmitting}
                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang chấm điểm...</span>
                  </>
                ) : (
                  <span>Đồng ý nộp bài</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
