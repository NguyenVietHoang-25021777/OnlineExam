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
  Wifi,
  WifiOff,
  AlertTriangle,
  Award,
  HelpCircle,
  ArrowLeft
} from 'lucide-react';
import { Examination, ExamAttempt, Question, StudentAnswerItem, Student } from '../../types';
import {
  getOrCreateExamAttempt,
  autosaveExamAnswers,
  submitExamAttempt,
  logExamMonitoringEvent
} from '../../services/dbService';

interface OnlineExamEngineProps {
  exam: Examination;
  student: Student;
  onFinishExam: (attempt: ExamAttempt) => void;
  onExit: () => void;
}

export const OnlineExamEngine: React.FC<OnlineExamEngineProps> = ({
  exam,
  student,
  onFinishExam,
  onExit
}) => {
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [loading, setLoading] = useState(true);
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

  // References for debounce and periodic autosave
  const saveTimeoutRef = useRef<any>(null);
  const pendingAnswersRef = useRef<Record<string, StudentAnswerItem>>({});
  const attemptRef = useRef<ExamAttempt | null>(null);
  attemptRef.current = attempt;

  // Initialize attempt
  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        setLoading(true);
        const userAttempt = await getOrCreateExamAttempt(exam, student.id, student.fullName);
        if (!isMounted) return;

        setAttempt(userAttempt);
        setAnswers(userAttempt.answers || {});
        pendingAnswersRef.current = userAttempt.answers || {};

        // If attempt was already submitted previously, show completed state
        if (userAttempt.status === 'submitted' || userAttempt.status === 'timeout') {
          setIsExamCompleted(true);
          setCompletedAttempt(userAttempt);
          setLoading(false);
          return;
        }

        // Calculate remaining seconds against server-authoritative deadline
        const deadlineTime = new Date(userAttempt.deadline).getTime();
        const now = Date.now();
        const diffSeconds = Math.max(0, Math.floor((deadlineTime - now) / 1000));
        setTimeRemainingSeconds(diffSeconds);
        setLastSavedTime(new Date().toLocaleTimeString('vi-VN'));
      } catch (err) {
        console.error('Failed to initialize exam attempt:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    init();

    return () => {
      isMounted = false;
    };
  }, [exam, student]);

  // Questions in randomized order for this attempt
  const orderedQuestions: Question[] = useMemo(() => {
    if (!attempt || !exam.questions) return exam.questions || [];
    const qMap = new Map(exam.questions.map(q => [q.id, q]));
    return attempt.randomizedQuestionIds
      .map(id => qMap.get(id))
      .filter((q): q is Question => q !== undefined);
  }, [attempt, exam.questions]);

  const currentQuestion = orderedQuestions[currentIndex] || orderedQuestions[0];

  // Options randomized order for current question
  const currentOptions = useMemo(() => {
    if (!currentQuestion || !currentQuestion.options) return [];
    if (!attempt?.randomizedOptionsMap || !attempt.randomizedOptionsMap[currentQuestion.id]) {
      return currentQuestion.options;
    }
    const order = attempt.randomizedOptionsMap[currentQuestion.id];
    const optMap = new Map(currentQuestion.options.map(o => [o.id, o]));
    return order.map(id => optMap.get(id)).filter(Boolean) as typeof currentQuestion.options;
  }, [currentQuestion, attempt]);

  // --- AUTOSAVE LOGIC ---
  const triggerAutosave = useCallback(
    async (latestAnswers: Record<string, StudentAnswerItem>) => {
      if (!attemptRef.current || attemptRef.current.status !== 'in_progress') return;
      setSaveStatus('saving');
      try {
        await autosaveExamAnswers(attemptRef.current.id, latestAnswers);
        setSaveStatus('saved');
        setLastSavedTime(new Date().toLocaleTimeString('vi-VN'));
      } catch (error) {
        console.error('Autosave failed:', error);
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
  const handleAnswerChange = (questionId: string, answerValue: string | string[]) => {
    if (isExamCompleted) return;

    setAnswers(prev => {
      const existing = prev[questionId];
      const updated: Record<string, StudentAnswerItem> = {
        ...prev,
        [questionId]: {
          questionId,
          answer: answerValue,
          markedForReview: existing?.markedForReview || false,
          updatedAt: new Date().toISOString()
        }
      };
      pendingAnswersRef.current = updated;

      // Debounce autosave 800ms
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => {
        triggerAutosave(updated);
      }, 800);

      return updated;
    });
  };

  const toggleMarkForReview = (questionId: string) => {
    setAnswers(prev => {
      const existing = prev[questionId];
      const updated: Record<string, StudentAnswerItem> = {
        ...prev,
        [questionId]: {
          questionId,
          answer: existing ? existing.answer : '',
          markedForReview: !existing?.markedForReview,
          updatedAt: new Date().toISOString()
        }
      };
      pendingAnswersRef.current = updated;
      triggerAutosave(updated);
      return updated;
    });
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

  // Countdown timer
  useEffect(() => {
    if (isExamCompleted || loading || !attempt) return;

    const timer = setInterval(() => {
      setTimeRemainingSeconds(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          // Auto submit when time expires
          handleFinalSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isExamCompleted, loading, attempt]);

  // --- BROWSER EVENT MONITORING (Anti-cheat telemetry) ---
  useEffect(() => {
    if (isExamCompleted || !attempt) return;

    let blurStartTime = 0;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        blurStartTime = Date.now();
        setFocusLossWarning('Hệ thống phát hiện bạn vừa rời khỏi tab bài thi! Hành động đã được ghi vào hồ sơ thi.');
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
    if (!attempt || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitErrorMsg(null);
    try {
      const finalAttempt = await submitExamAttempt(
        attempt.id,
        exam,
        pendingAnswersRef.current,
        isTimeout
      );
      setCompletedAttempt(finalAttempt);
      setIsExamCompleted(true);
      setShowSubmitModal(false);
      onFinishExam(finalAttempt);
    } catch (error: any) {
      console.error('Error submitting exam:', error);
      setSubmitErrorMsg(error?.message || 'Có lỗi khi nộp bài. Vui lòng kiểm tra lại kết nối mạng và thử lại!');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper formatting for timer
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Stats calculation
  const totalQuestions = orderedQuestions.length;
  const answeredCount = Object.values(answers).filter(
    a => a.answer !== '' && (Array.isArray(a.answer) ? a.answer.length > 0 : true)
  ).length;
  const flaggedCount = Object.values(answers).filter(a => a.markedForReview).length;
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  if (loading) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center p-8 bg-white rounded-2xl border border-slate-200">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4" />
        <h3 className="text-base font-bold text-slate-800">Đang chuẩn bị phòng thi bảo mật...</h3>
        <p className="text-xs text-slate-500 mt-1">
          Hệ thống đang đồng bộ đề thi cá nhân hóa và thiết lập cơ chế tự động sao lưu.
        </p>
      </div>
    );
  }

  // --- RESULT VIEW IF COMPLETED ---
  if (isExamCompleted && completedAttempt) {
    return (
      <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden text-center p-8">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <Award className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Bài Thi Đã Được Nộp Thành Công!</h2>
          <p className="text-xs text-slate-500 mt-1">
            Mã bài nộp: <strong className="text-slate-700">{completedAttempt.id}</strong> | Thời gian nộp:{' '}
            {completedAttempt.submitTime
              ? new Date(completedAttempt.submitTime).toLocaleString('vi-VN')
              : 'Vừa xong'}
          </p>

          {/* Score Card */}
          <div className="mt-8 p-6 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-100 max-w-md mx-auto">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
              Điểm số trắc nghiệm tự động
            </span>
            <div className="text-5xl font-black text-indigo-600 my-2">
              {completedAttempt.score !== undefined ? completedAttempt.score : '--'}
              <span className="text-xl text-slate-400 font-normal">
                /{completedAttempt.maxScore || exam.totalPoints}
              </span>
            </div>
            <div className="flex items-center justify-center gap-4 text-xs font-medium text-slate-600 mt-3 pt-3 border-t border-indigo-200/60">
              <span>Đạt: {completedAttempt.percentage || 0}%</span>
              <span>•</span>
              <span className={completedAttempt.passed ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                {completedAttempt.passed ? 'ĐẠT YÊU CẦU' : 'CHƯA ĐẠT'}
              </span>
            </div>
          </div>

          <div className="mt-8 flex justify-center gap-3">
            <button
              onClick={onExit}
              className="px-6 py-2.5 rounded-xl text-sm font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-md transition-colors"
            >
              Quay lại Bảng điều khiển học sinh
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- ACTIVE EXAM TAKING INTERFACE ---
  const currentAnswerItem = currentQuestion ? answers[currentQuestion.id] : undefined;
  const currentAnswerValue = currentAnswerItem?.answer || '';
  const isFlagged = currentAnswerItem?.markedForReview || false;

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Top Floating Header */}
      <div className="sticky top-2 z-40 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-slate-200/90 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
            SE
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
              {exam.title}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span>{exam.subjectName}</span>
              <span>•</span>
              <span>Thí sinh: <strong>{student.fullName}</strong></span>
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
            className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Nộp bài</span>
          </button>
        </div>
      </div>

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
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center space-x-2">
                  <span className="px-3 py-1 rounded-lg text-xs font-bold bg-indigo-100 text-indigo-700">
                    Câu {currentIndex + 1} / {totalQuestions}
                  </span>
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
                  <span className="text-xs text-slate-400 font-medium">
                    ({currentQuestion.points || 1} điểm)
                  </span>
                </div>

                {/* Mark for review toggle */}
                <button
                  type="button"
                  onClick={() => toggleMarkForReview(currentQuestion.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                    isFlagged
                      ? 'bg-amber-50 text-amber-700 border-amber-300'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Flag className={`w-3.5 h-3.5 ${isFlagged ? 'fill-amber-500 text-amber-500' : ''}`} />
                  <span>{isFlagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu câu này'}</span>
                </button>
              </div>

              {/* Question prompt text */}
              <div className="space-y-3">
                <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed whitespace-pre-line font-sans">
                  {currentQuestion.questionText || currentQuestion.content}
                </div>

                {/* Attached question image if any */}
                {currentQuestion.images && currentQuestion.images.length > 0 && (
                  <div className="my-3 max-w-md rounded-xl overflow-hidden border border-slate-200">
                    <img
                      src={currentQuestion.images[0]}
                      alt="Hình minh họa câu hỏi"
                      className="w-full object-contain max-h-64"
                    />
                  </div>
                )}
              </div>

              {/* Answer options based on Question Type */}
              <div className="pt-2">
                {/* 1. Single Choice */}
                {(currentQuestion.questionType || currentQuestion.type) === 'single_choice' && (
                  <div className="space-y-2.5">
                    {currentOptions.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const isSelected = currentAnswerValue === opt.id;
                      return (
                        <div
                          key={opt.id}
                          onClick={() => handleAnswerChange(currentQuestion.id, opt.id)}
                          className={`p-3.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-indigo-50/80 border-indigo-500 text-indigo-950 font-medium shadow-xs'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {letter}
                          </div>
                          <span className="text-sm flex-1">{opt.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 2. Multiple Choice */}
                {(currentQuestion.questionType || currentQuestion.type) === 'multiple_choice' && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-indigo-600 font-semibold mb-1">
                      (Có thể chọn nhiều đáp án)
                    </p>
                    {currentOptions.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const currentSelectedList = Array.isArray(currentAnswerValue)
                        ? (currentAnswerValue as string[])
                        : [];
                      const isSelected = currentSelectedList.includes(opt.id);

                      const toggleMulti = () => {
                        const nextList = isSelected
                          ? currentSelectedList.filter(id => id !== opt.id)
                          : [...currentSelectedList, opt.id];
                        handleAnswerChange(currentQuestion.id, nextList);
                      };

                      return (
                        <div
                          key={opt.id}
                          onClick={toggleMulti}
                          className={`p-3.5 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-indigo-50/80 border-indigo-500 text-indigo-950 font-medium shadow-xs'
                              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="rounded-sm text-indigo-600 focus:ring-indigo-500"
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
                          <span className="text-sm flex-1">{opt.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 3. True / False */}
                {(currentQuestion.questionType || currentQuestion.type) === 'true_false' && (
                  <div className="grid grid-cols-2 gap-3 max-w-md">
                    {['true', 'false'].map(val => {
                      const isSelected = currentAnswerValue === val;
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

                {/* 4. Fill in the blank / Numeric / Short answer */}
                {['fill_in_the_blank', 'numeric', 'short_answer'].includes(currentQuestion.questionType || currentQuestion.type || '') && (
                  <div className="max-w-md space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Nhập câu trả lời của bạn:
                    </label>
                    <input
                      type={(currentQuestion.questionType || currentQuestion.type) === 'numeric' ? 'number' : 'text'}
                      step="any"
                      value={typeof currentAnswerValue === 'string' ? currentAnswerValue : ''}
                      onChange={e => handleAnswerChange(currentQuestion.id, e.target.value)}
                      placeholder="Gõ đáp án tại đây..."
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                  </div>
                )}

                {/* 5. Essay */}
                {(currentQuestion.questionType || currentQuestion.type) === 'essay' && (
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
                    <div className="text-right text-[11px] text-slate-400">
                      Độ dài:{' '}
                      {typeof currentAnswerValue === 'string'
                        ? currentAnswerValue.trim().split(/\s+/).filter(Boolean).length
                        : 0}{' '}
                      từ
                    </div>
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
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Câu trước</span>
            </button>

            <span className="text-xs text-slate-500 hidden sm:inline">
              Đã làm: <strong className="text-indigo-600">{answeredCount}</strong> / {totalQuestions} câu
            </span>

            <button
              onClick={() => setCurrentIndex(prev => Math.min(totalQuestions - 1, prev + 1))}
              disabled={currentIndex === totalQuestions - 1}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center gap-1 transition-colors"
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
            <div className="grid grid-cols-5 gap-2 max-h-64 overflow-y-auto p-1">
              {orderedQuestions.map((q, idx) => {
                const ansItem = answers[q.id];
                const isAnswered =
                  ansItem &&
                  ansItem.answer !== '' &&
                  (Array.isArray(ansItem.answer) ? ansItem.answer.length > 0 : true);
                const isMarked = ansItem?.markedForReview;
                const isCurrent = idx === currentIndex;

                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      if (exam.allowNavigation || idx === currentIndex) {
                        setCurrentIndex(idx);
                      }
                    }}
                    disabled={!exam.allowNavigation && idx !== currentIndex}
                    className={`relative h-9 rounded-xl text-xs font-bold transition-all flex items-center justify-center ${
                      isCurrent
                        ? 'ring-2 ring-indigo-600 ring-offset-2'
                        : ''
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
            </div>

            {/* Security notice */}
            <div className="pt-2">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Kỳ thi bảo mật: Mọi thao tác rời trang được giám sát khách quan.</span>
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
              Bạn có chắc chắn muốn kết thúc bài thi và nộp kết quả ngay bây giờ không?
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
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={() => handleFinalSubmit(false)}
                disabled={isSubmitting}
                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5"
              >
                {isSubmitting ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang nộp...</span>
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
