import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  FileCheck,
  Search,
  CheckCircle,
  Layers,
  AlertTriangle,
  FileCode,
  Sparkles,
  KeyRound,
  Plus,
  Trash2,
  ShieldCheck,
  Scale,
} from 'lucide-react';
import {
  Examination,
  ExamResultReleaseMode,
  ExamTemplateType,
  Subject,
  Topic,
  Skill,
  ClassRoom,
  Question,
  PracticeCategory,
  SharedStimulusGroup,
  StandardExamSectionId,
  TrueFalseStatementKey,
  LeaderboardVisibilityMode,
} from '../../types';
import {
  PRACTICE_CATEGORY_META,
  getChaptersForSubject,
  getLessonsForChapter,
  normalizeClassificationForSave,
  resolvePracticeCategory,
} from '../../utils/practiceClassification';
import {
  balanceCustomExamQuestionPoints,
  calculateCustomExamPointDistribution,
  calculateTrueFalse4StatementScore,
  createBlankStandard10PtQuestions,
  CUSTOM_EXAM_DEFAULT_MAX_POINTS,
  ensureFourStatements,
  extractStatementAnswersMap,
  formatExamPoints,
  getOptionLabel,
  getOptionText,
  getQuestionStem,
  getQuestionType,
  inferStandardSectionId,
  isCustomExamPointsAutoBalanced,
  STANDARD_10PT_SECTIONS,
  TRUE_FALSE_STATEMENT_KEYS,
  validateExaminationForPublish,
  validateShortAnswerInput,
} from '../../utils/examStandard';
import {
  linkQuestionToGroup,
  syncQuestionsAndStimulusGroups,
  unlinkQuestionFromGroup,
} from '../../utils/sharedStimulus';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { SharedStimulusCard } from '../common/SharedStimulusCard';
import { SharedStimulusManager } from '../common/SharedStimulusManager';
import {
  OptionImageInput,
  PasteableQuestionTextarea,
} from '../common/PasteableQuestionFields';
import { LatexImportModal } from '../questions/LatexImportModal';

interface ExamEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam?: Examination | null;
  initialTemplateType?: ExamTemplateType;
  isHomeworkQuizMode?: boolean;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  classes: ClassRoom[];
  bankQuestions: Question[];
  onSave: (examData: any) => Promise<void>;
  isSaving?: boolean;
}

function formatDeadlineForDatetimeLocal(raw?: string): string {
  if (!raw) return '';
  // Already in YYYY-MM-DDTHH:mm local format
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return raw;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export const ExamEditorModal: React.FC<ExamEditorModalProps> = ({
  isOpen,
  onClose,
  exam,
  initialTemplateType,
  isHomeworkQuizMode = false,
  subjects,
  topics,
  skills,
  classes,
  bankQuestions,
  onSave,
  isSaving = false,
}) => {
  const isQuizHomework = Boolean(isHomeworkQuizMode || exam?.isHomeworkQuiz);
  const [activeTab, setActiveTab] = useState<'settings' | 'questions' | 'answer_keys' | 'preview'>('settings');
  const [title, setTitle] = useState(exam?.title || '');
  const [description, setDescription] = useState(exam?.description || '');
  const [examTemplateType, setExamTemplateType] = useState<ExamTemplateType>(
    exam?.examTemplateType || exam?.templateType || initialTemplateType || (isQuizHomework ? 'custom' : 'standard_10pt')
  );
  const [practiceCategory, setPracticeCategory] = useState<PracticeCategory>(
    exam
      ? resolvePracticeCategory(exam)
      : isQuizHomework
      ? 'classroom_topic'
      : (initialTemplateType || 'standard_10pt') === 'standard_10pt'
      ? 'thptqg'
      : 'classroom_topic'
  );
  const [curriculumChapterId, setCurriculumChapterId] = useState<string>(
    exam?.curriculumChapterId || ''
  );
  const [curriculumLessonId, setCurriculumLessonId] = useState<string>(
    exam?.curriculumLessonId || ''
  );
  const [resultReleaseMode, setResultReleaseMode] = useState<ExamResultReleaseMode>('score_only');
  const [maxAttempts, setMaxAttempts] = useState<number>(
    exam?.maxAttempts === 0 ? 3 : exam?.maxAttempts || 1
  );
  const [isUnlimitedAttempts, setIsUnlimitedAttempts] = useState<boolean>(
    exam?.maxAttempts === 0
  );
  const [attemptScoringPolicy, setAttemptScoringPolicy] = useState<'highest' | 'latest'>(
    exam?.attemptScoringPolicy === 'latest' ? 'latest' : 'highest'
  );
  const [allowLateSubmission, setAllowLateSubmission] = useState<boolean>(exam?.allowLateSubmission ?? false);
  const [allowReviewAttempts, setAllowReviewAttempts] = useState<boolean>(exam?.allowReviewAttempts ?? true);
  const [passingScore, setPassingScore] = useState<string>(
    typeof exam?.passingScore === 'number' ? String(exam.passingScore) : ''
  );
  const [gradeLevel, setGradeLevel] = useState<string>(exam?.gradeLevel || '');
  const [leaderboardVisibility, setLeaderboardVisibility] = useState<LeaderboardVisibilityMode>(
    exam?.leaderboardVisibility || 'immediate'
  );
  const [resultsPublished, setResultsPublished] = useState<boolean>(
    exam?.resultsPublished !== undefined
      ? exam.resultsPublished
      : exam?.leaderboardVisibility === 'manual_publish'
      ? false
      : true
  );
  const [subjectId, setSubjectId] = useState(exam?.subjectId || subjects[0]?.id || '');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(
    exam?.classIds || (classes.length > 0 ? [classes[0].id] : [])
  );
  const [durationMinutes, setDurationMinutes] = useState(exam?.durationMinutes || 90);
  const [totalPoints, setTotalPoints] = useState(
    (exam?.examTemplateType || exam?.templateType || initialTemplateType) === 'standard_10pt'
      ? 10
      : exam?.totalPoints || 10
  );
  const [autoBalanceCustomPoints, setAutoBalanceCustomPoints] = useState<boolean>(() => {
    if (!exam || !exam.questions || exam.questions.length === 0) return true;
    const tpl = exam.examTemplateType || exam.templateType || 'custom';
    if (tpl !== 'custom') return true;
    return isCustomExamPointsAutoBalanced(exam.questions, CUSTOM_EXAM_DEFAULT_MAX_POINTS);
  });
  const [status, setStatus] = useState<'draft' | 'active' | 'scheduled' | 'published'>(
    exam?.status === 'archived' || exam?.status === 'completed' || exam?.status === 'closed'
      ? 'active'
      : exam?.status || 'active'
  );
  const [deadline, setDeadline] = useState(() => formatDeadlineForDatetimeLocal(exam?.deadline));
  const [shuffleQuestions, setShuffleQuestions] = useState(exam?.shuffleQuestions ?? false);
  const [shuffleOptions, setShuffleOptions] = useState(exam?.shuffleOptions ?? false);
  const [allowNavigation, setAllowNavigation] = useState(exam?.allowNavigation ?? true);

  // Working list of exam questions & shared stimulus groups
  const [examQuestions, setExamQuestions] = useState<Question[]>(() => {
    if (exam?.questions && exam.questions.length > 0) {
      return JSON.parse(JSON.stringify(exam.questions));
    }
    return [];
  });
  const [stimulusGroups, setStimulusGroups] = useState<SharedStimulusGroup[]>(() => {
    if (exam?.stimulusGroups && exam.stimulusGroups.length > 0) {
      return JSON.parse(JSON.stringify(exam.stimulusGroups));
    }
    return [];
  });

  const [activeSectionFilter, setActiveSectionFilter] = useState<'all' | StandardExamSectionId>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState<string>('all');
  const [filterTopic, setFilterTopic] = useState<string>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLatexModalOpen, setIsLatexModalOpen] = useState(false);

  // Re-initialize form state whenever modal opens or target exam changes (safe when persistently mounted)
  useEffect(() => {
    if (!isOpen) return;
    const quizMode = Boolean(isHomeworkQuizMode || exam?.isHomeworkQuiz);
    const nextTemplate: ExamTemplateType =
      exam?.examTemplateType || exam?.templateType || initialTemplateType || (quizMode ? 'custom' : 'standard_10pt');

    setActiveTab('settings');
    setTitle(exam?.title || '');
    setDescription(exam?.description || '');
    setExamTemplateType(nextTemplate);
    setPracticeCategory(
      exam
        ? resolvePracticeCategory(exam)
        : quizMode
        ? 'classroom_topic'
        : (initialTemplateType || 'standard_10pt') === 'standard_10pt'
        ? 'thptqg'
        : 'classroom_topic'
    );
    setCurriculumChapterId(exam?.curriculumChapterId || '');
    setCurriculumLessonId(exam?.curriculumLessonId || '');
    setResultReleaseMode('score_only');
    setMaxAttempts(exam?.maxAttempts === 0 ? 3 : exam?.maxAttempts || 1);
    setIsUnlimitedAttempts(exam?.maxAttempts === 0);
    setAttemptScoringPolicy(exam?.attemptScoringPolicy === 'latest' ? 'latest' : 'highest');
    setAllowLateSubmission(exam?.allowLateSubmission ?? false);
    setAllowReviewAttempts(exam?.allowReviewAttempts ?? true);
    setPassingScore(typeof exam?.passingScore === 'number' ? String(exam.passingScore) : '');
    setGradeLevel(exam?.gradeLevel || '');
    setLeaderboardVisibility(exam?.leaderboardVisibility || 'immediate');
    setResultsPublished(
      exam?.resultsPublished !== undefined
        ? exam.resultsPublished
        : exam?.leaderboardVisibility === 'manual_publish'
        ? false
        : true
    );
    setSubjectId(exam?.subjectId || subjects[0]?.id || '');
    setSelectedClassIds(exam?.classIds || (classes.length > 0 ? [classes[0].id] : []));
    setDurationMinutes(exam?.durationMinutes || 90);
    setTotalPoints(nextTemplate === 'standard_10pt' ? 10 : exam?.totalPoints || 10);
    setAutoBalanceCustomPoints(
      !exam || !exam.questions || exam.questions.length === 0
        ? true
        : nextTemplate !== 'custom'
        ? true
        : isCustomExamPointsAutoBalanced(exam.questions, CUSTOM_EXAM_DEFAULT_MAX_POINTS)
    );
    setStatus(
      exam?.status === 'archived' || exam?.status === 'completed' || exam?.status === 'closed'
        ? 'active'
        : exam?.status || 'active'
    );
    setDeadline(formatDeadlineForDatetimeLocal(exam?.deadline));
    setShuffleQuestions(exam?.shuffleQuestions ?? false);
    setShuffleOptions(exam?.shuffleOptions ?? false);
    setAllowNavigation(exam?.allowNavigation ?? true);
    setExamQuestions(
      exam?.questions && exam.questions.length > 0 ? JSON.parse(JSON.stringify(exam.questions)) : []
    );
    setStimulusGroups(
      exam?.stimulusGroups && exam.stimulusGroups.length > 0
        ? JSON.parse(JSON.stringify(exam.stimulusGroups))
        : []
    );
    setActiveSectionFilter('all');
    setSearchTerm('');
    setFilterDifficulty('all');
    setFilterTopic('all');
    setErrorMsg(null);
    setIsLatexModalOpen(false);
  }, [isOpen, exam?.id, initialTemplateType, isHomeworkQuizMode]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === subjectId),
    [subjects, subjectId]
  );

  // Normalize points & sectionIds (standard_10pt fixed weights or custom weighted 10pt auto-balance)
  const normalizedExamQuestions = useMemo(() => {
    const orderMap: Record<StandardExamSectionId, number> = {
      part_1_mcq: 1,
      part_2_tf: 2,
      part_3_short: 3,
    };
    let list = [...examQuestions].map((q) => {
      const secId = inferStandardSectionId(q);
      const pts =
        examTemplateType === 'standard_10pt'
          ? secId === 'part_2_tf'
            ? 1.0
            : 0.25
          : Number(q.points || 1);
      return {
        ...q,
        sectionId: secId,
        points: pts,
      };
    });

    if (examTemplateType === 'standard_10pt') {
      list.sort((a, b) => {
        const sa = orderMap[a.sectionId || 'part_1_mcq'];
        const sb = orderMap[b.sectionId || 'part_1_mcq'];
        return sa - sb;
      });
    } else if (autoBalanceCustomPoints && list.length > 0) {
      list = balanceCustomExamQuestionPoints(list, CUSTOM_EXAM_DEFAULT_MAX_POINTS);
    }

    return list.map((q, idx) => ({
      ...q,
      order: idx + 1,
    }));
  }, [examQuestions, examTemplateType, autoBalanceCustomPoints]);

  const customPointDistribution = useMemo(
    () =>
      calculateCustomExamPointDistribution(
        normalizedExamQuestions,
        CUSTOM_EXAM_DEFAULT_MAX_POINTS
      ),
    [normalizedExamQuestions]
  );

  const handleToggleAutoBalance = (enabled: boolean) => {
    if (enabled) {
      setAutoBalanceCustomPoints(true);
      setTotalPoints(CUSTOM_EXAM_DEFAULT_MAX_POINTS);
      setExamQuestions((prev) =>
        prev.length > 0
          ? balanceCustomExamQuestionPoints(prev, CUSTOM_EXAM_DEFAULT_MAX_POINTS)
          : prev
      );
    } else {
      // Materialize currently balanced points onto question objects so manual edits start cleanly
      setExamQuestions((prev) =>
        prev.length > 0
          ? balanceCustomExamQuestionPoints(prev, CUSTOM_EXAM_DEFAULT_MAX_POINTS)
          : prev
      );
      setAutoBalanceCustomPoints(false);
    }
  };

  const handleRebalanceNow = () => {
    setAutoBalanceCustomPoints(true);
    setTotalPoints(CUSTOM_EXAM_DEFAULT_MAX_POINTS);
    setExamQuestions((prev) =>
      prev.length > 0
        ? balanceCustomExamQuestionPoints(prev, CUSTOM_EXAM_DEFAULT_MAX_POINTS)
        : prev
    );
  };

  // Real-time publish validation
  const publishValidation = useMemo(() => {
    const expectedTotal =
      examTemplateType === 'standard_10pt' || autoBalanceCustomPoints
        ? CUSTOM_EXAM_DEFAULT_MAX_POINTS
        : totalPoints;
    return validateExaminationForPublish({
      examTemplateType,
      templateType: examTemplateType,
      totalPoints: expectedTotal,
      questions: normalizedExamQuestions,
    });
  }, [examTemplateType, autoBalanceCustomPoints, totalPoints, normalizedExamQuestions]);

  // Filter bank questions
  const availableBankQuestions = useMemo(() => {
    return bankQuestions.filter((q) => {
      if (q.status && q.status !== 'approved') return false;
      if (subjectId && q.subjectId && q.subjectId !== subjectId) return false;
      if (filterDifficulty !== 'all' && q.difficulty !== filterDifficulty) return false;
      if (filterTopic !== 'all' && q.topicId !== filterTopic) return false;
      if (activeSectionFilter !== 'all' && inferStandardSectionId(q) !== activeSectionFilter) {
        return false;
      }
      if (searchTerm) {
        const text = getQuestionStem(q).toLowerCase();
        if (!text.includes(searchTerm.toLowerCase())) return false;
      }
      return true;
    });
  }, [bankQuestions, subjectId, filterDifficulty, filterTopic, activeSectionFilter, searchTerm]);

  const isQuestionInExam = (qId: string) =>
    examQuestions.some((q) => q.id === qId || q.questionId === qId);

  const toggleBankQuestion = (bankQ: Question) => {
    setErrorMsg(null);
    if (isQuestionInExam(bankQ.id)) {
      setExamQuestions((prev) =>
        prev.filter((q) => q.id !== bankQ.id && q.questionId !== bankQ.id)
      );
      return;
    }

    const secId = inferStandardSectionId(bankQ);
    if (examTemplateType === 'standard_10pt') {
      const currentInSec = normalizedExamQuestions.filter((q) => q.sectionId === secId).length;
      const limit = secId === 'part_1_mcq' ? 18 : secId === 'part_2_tf' ? 4 : 6;
      if (currentInSec >= limit) {
        // Check if there is an empty placeholder slot in this section we can replace
        const emptySlotIdx = examQuestions.findIndex(
          (q) => inferStandardSectionId(q) === secId && !getQuestionStem(q)
        );
        if (emptySlotIdx !== -1) {
          const clone = JSON.parse(JSON.stringify(bankQ)) as Question;
          clone.sectionId = secId;
          clone.points = secId === 'part_2_tf' ? 1.0 : 0.25;
          setExamQuestions((prev) => {
            const copy = [...prev];
            copy[emptySlotIdx] = clone;
            return copy;
          });
          return;
        }
        setErrorMsg(
          `Phần này đã đủ số lượng câu tối đa (${limit} câu) theo cấu trúc đề chuẩn 10 điểm.`
        );
        return;
      }
    }

    const clone = JSON.parse(JSON.stringify(bankQ)) as Question;
    clone.sectionId = secId;
    clone.points =
      examTemplateType === 'standard_10pt'
        ? secId === 'part_2_tf'
          ? 1.0
          : 0.25
        : Number(clone.points || 1);
    if (secId === 'part_2_tf') {
      clone.options = ensureFourStatements(clone.options, clone.statementAnswers);
    }
    setExamQuestions((prev) => [...prev, clone]);
  };

  // Fill remaining slots for Standard 10-Point Exam (18 MCQ + 4 TF + 6 Short = 28 questions)
  const handleFillStandard10PtSlots = (autoPickFromBank: boolean = false) => {
    setErrorMsg(null);
    const subName = selectedSubject?.name || 'Toán học';
    const existingBySec: Record<StandardExamSectionId, Question[]> = {
      part_1_mcq: normalizedExamQuestions.filter((q) => q.sectionId === 'part_1_mcq'),
      part_2_tf: normalizedExamQuestions.filter((q) => q.sectionId === 'part_2_tf'),
      part_3_short: normalizedExamQuestions.filter((q) => q.sectionId === 'part_3_short'),
    };

    const usedIds = new Set(examQuestions.map((q) => q.id));

    const fillSection = (
      secId: StandardExamSectionId,
      targetCount: number,
      defaultPoints: number
    ): Question[] => {
      const current = [...existingBySec[secId]].slice(0, targetCount);

      if (autoPickFromBank && current.length < targetCount) {
        const candidates = bankQuestions.filter(
          (bq) =>
            (!subjectId || bq.subjectId === subjectId) &&
            inferStandardSectionId(bq) === secId &&
            !usedIds.has(bq.id)
        );
        for (const cand of candidates) {
          if (current.length >= targetCount) break;
          usedIds.add(cand.id);
          const clone = JSON.parse(JSON.stringify(cand)) as Question;
          clone.sectionId = secId;
          clone.points = defaultPoints;
          if (secId === 'part_2_tf') {
            clone.options = ensureFourStatements(clone.options, clone.statementAnswers);
          }
          current.push(clone);
        }
      }

      // Fill any still-missing slots with blank editable questions (never duplicating existing questions)
      const blankPool = createBlankStandard10PtQuestions(subjectId, subName).filter(
        (b) => b.sectionId === secId
      );
      while (current.length < targetCount) {
        const slotIndex = current.length;
        const templateQ = blankPool[slotIndex] || blankPool[0];
        const uniqueId = `std_${secId}_q${slotIndex + 1}_${Date.now()}_${Math.random()
          .toString(36)
          .slice(2, 5)}`;
        current.push({
          ...templateQ,
          id: uniqueId,
          questionId: uniqueId,
        });
      }

      return current;
    };

    const nextQuestions = [
      ...fillSection('part_1_mcq', 18, 0.25),
      ...fillSection('part_2_tf', 4, 1.0),
      ...fillSection('part_3_short', 6, 0.25),
    ];

    setExamQuestions(nextQuestions);
    setExamTemplateType('standard_10pt');
    setTotalPoints(10);
  };

  const handleAddSingleQuestion = (secId: StandardExamSectionId) => {
    const subName = selectedSubject?.name || 'Toán học';
    const isTf = secId === 'part_2_tf';
    const isShort = secId === 'part_3_short';
    const uniqueId = `q_${secId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    const newQ: Question = {
      id: uniqueId,
      questionId: uniqueId,
      sectionId: secId,
      subjectId,
      subjectName: subName,
      questionType: isTf ? 'true_false' : isShort ? 'short_answer' : 'single_choice',
      type: isTf ? 'true_false' : isShort ? 'short_answer' : 'multiple_choice',
      difficulty: 'medium',
      questionText: '',
      content: '',
      points: isTf ? 1.0 : 0.25,
      options: isTf
        ? ensureFourStatements()
        : isShort
        ? []
        : [
            { id: 'A', label: 'A', text: '', content: '', isCorrect: true },
            { id: 'B', label: 'B', text: '', content: '', isCorrect: false },
            { id: 'C', label: 'C', text: '', content: '', isCorrect: false },
            { id: 'D', label: 'D', text: '', content: '', isCorrect: false },
          ],
      statementAnswers: isTf ? { a: true, b: false, c: true, d: false } : undefined,
      correctAnswer: isTf
        ? 'a: Đúng, b: Sai, c: Đúng, d: Sai'
        : isShort
        ? ''
        : 'A',
      acceptedAnswers: isShort ? [] : undefined,
      maxLength: isShort ? 4 : undefined,
      createdAt: now,
      updatedAt: now,
    };

    setExamQuestions((prev) => [...prev, newQ]);
  };

  const updateExamQuestion = (qId: string, updater: (prev: Question) => Question) => {
    setExamQuestions((prev) =>
      prev.map((q) => (q.id === qId ? updater(q) : q))
    );
  };

  const removeExamQuestion = (qId: string) => {
    setExamQuestions((prev) => prev.filter((q) => q.id !== qId));
  };

  const handleImportFromLatex = (
    importedList: Partial<Question>[],
    importedStimulusGroups?: SharedStimulusGroup[]
  ) => {
    const nowTs = Date.now();
    const now = new Date().toISOString();
    const subName = selectedSubject?.name || 'Toán học';

    const groupIdRemap = new Map<string, string>();
    const remappedImportedGroups: SharedStimulusGroup[] = (
      importedStimulusGroups || []
    ).map((g, gIdx) => {
      const freshId = `stim_latex_${nowTs}_${gIdx}`;
      groupIdRemap.set(g.id, freshId);
      return {
        ...g,
        id: freshId,
        linkedQuestionIds: [],
        updatedAt: now,
      };
    });

    const converted: Question[] = importedList.map((item, idx) => {
      const uid = `latex_exm_${nowTs}_${idx}`;
      const secId =
        item.sectionId ||
        (item.type === 'true_false' || item.questionType === 'true_false'
          ? 'part_2_tf'
          : item.type === 'short_answer' || item.questionType === 'short_answer'
          ? 'part_3_short'
          : 'part_1_mcq');
      const stem = (item.content || item.questionText || '').trim();
      const remappedStimulusId = item.stimulusGroupId
        ? groupIdRemap.get(item.stimulusGroupId) || item.stimulusGroupId
        : undefined;

      return {
        id: uid,
        questionId: uid,
        sectionId: secId,
        subjectId: item.subjectId || subjectId,
        subjectName: item.subjectName || subName,
        questionType:
          secId === 'part_2_tf'
            ? 'true_false'
            : secId === 'part_3_short'
            ? 'short_answer'
            : 'single_choice',
        type:
          secId === 'part_2_tf'
            ? 'true_false'
            : secId === 'part_3_short'
            ? 'short_answer'
            : 'multiple_choice',
        difficulty: item.difficulty || 'medium',
        questionText: stem,
        content: stem,
        latexSource: item.latexSource || stem,
        options: item.options || [],
        statementAnswers: item.statementAnswers,
        correctAnswer: item.correctAnswer,
        acceptedAnswers: item.acceptedAnswers,
        explanation: item.explanation || '',
        diagrams: item.diagrams,
        images: item.images,
        ...(remappedStimulusId
          ? {
              stimulusGroupId: remappedStimulusId,
              hasSharedStimulus: true,
              ...(typeof item.stimulusQuestionIndex === 'number'
                ? { stimulusQuestionIndex: item.stimulusQuestionIndex }
                : {}),
            }
          : {}),
        points: secId === 'part_2_tf' ? 1.0 : 0.25,
        createdAt: now,
        updatedAt: now,
      };
    });

    const existingNonBlank = examQuestions.filter(
      (q) =>
        getQuestionStem(q).length > 0 ||
        (Array.isArray(q.diagrams) && q.diagrams.length > 0) ||
        (Array.isArray(q.images) && q.images.length > 0)
    );
    const mergedQuestions = [...existingNonBlank, ...converted];
    const mergedGroups = [...stimulusGroups, ...remappedImportedGroups];
    const synced = syncQuestionsAndStimulusGroups(mergedGroups, mergedQuestions);
    setExamQuestions(synced.questions);
    setStimulusGroups(synced.stimulusGroups);
    setActiveTab('questions');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Vui lòng nhập tên kỳ thi / bài kiểm tra.');
      return;
    }
    if (!subjectId) {
      setErrorMsg('Vui lòng chọn môn học.');
      return;
    }
    if (selectedClassIds.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 lớp học để giao đề thi.');
      return;
    }
    if (normalizedExamQuestions.length === 0) {
      setErrorMsg('Vui lòng thêm câu hỏi cho đề thi (từ Ngân hàng, từ LaTeX hoặc tạo khung 28 câu).');
      return;
    }

    // If publishing (active / scheduled / published), enforce strict pre-publish validation
    if (['active', 'scheduled', 'published'].includes(status)) {
      if (!publishValidation.valid) {
        setErrorMsg(
          publishValidation.issues[0]?.message ||
            'Đề thi chưa hoàn thiện cấu trúc hoặc đáp án để xuất bản.'
        );
        return;
      }
    }

    const classNames = selectedClassIds.map(
      (cid) => classes.find((c) => c.id === cid)?.name || 'Lớp học'
    );

    const rawQuestionsSnapshot: Question[] = normalizedExamQuestions.map((q, idx) => {
      const stem = getQuestionStem(q);
      const qType = getQuestionType(q);
      const secId = inferStandardSectionId(q);
      const pts =
        examTemplateType === 'standard_10pt'
          ? secId === 'part_2_tf'
            ? 1.0
            : 0.25
          : Number(q.points || 1);

      return {
        ...q,
        order: idx + 1,
        sectionId: secId,
        questionText: stem,
        content: stem,
        questionType: qType,
        type: qType === 'single_choice' ? 'multiple_choice' : qType,
        points: pts,
      };
    });

    const finalQuestionsSnapshot: Question[] =
      examTemplateType === 'custom' && autoBalanceCustomPoints
        ? balanceCustomExamQuestionPoints(rawQuestionsSnapshot, CUSTOM_EXAM_DEFAULT_MAX_POINTS)
        : rawQuestionsSnapshot;

    const computedSnapshotTotal =
      Math.round(
        finalQuestionsSnapshot.reduce((sum, q) => sum + Number(q.points || 0), 0) * 100
      ) / 100;

    const finalTotalPoints =
      examTemplateType === 'standard_10pt'
        ? 10
        : autoBalanceCustomPoints
        ? CUSTOM_EXAM_DEFAULT_MAX_POINTS
        : computedSnapshotTotal > 0
        ? computedSnapshotTotal
        : Number(totalPoints || 10);

    const syncedForSave = syncQuestionsAndStimulusGroups(stimulusGroups, finalQuestionsSnapshot);

    const classificationCheck = normalizeClassificationForSave({
      practiceCategory,
      subjectId,
      gradeLevel,
      curriculumChapterId,
      curriculumLessonId,
      topics,
      skills,
    });
    if (!classificationCheck.valid) {
      setErrorMsg(classificationCheck.error || 'Vui lòng chọn chương học hợp lệ.');
      setActiveTab('settings');
      return;
    }

    try {
      const parsedPassing =
        passingScore.trim() !== '' && Number.isFinite(Number(passingScore))
          ? Number(passingScore)
          : undefined;
      await onSave({
        title: title.trim(),
        description: description.trim(),
        type: isQuizHomework ? 'homework' : 'examination',
        isHomeworkQuiz: isQuizHomework,
        ...classificationCheck.payload,
        maxAttempts: isUnlimitedAttempts ? 0 : Math.max(1, Number(maxAttempts) || 1),
        attemptScoringPolicy,
        allowLateSubmission,
        allowReviewAttempts,
        passingScore: parsedPassing,
        examTemplateType,
        templateType: examTemplateType,
        sections: examTemplateType === 'standard_10pt' ? STANDARD_10PT_SECTIONS : undefined,
        resultReleaseMode,
        leaderboardVisibility,
        resultsPublished: leaderboardVisibility === 'manual_publish' ? resultsPublished : true,
        subjectId,
        subjectName: selectedSubject?.name || 'Môn học',
        classIds: selectedClassIds,
        classNames,
        durationMinutes,
        totalQuestions: syncedForSave.questions.length,
        totalPoints: finalTotalPoints,
        status,
        deadline:
          deadline && !Number.isNaN(new Date(deadline).getTime())
            ? new Date(deadline).toISOString()
            : undefined,
        shuffleQuestions,
        shuffleOptions,
        allowNavigation,
        questions: syncedForSave.questions,
        stimulusGroups: syncedForSave.stimulusGroups,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi lưu kỳ thi.');
    }
  };

  if (!isOpen) return null;

  const filteredExamQuestions = normalizedExamQuestions.filter((q) =>
    activeSectionFilter === 'all' ? true : q.sectionId === activeSectionFilter
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-6xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 flex items-center justify-center">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">
                {isQuizHomework
                  ? exam
                    ? 'Chỉnh Sửa Bài Tập Trắc Nghiệm Online'
                    : 'Tạo Bài Tập Trắc Nghiệm / Kiểm Tra Online'
                  : exam
                  ? 'Chỉnh Sửa Đề Thi & Đáp Án Chuẩn'
                  : 'Thiết Lập Đề Thi Trực Tuyến Chuẩn 10 Điểm'}
              </h2>
              <p className="text-xs text-slate-300">
                {isQuizHomework
                  ? 'Hỗ trợ Trắc nghiệm 1/nhiều đáp án, Đúng/Sai 4 ý, Trả lời số có dung sai, Tự luận, Ngân hàng câu hỏi & Chấm tự động'
                  : 'Hỗ trợ Đề chuẩn 10 điểm (28 câu: Phần I 4.5đ, Phần II 4.0đ, Phần III 1.5đ), Chuyển đổi LaTeX & Chấm điểm tự động tức thì'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLatexModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <FileCode className="w-4 h-4" />
              <span>Chuyển đổi từ LaTeX (.tex)</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                activeTab === 'settings'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>1. Cấu hình & Cấu trúc đề ({examTemplateType === 'standard_10pt' ? 'Chuẩn 10 điểm' : 'Tùy chỉnh'})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                activeTab === 'questions'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <FileCheck className="w-4 h-4" />
              <span>2. Biên soạn Câu hỏi ({normalizedExamQuestions.length}/{examTemplateType === 'standard_10pt' ? 28 : normalizedExamQuestions.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('answer_keys')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                activeTab === 'answer_keys'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>3. Bảng Đáp Án Chuẩn & Kiểm tra xuất bản</span>
              {!publishValidation.valid && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                  {publishValidation.issues.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                activeTab === 'preview'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>4. Xem trước học sinh</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600">
              Tổng điểm:{' '}
              <strong className="text-indigo-700">
                {formatExamPoints(publishValidation.totalPoints)}/
                {examTemplateType === 'standard_10pt' || autoBalanceCustomPoints
                  ? '10'
                  : formatExamPoints(publishValidation.totalPoints || totalPoints)}
                đ
              </strong>
            </span>
          </div>
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-500 hover:text-rose-700 font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Tab Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Exam Mode Selector */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  onClick={() => {
                    setExamTemplateType('standard_10pt');
                    setTotalPoints(10);
                  }}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    examTemplateType === 'standard_10pt'
                      ? 'border-indigo-600 bg-indigo-50/40 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-bold text-slate-900">
                      Đề thi chuẩn 10 điểm (28 câu — 3 Phần)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-600 text-white">
                      Khuyến nghị
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Cấu trúc khóa chuẩn 10.0 điểm: <strong>Phần I</strong> (18 câu Trắc nghiệm × 0.25đ = 4.5đ),{' '}
                    <strong>Phần II</strong> (4 câu Đúng/Sai 4 ý a,b,c,d × 1.0đ = 4.0đ),{' '}
                    <strong>Phần III</strong> (6 câu Trả lời ngắn 1–4 ký tự × 0.25đ = 1.5đ).
                  </p>
                </div>

                <div
                  onClick={() => {
                    setExamTemplateType('custom');
                    if (examTemplateType !== 'custom') {
                      setAutoBalanceCustomPoints(true);
                      setTotalPoints(CUSTOM_EXAM_DEFAULT_MAX_POINTS);
                    }
                  }}
                  className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                    examTemplateType === 'custom'
                      ? 'border-indigo-600 bg-indigo-50/40 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-bold text-slate-900">
                      Đề thi tùy chỉnh (Custom Structure)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                      Tự cân bằng 10đ
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Tự do chọn số lượng và dạng câu hỏi. Tự động cân bằng điểm về tối đa <strong>10 điểm</strong> theo hệ số:{' '}
                    <strong>Trắc nghiệm (×1)</strong>, <strong>Đúng/Sai (×4)</strong>, <strong>Trả lời ngắn (×1)</strong>.
                  </p>
                </div>
              </div>

              {/* Custom Exam Weighted 10-Point Auto-Balancing Panel */}
              {examTemplateType === 'custom' && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Scale className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Tự động cân bằng điểm tối đa = 10 điểm
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Hệ số chuẩn: <strong>Trắc nghiệm = 1</strong> · <strong>Đúng/Sai 4 ý = 4</strong> (giữ nguyên thang 10%/25%/50%/100%) · <strong>Trả lời ngắn = 1</strong>.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={autoBalanceCustomPoints}
                          onChange={(e) => handleToggleAutoBalance(e.target.checked)}
                          className="rounded text-indigo-600"
                        />
                        <span>Tự cân bằng về 10đ</span>
                      </label>
                      {!autoBalanceCustomPoints && normalizedExamQuestions.length > 0 && (
                        <button
                          type="button"
                          onClick={handleRebalanceNow}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                        >
                          Cân bằng lại về 10đ
                        </button>
                      )}
                    </div>
                  </div>

                  {normalizedExamQuestions.length === 0 ? (
                    <div className="text-xs text-slate-500 bg-white rounded-xl border border-dashed border-slate-200 px-3.5 py-2.5">
                      Chưa có câu hỏi nào. Khi bạn thêm câu hỏi ở tab <strong>2. Biên soạn Câu hỏi</strong>, hệ thống sẽ tự chia điểm sao cho tổng điểm luôn bằng <strong>10</strong> (VD: 4 câu Trắc nghiệm → mỗi câu <strong>2.5 điểm</strong>).
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-xl bg-white border border-slate-200">
                        <div className="flex items-center justify-between text-xs font-bold text-indigo-900">
                          <span>Trắc nghiệm (Hệ số 1)</span>
                          <span className="text-indigo-600">
                            {customPointDistribution.counts.part_1_mcq} câu
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          {customPointDistribution.counts.part_1_mcq > 0 ? (
                            autoBalanceCustomPoints ? (
                              <>
                                Mỗi câu:{' '}
                                <strong className="text-slate-900">
                                  {formatExamPoints(customPointDistribution.pointsPerType.part_1_mcq)}đ
                                </strong>
                              </>
                            ) : (
                              <span>Đang chỉnh điểm thủ công từng câu</span>
                            )
                          ) : (
                            <span className="text-slate-400">Chưa có câu nào</span>
                          )}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200">
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                          <span>Đúng / Sai 4 ý (Hệ số 4)</span>
                          <span className="text-emerald-600">
                            {customPointDistribution.counts.part_2_tf} câu
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          {customPointDistribution.counts.part_2_tf > 0 ? (
                            autoBalanceCustomPoints ? (
                              <>
                                Mỗi câu:{' '}
                                <strong className="text-slate-900">
                                  {formatExamPoints(customPointDistribution.pointsPerType.part_2_tf)}đ
                                </strong>
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  1ý: {formatExamPoints(calculateTrueFalse4StatementScore(1, customPointDistribution.pointsPerType.part_2_tf))}đ ·
                                  2ý: {formatExamPoints(calculateTrueFalse4StatementScore(2, customPointDistribution.pointsPerType.part_2_tf))}đ ·
                                  3ý: {formatExamPoints(calculateTrueFalse4StatementScore(3, customPointDistribution.pointsPerType.part_2_tf))}đ ·
                                  4ý: {formatExamPoints(customPointDistribution.pointsPerType.part_2_tf)}đ
                                </div>
                              </>
                            ) : (
                              <span>Đang chỉnh điểm thủ công từng câu</span>
                            )
                          ) : (
                            <span className="text-slate-400">Chưa có câu nào</span>
                          )}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-white border border-slate-200">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-900">
                          <span>Trả lời ngắn (Hệ số 1)</span>
                          <span className="text-amber-600">
                            {customPointDistribution.counts.part_3_short} câu
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          {customPointDistribution.counts.part_3_short > 0 ? (
                            autoBalanceCustomPoints ? (
                              <>
                                Mỗi câu:{' '}
                                <strong className="text-slate-900">
                                  {formatExamPoints(customPointDistribution.pointsPerType.part_3_short)}đ
                                </strong>
                              </>
                            ) : (
                              <span>Đang chỉnh điểm thủ công từng câu</span>
                            )
                          ) : (
                            <span className="text-slate-400">Chưa có câu nào</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Standardized 10-Point Section Progress & Quick Initialize */}
              {examTemplateType === 'standard_10pt' && (
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        <span>Trạng thái cấu trúc Đề thi chuẩn 10 điểm (28 câu = 10.0 điểm)</span>
                      </h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Hệ thống kiểm tra chặt chẽ đủ 18 câu Phần I + 4 câu Phần II + 6 câu Phần III và không nhân bản câu hỏi.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleFillStandard10PtSlots(true)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Tự động điền từ Ngân hàng & Tạo đủ 28 câu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFillStandard10PtSlots(false)}
                        className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
                      >
                        Khởi tạo khung 28 câu trống
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {STANDARD_10PT_SECTIONS.map((sec) => {
                      const count = publishValidation.sectionCounts[sec.id] || 0;
                      const isComplete = count === sec.questionCount;
                      return (
                        <div
                          key={sec.id}
                          className={`p-3.5 rounded-xl border ${
                            isComplete
                              ? 'bg-emerald-950/50 border-emerald-500/40'
                              : 'bg-slate-800/80 border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold mb-1">
                            <span className="text-indigo-200">{sec.title}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] ${
                                isComplete
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                              }`}
                            >
                              {count}/{sec.questionCount} câu ({sec.totalPoints}đ)
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300">{sec.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Basic Exam Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tên kỳ thi / bài kiểm tra <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Đề thi thử Tốt nghiệp THPT môn Toán — Đề số 01"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mô tả & Hướng dẫn làm bài
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="VD: Đề thi gồm 3 phần (28 câu, 90 phút). Hệ thống chấm điểm tự động ngay sau khi nộp bài."
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Môn học *</label>
                  <select
                    value={subjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setCurriculumChapterId('');
                      setCurriculumLessonId('');
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Khối lớp (tùy chọn)
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Không giới hạn khối --</option>
                    <option value="Khối 10">Khối 10</option>
                    <option value="Khối 11">Khối 11</option>
                    <option value="Khối 12">Khối 12</option>
                  </select>
                </div>

                {/* Practice Category & Curriculum Chapter Classification */}
                <div className="sm:col-span-2 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1.5">
                      Phân loại hình thức luyện tập <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(['classroom_topic', 'thptqg'] as PracticeCategory[]).map((cat) => {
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
                            className={`text-left p-3 rounded-xl border-2 transition-all cursor-pointer ${
                              active
                                ? cat === 'classroom_topic'
                                  ? 'border-teal-500 bg-teal-50/70'
                                  : 'border-purple-500 bg-purple-50/70'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="text-xs font-bold text-slate-900">{meta.label}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                              {meta.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {practiceCategory === 'classroom_topic' && (() => {
                    const subjectChapters = getChaptersForSubject(topics, subjectId);
                    const chapterLessons = getLessonsForChapter(skills, subjectId, curriculumChapterId);
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Chương học (từ Quản lý Môn học) {subjectChapters.length > 0 && <span className="text-rose-500">*</span>}
                          </label>
                          <select
                            value={curriculumChapterId}
                            onChange={(e) => {
                              setCurriculumChapterId(e.target.value);
                              setCurriculumLessonId('');
                            }}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-teal-500"
                          >
                            <option value="">
                              {subjectChapters.length > 0
                                ? '-- Chọn chương học --'
                                : '-- Môn học chưa có chương nào --'}
                            </option>
                            {subjectChapters.map((ch) => (
                              <option key={ch.id} value={ch.id}>
                                {ch.name}
                              </option>
                            ))}
                          </select>
                          {subjectChapters.length === 0 && (
                            <p className="text-[11px] text-amber-700 mt-1">
                              Chưa có chương nào cho môn này trong Quản lý Môn học &amp; Chương trình. Bạn vẫn có thể lưu và gắn chương sau.
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Bài học / Kỹ năng chi tiết (tùy chọn)
                          </label>
                          <select
                            value={curriculumLessonId}
                            onChange={(e) => setCurriculumLessonId(e.target.value)}
                            disabled={!curriculumChapterId || chapterLessons.length === 0}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100 disabled:text-slate-400"
                          >
                            <option value="">
                              {!curriculumChapterId
                                ? '-- Chọn chương trước --'
                                : chapterLessons.length > 0
                                ? '-- Toàn bộ chương (không chọn bài cụ thể) --'
                                : '-- Chương này chưa có bài/kỹ năng con --'}
                            </option>
                            {chapterLessons.map((sk) => (
                              <option key={sk.id} value={sk.id}>
                                {sk.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Trạng thái kỳ thi
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="active">🟢 Đang diễn ra (Active) - Học sinh thấy & làm bài ngay</option>
                    <option value="published">🟢 Đã phát hành (Published) - Học sinh thấy & làm bài ngay</option>
                    <option value="draft">🟡 Bản nháp (Draft) - Lưu nháp, chưa yêu cầu đủ 28 câu</option>
                    <option value="scheduled">🔵 Lên lịch (Scheduled) - Mở theo thời gian</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chế độ hiển thị kết quả sau khi nộp bài
                  </label>
                  <div className="w-full px-3 py-2 text-xs rounded-xl border border-amber-200 bg-amber-50/70 text-amber-900 font-medium flex items-center gap-2">
                    <span>🔒</span>
                    <span>
                      Chỉ hiện kết quả và báo câu đúng / sai (Ẩn đáp án đúng &amp; lời giải)
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chế độ hiển thị Bảng xếp hạng (Exam Leaderboard) *
                  </label>
                  <select
                    value={leaderboardVisibility}
                    onChange={(e) => {
                      const nextMode = e.target.value as LeaderboardVisibilityMode;
                      setLeaderboardVisibility(nextMode);
                      if (nextMode !== 'manual_publish') {
                        setResultsPublished(true);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    <option value="immediate">
                      🏆 Hiển thị Bảng xếp hạng ngay sau khi nộp bài
                    </option>
                    <option value="after_exam_ends">
                      ⏰ Hiển thị Bảng xếp hạng sau khi kết thúc kỳ thi
                    </option>
                    <option value="manual_publish">
                      🔐 Chỉ hiển thị khi Giáo viên bấm Công bố kết quả
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Thời lượng làm bài (phút) *
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hạn nộp bài / Kết thúc kỳ thi
                  </label>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Sau thời điểm này, đề thi tự động khóa (trừ khi bật Cho phép nộp muộn) và tự động đóng giám sát phòng thi.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Giao cho các lớp *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {classes.map((c) => {
                      const isChecked = selectedClassIds.includes(c.id);
                      return (
                        <button
                          type="button"
                          key={c.id}
                          onClick={() =>
                            setSelectedClassIds((prev) =>
                              isChecked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                            )
                          }
                          className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                            isChecked
                              ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-100">
                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                    className="rounded-sm text-indigo-600"
                  />
                  <span>Xáo trộn thứ tự câu hỏi trong mỗi phần</span>
                </label>
                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                    className="rounded-sm text-indigo-600"
                  />
                  <span>Xáo trộn phương án A, B, C, D (Phần I)</span>
                </label>
                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowNavigation}
                    onChange={(e) => setAllowNavigation(e.target.checked)}
                    className="rounded-sm text-indigo-600"
                  />
                  <span>Cho phép chuyển câu tự do giữa các phần</span>
                </label>
                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowLateSubmission}
                    onChange={(e) => setAllowLateSubmission(e.target.checked)}
                    className="rounded-sm text-indigo-600"
                  />
                  <span>Cho phép nộp bài muộn sau hạn chót</span>
                </label>
                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowReviewAttempts}
                    onChange={(e) => setAllowReviewAttempts(e.target.checked)}
                    className="rounded-sm text-indigo-600"
                  />
                  <span>Cho phép học sinh xem lại bài làm sau khi nộp</span>
                </label>
              </div>

              {/* Quiz Homework Attempt Limit, Official Score Policy, Passing Score & Grade Level */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Số lần làm bài tối đa
                    </label>
                    <label className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isUnlimitedAttempts}
                        onChange={(e) => setIsUnlimitedAttempts(e.target.checked)}
                        className="rounded-sm text-indigo-600"
                      />
                      <span>Không giới hạn</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    disabled={isUnlimitedAttempts}
                    value={isUnlimitedAttempts ? '' : maxAttempts}
                    placeholder={isUnlimitedAttempts ? 'Không giới hạn số lượt' : '1'}
                    onChange={(e) => setMaxAttempts(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cách tính điểm chính thức
                  </label>
                  <select
                    value={attemptScoringPolicy}
                    onChange={(e) =>
                      setAttemptScoringPolicy(e.target.value === 'latest' ? 'latest' : 'highest')
                    }
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white"
                  >
                    <option value="highest">Lấy điểm cao nhất</option>
                    <option value="latest">Lấy điểm lần nộp gần nhất</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Điểm đạt tối thiểu (tùy chọn)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={passingScore}
                    onChange={(e) => setPassingScore(e.target.value)}
                    placeholder="Mặc định 50% tổng điểm"
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Khối lớp (tùy chọn)
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white"
                  >
                    <option value="">Tất cả khối</option>
                    <option value="10">Lớp 10</option>
                    <option value="11">Lớp 11</option>
                    <option value="12">Lớp 12</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Tổng số câu hỏi</div>
                  <div className="text-base font-bold text-slate-900">{normalizedExamQuestions.length} câu</div>
                </div>
                <div>
                  <div className="text-slate-500">Tổng điểm tối đa</div>
                  <div className="text-base font-bold text-indigo-700">{publishValidation.totalPoints} điểm</div>
                </div>
                <div>
                  <div className="text-slate-500">Thời gian / Số lượt</div>
                  <div className="text-base font-bold text-slate-900">
                    {durationMinutes} phút · {isUnlimitedAttempts ? 'Không giới hạn' : `${maxAttempts} lượt`}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Hạn nộp / Lớp giao</div>
                  <div className="text-xs font-bold text-slate-800 mt-0.5">
                    {deadline ? new Date(deadline).toLocaleString('vi-VN') : 'Không giới hạn'} · {selectedClassIds.length} lớp
                  </div>
                </div>
              </div>

              {normalizedExamQuestions.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  Chưa có câu hỏi nào. Hãy sang tab &ldquo;2. Biên soạn Câu hỏi&rdquo; để thêm câu hỏi trước khi xuất bản.
                </div>
              ) : (
                <div className="space-y-3">
                  {normalizedExamQuestions.map((q, idx) => {
                    const prevQ = idx > 0 ? normalizedExamQuestions[idx - 1] : undefined;
                    const group = q.stimulusGroupId
                      ? stimulusGroups.find(g => g.id === q.stimulusGroupId)
                      : undefined;
                    const showGroupHeader = Boolean(group && prevQ?.stimulusGroupId !== group.id);
                    const groupQuestionNums = group
                      ? normalizedExamQuestions
                          .map((item, i) => (item.stimulusGroupId === group.id ? i + 1 : -1))
                          .filter(n => n > 0)
                      : [];

                    return (
                      <React.Fragment key={q.id}>
                        {showGroupHeader && group && (
                          <SharedStimulusCard
                            group={group}
                            displayQuestionNumbers={groupQuestionNums}
                            collapsible
                            compact
                          />
                        )}
                        <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">Câu {idx + 1}</span>
                              {group && (
                                <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 text-[10px] font-bold">
                                  {group.title}
                                </span>
                              )}
                            </div>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                              {getQuestionType(q)} · {formatExamPoints(q.points || 1)}đ
                            </span>
                          </div>
                          <div className="text-sm text-slate-800">
                            <MathRenderer content={getQuestionStem(q)} />
                          </div>
                          <DiagramRenderer diagrams={q.diagrams} images={q.images} />
                          {Array.isArray(q.options) && q.options.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              {q.options.map((opt, oIdx) => (
                                <div
                                  key={opt.id || oIdx}
                                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-700 flex items-start gap-2"
                                >
                                  <span className="font-mono font-bold text-slate-900 shrink-0">
                                    {getOptionLabel(opt) || String.fromCharCode(65 + oIdx)}.
                                  </span>
                                  <div className="flex-1 min-w-0 space-y-1.5">
                                    {getOptionText(opt) && (
                                      <MathRenderer content={getOptionText(opt)} />
                                    )}
                                    {opt.diagrams && opt.diagrams.length > 0 && (
                                      <DiagramRenderer
                                        diagrams={opt.diagrams}
                                        compact
                                        variant="option"
                                      />
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'questions' && (
            <div className="space-y-5">
              {/* Shared Stimulus Groups Manager inside Exam Editor */}
              <SharedStimulusManager
                stimulusGroups={stimulusGroups}
                questions={normalizedExamQuestions}
                compact
                onChange={(nextGroups, nextQuestions) => {
                  setStimulusGroups(nextGroups);
                  setExamQuestions(nextQuestions);
                }}
              />
              {/* Custom Exam Live Auto-Balance Bar */}
              {examTemplateType === 'custom' && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-indigo-950">
                    <Scale className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span className="font-bold">
                      {autoBalanceCustomPoints
                        ? 'Tự cân bằng về 10 điểm (TN ×1 · Đ/S ×4 · TLN ×1):'
                        : 'Chế độ chỉnh điểm thủ công:'}
                    </span>
                    {normalizedExamQuestions.length > 0 && autoBalanceCustomPoints && (
                      <span className="text-indigo-800">
                        {[
                          customPointDistribution.counts.part_1_mcq > 0
                            ? `${customPointDistribution.counts.part_1_mcq} TN × ${formatExamPoints(customPointDistribution.pointsPerType.part_1_mcq)}đ`
                            : null,
                          customPointDistribution.counts.part_2_tf > 0
                            ? `${customPointDistribution.counts.part_2_tf} Đ/S × ${formatExamPoints(customPointDistribution.pointsPerType.part_2_tf)}đ`
                            : null,
                          customPointDistribution.counts.part_3_short > 0
                            ? `${customPointDistribution.counts.part_3_short} TLN × ${formatExamPoints(customPointDistribution.pointsPerType.part_3_short)}đ`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' + ')}{' '}
                        = <strong>{formatExamPoints(publishValidation.totalPoints)}đ</strong>
                      </span>
                    )}
                    {!autoBalanceCustomPoints && (
                      <span className="text-slate-700">
                        Tổng hiện tại: <strong>{formatExamPoints(publishValidation.totalPoints)}đ</strong>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-indigo-900 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoBalanceCustomPoints}
                        onChange={(e) => handleToggleAutoBalance(e.target.checked)}
                        className="rounded text-indigo-600"
                      />
                      <span>Tự cân bằng 10đ</span>
                    </label>
                    {!autoBalanceCustomPoints && normalizedExamQuestions.length > 0 && (
                      <button
                        type="button"
                        onClick={handleRebalanceNow}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px]"
                      >
                        Cân bằng về 10đ
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Section Filter & Quick Add Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveSectionFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      activeSectionFilter === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    Tất cả ({normalizedExamQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSectionFilter('part_1_mcq')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      activeSectionFilter === 'part_1_mcq'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    Phần I: Trắc nghiệm ({publishValidation.sectionCounts.part_1_mcq}
                    {examTemplateType === 'standard_10pt' ? '/18' : ''})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSectionFilter('part_2_tf')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      activeSectionFilter === 'part_2_tf'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    Phần II: Đúng/Sai ({publishValidation.sectionCounts.part_2_tf}
                    {examTemplateType === 'standard_10pt' ? '/4' : ''})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSectionFilter('part_3_short')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      activeSectionFilter === 'part_3_short'
                        ? 'bg-amber-600 text-white'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                  >
                    Phần III: Trả lời ngắn ({publishValidation.sectionCounts.part_3_short}
                    {examTemplateType === 'standard_10pt' ? '/6' : ''})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddSingleQuestion('part_1_mcq')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Phần I</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSingleQuestion('part_2_tf')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Phần II</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSingleQuestion('part_3_short')}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Câu Phần III</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left 5 cols: Question Bank Picker */}
                <div className="lg:col-span-5 space-y-3 border border-slate-200 rounded-2xl p-4 bg-slate-50/50">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Chọn từ Ngân hàng câu hỏi ({availableBankQuestions.length})
                    </h4>
                  </div>

                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Tìm câu hỏi trong ngân hàng..."
                        className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={filterDifficulty}
                        onChange={(e) => setFilterDifficulty(e.target.value)}
                        className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="all">Mọi độ khó</option>
                        <option value="easy">Dễ</option>
                        <option value="medium">Vừa</option>
                        <option value="hard">Khó</option>
                      </select>
                      <select
                        value={filterTopic}
                        onChange={(e) => setFilterTopic(e.target.value)}
                        className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="all">Mọi chủ đề</option>
                        {topics
                          .filter((t) => t.subjectId === subjectId)
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100 bg-white rounded-xl border border-slate-200">
                    {availableBankQuestions.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        Không có câu hỏi phù hợp trong Ngân hàng. Bạn có thể bấm "Chuyển đổi từ LaTeX" hoặc tạo trực tiếp bên phải.
                      </div>
                    ) : (
                      availableBankQuestions.map((bq) => {
                        const selected = isQuestionInExam(bq.id);
                        const secId = inferStandardSectionId(bq);
                        return (
                          <div
                            key={bq.id}
                            onClick={() => toggleBankQuestion(bq)}
                            className={`p-3 cursor-pointer transition-colors flex items-start gap-2.5 ${
                              selected ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => {}}
                              className="mt-1 rounded text-indigo-600"
                            />
                            <div className="flex-1 text-xs min-w-0">
                              <div className="flex items-center gap-1.5 mb-1">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                                  {secId === 'part_1_mcq'
                                    ? 'Phần I (MCQ)'
                                    : secId === 'part_2_tf'
                                    ? 'Phần II (Đ/S)'
                                    : 'Phần III (TLN)'}
                                </span>
                                <span className="text-[10px] text-slate-400">{bq.points}đ</span>
                              </div>
                              <div className="text-slate-700 line-clamp-2">
                                <MathRenderer content={getQuestionStem(bq)} />
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right 7 cols: Active Exam Questions Inline Editor */}
                <div className="lg:col-span-7 space-y-3 max-h-[560px] overflow-y-auto pr-1">
                  {filteredExamQuestions.length === 0 ? (
                    <div className="p-10 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 space-y-3">
                      <p className="font-semibold text-slate-700">
                        Chưa có câu hỏi nào trong danh sách đang chọn.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleFillStandard10PtSlots(true)}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold"
                        >
                          Khởi tạo 28 câu chuẩn 10 điểm
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsLatexModalOpen(true)}
                          className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-semibold"
                        >
                          Chuyển đổi từ LaTeX
                        </button>
                      </div>
                    </div>
                  ) : (
                    filteredExamQuestions.map((q) => {
                      const secId = q.sectionId || inferStandardSectionId(q);
                      const stem = getQuestionStem(q);
                      return (
                        <div
                          key={q.id}
                          className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 shadow-2xs"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-bold">
                                Câu {q.order}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                                {secId === 'part_1_mcq'
                                  ? `Phần I — Trắc nghiệm (${formatExamPoints(q.points)}đ)`
                                  : secId === 'part_2_tf'
                                  ? `Phần II — Đúng/Sai 4 ý (${formatExamPoints(q.points)}đ)`
                                  : `Phần III — Trả lời ngắn (${formatExamPoints(q.points)}đ)`}
                              </span>
                              {examTemplateType === 'custom' && !autoBalanceCustomPoints && (
                                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                                  <span>Điểm:</span>
                                  <input
                                    type="number"
                                    min={0.05}
                                    max={100}
                                    step={0.25}
                                    value={q.points}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      if (!Number.isFinite(val) || val < 0) return;
                                      updateExamQuestion(q.id, (prev) => ({
                                        ...prev,
                                        points: val,
                                      }));
                                    }}
                                    className="w-16 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs font-bold text-slate-800"
                                  />
                                </label>
                              )}
                              {stimulusGroups.length > 0 && (
                                <select
                                  value={q.stimulusGroupId || ''}
                                  onChange={(e) => {
                                    const nextGid = e.target.value;
                                    const res = nextGid
                                      ? linkQuestionToGroup(stimulusGroups, examQuestions, q.id, nextGid)
                                      : unlinkQuestionFromGroup(stimulusGroups, examQuestions, q.id);
                                    setStimulusGroups(res.stimulusGroups);
                                    setExamQuestions(res.questions);
                                  }}
                                  title="Liên kết câu hỏi với nhóm dữ kiện dùng chung"
                                  className="px-2 py-0.5 rounded-lg border border-sky-200 bg-sky-50/70 text-[10px] font-bold text-sky-900 max-w-[180px]"
                                >
                                  <option value="">Câu hỏi độc lập</option>
                                  {stimulusGroups.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      Dữ kiện: {g.title}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => removeExamQuestion(q.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded"
                              title="Xóa câu hỏi khỏi đề"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <PasteableQuestionTextarea
                            rows={2}
                            value={stem}
                            onChange={(nextVal) =>
                              updateExamQuestion(q.id, (prev) => ({
                                ...prev,
                                questionText: nextVal,
                                content: nextVal,
                              }))
                            }
                            diagrams={q.diagrams}
                            images={q.images}
                            onMediaChange={(nextDiagrams, nextImageUrls) =>
                              updateExamQuestion(q.id, (prev) => ({
                                ...prev,
                                diagrams: nextDiagrams,
                                images: nextImageUrls,
                              }))
                            }
                            compactStatus
                            placeholder="Nhập nội dung câu hỏi (hỗ trợ LaTeX $...$ hoặc Ctrl+V dán ảnh chụp)..."
                            className="w-full p-2.5 text-xs font-mono border border-slate-300 rounded-lg"
                          />
                          {stem && (
                            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800">
                              <MathRenderer content={stem} showWarnings />
                            </div>
                          )}

                          {/* Question Diagrams / Images */}
                          <div className="pt-1">
                            <DiagramRenderer
                              diagrams={q.diagrams}
                              images={q.images}
                              editable
                              compact
                              onChange={(nextDiagrams, nextImageUrls) =>
                                updateExamQuestion(q.id, (prev) => ({
                                  ...prev,
                                  diagrams: nextDiagrams,
                                  images: nextImageUrls,
                                }))
                              }
                            />
                          </div>

                          {/* Options / Statements Editor */}
                          {secId === 'part_1_mcq' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(['A', 'B', 'C', 'D'] as const).map((lbl, oIdx) => {
                                const opt = q.options?.[oIdx] || {
                                  id: lbl,
                                  label: lbl,
                                  text: '',
                                  content: '',
                                  isCorrect: false,
                                };
                                const optTxt = getOptionText(opt);
                                return (
                                  <div
                                    key={lbl}
                                    className={`p-2 rounded-lg border flex items-start gap-2 ${
                                      opt.isCorrect
                                        ? 'border-emerald-500 bg-emerald-50/40'
                                        : 'border-slate-200'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateExamQuestion(q.id, (prev) => ({
                                          ...prev,
                                          correctAnswer: lbl,
                                          options: (['A', 'B', 'C', 'D'] as const).map(
                                            (l, idx) => {
                                              const ex = prev.options?.[idx];
                                              const t = ex ? getOptionText(ex) : '';
                                              return {
                                                id: l,
                                                label: l,
                                                text: t,
                                                content: t,
                                                isCorrect: l === lbl,
                                                ...(ex?.diagrams && ex.diagrams.length > 0
                                                  ? { diagrams: ex.diagrams }
                                                  : {}),
                                              };
                                            }
                                          ),
                                        }))
                                      }
                                      className={`w-6 h-6 rounded text-xs font-bold shrink-0 mt-0.5 ${
                                        opt.isCorrect
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-100 text-slate-700'
                                      }`}
                                    >
                                      {lbl}
                                    </button>
                                    <OptionImageInput
                                      optionLabel={lbl}
                                      value={optTxt}
                                      onChange={(nextVal) =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const base = (['A', 'B', 'C', 'D'] as const).map(
                                            (l, idx) => {
                                              const ex = prev.options?.[idx];
                                              const t =
                                                idx === oIdx
                                                  ? nextVal
                                                  : ex
                                                  ? getOptionText(ex)
                                                  : '';
                                              return {
                                                id: l,
                                                label: l,
                                                text: t,
                                                content: t,
                                                isCorrect: Boolean(ex?.isCorrect),
                                                ...(ex?.diagrams && ex.diagrams.length > 0
                                                  ? { diagrams: ex.diagrams }
                                                  : {}),
                                              };
                                            }
                                          );
                                          return { ...prev, options: base };
                                        })
                                      }
                                      diagrams={opt.diagrams}
                                      onDiagramsChange={(nextDiagrams) =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const base = (['A', 'B', 'C', 'D'] as const).map(
                                            (l, idx) => {
                                              const ex = prev.options?.[idx];
                                              const t = ex ? getOptionText(ex) : '';
                                              const diags = idx === oIdx ? nextDiagrams : ex?.diagrams;
                                              return {
                                                id: l,
                                                label: l,
                                                text: t,
                                                content: t,
                                                isCorrect: Boolean(ex?.isCorrect),
                                                ...(diags && diags.length > 0
                                                  ? { diagrams: diags }
                                                  : {}),
                                              };
                                            }
                                          );
                                          return { ...prev, options: base };
                                        })
                                      }
                                      placeholder={`Phương án ${lbl} (Ctrl+V dán ảnh)...`}
                                      inputClassName="flex-1 min-w-0 py-1 text-xs font-mono bg-transparent focus:outline-none"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {secId === 'part_2_tf' && (
                            <div className="space-y-1.5">
                              {TRUE_FALSE_STATEMENT_KEYS.map((stmtKey, sIdx) => {
                                const stmtMap = extractStatementAnswersMap(q);
                                const isTrue = Boolean(stmtMap[stmtKey]);
                                const opt = q.options?.[sIdx];
                                const optTxt = opt ? getOptionText(opt) : '';
                                return (
                                  <div
                                    key={stmtKey}
                                    className="p-2 rounded-lg border border-slate-200 bg-slate-50/50 flex items-start gap-2"
                                  >
                                    <span className="w-6 h-6 rounded bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                                      {stmtKey})
                                    </span>
                                    <OptionImageInput
                                      optionLabel={`mệnh đề ${stmtKey})`}
                                      value={optTxt}
                                      onChange={(nextVal) =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const currentMap = extractStatementAnswersMap(prev);
                                          const boolMap: Record<TrueFalseStatementKey, boolean> = {
                                            a: Boolean(currentMap.a),
                                            b: Boolean(currentMap.b),
                                            c: Boolean(currentMap.c),
                                            d: Boolean(currentMap.d),
                                          };
                                          const nextOpts = ensureFourStatements(
                                            prev.options,
                                            boolMap
                                          ).map((o, idx) =>
                                            idx === sIdx
                                              ? {
                                                  ...o,
                                                  text: nextVal,
                                                  content: nextVal,
                                                }
                                              : o
                                          );
                                          return {
                                            ...prev,
                                            options: nextOpts,
                                            statementAnswers: boolMap,
                                          };
                                        })
                                      }
                                      diagrams={opt?.diagrams}
                                      onDiagramsChange={(nextDiagrams) =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const currentMap = extractStatementAnswersMap(prev);
                                          const boolMap: Record<TrueFalseStatementKey, boolean> = {
                                            a: Boolean(currentMap.a),
                                            b: Boolean(currentMap.b),
                                            c: Boolean(currentMap.c),
                                            d: Boolean(currentMap.d),
                                          };
                                          const nextOpts = ensureFourStatements(
                                            prev.options,
                                            boolMap
                                          ).map((o, idx) =>
                                            idx === sIdx
                                              ? {
                                                  ...o,
                                                  diagrams:
                                                    nextDiagrams.length > 0
                                                      ? nextDiagrams
                                                      : undefined,
                                                }
                                              : o
                                          );
                                          return {
                                            ...prev,
                                            options: nextOpts,
                                            statementAnswers: boolMap,
                                          };
                                        })
                                      }
                                      placeholder={`Mệnh đề ${stmtKey}) (Ctrl+V dán ảnh)...`}
                                      inputClassName="flex-1 min-w-0 px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const currentMap = extractStatementAnswersMap(prev);
                                          const nextMap: Record<TrueFalseStatementKey, boolean> = {
                                            a: Boolean(currentMap.a),
                                            b: Boolean(currentMap.b),
                                            c: Boolean(currentMap.c),
                                            d: Boolean(currentMap.d),
                                            [stmtKey]: true,
                                          };
                                          return {
                                            ...prev,
                                            statementAnswers: nextMap,
                                            options: ensureFourStatements(prev.options, nextMap),
                                          };
                                        })
                                      }
                                      className={`px-2 py-1 rounded text-[11px] font-bold shrink-0 mt-0.5 ${
                                        isTrue
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-white border border-slate-300 text-slate-600'
                                      }`}
                                    >
                                      Đúng
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const currentMap = extractStatementAnswersMap(prev);
                                          const nextMap: Record<TrueFalseStatementKey, boolean> = {
                                            a: Boolean(currentMap.a),
                                            b: Boolean(currentMap.b),
                                            c: Boolean(currentMap.c),
                                            d: Boolean(currentMap.d),
                                            [stmtKey]: false,
                                          };
                                          return {
                                            ...prev,
                                            statementAnswers: nextMap,
                                            options: ensureFourStatements(prev.options, nextMap),
                                          };
                                        })
                                      }
                                      className={`px-2 py-1 rounded text-[11px] font-bold shrink-0 mt-0.5 ${
                                        !isTrue
                                          ? 'bg-rose-600 text-white'
                                          : 'bg-white border border-slate-300 text-slate-600'
                                      }`}
                                    >
                                      Sai
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {secId === 'part_3_short' && (
                            <div className="flex items-center gap-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                              <span className="text-xs font-bold text-slate-700">
                                Đáp án chuẩn (1–4 ký tự):
                              </span>
                              <input
                                type="text"
                                value={
                                  Array.isArray(q.correctAnswer)
                                    ? q.correctAnswer[0] || ''
                                    : q.correctAnswer || ''
                                }
                                onChange={(e) =>
                                  updateExamQuestion(q.id, (prev) => ({
                                    ...prev,
                                    correctAnswer: e.target.value,
                                  }))
                                }
                                placeholder="VD: 12, -3, 1.5"
                                className="w-40 px-2.5 py-1 text-xs font-mono font-bold bg-white border border-slate-300 rounded"
                              />
                              <span className="text-[11px] text-slate-500">
                                ({String(q.correctAnswer || '').trim().length}/4 ký tự)
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'answer_keys' && (
            <div className="space-y-6">
              {/* Validation Status Banner */}
              <div
                className={`p-4 rounded-2xl border ${
                  publishValidation.valid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold flex items-center gap-2">
                    {publishValidation.valid ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                        <span>Đề thi & Bảng đáp án đã hợp lệ 100% — Sẵn sàng xuất bản!</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>
                          Cần hoàn thiện {publishValidation.issues.length} mục trước khi xuất bản đề thi:
                        </span>
                      </>
                    )}
                  </span>
                  <span className="text-xs font-bold">
                    Tổng điểm: {formatExamPoints(publishValidation.totalPoints)}/
                    {examTemplateType === 'standard_10pt' || autoBalanceCustomPoints
                      ? '10'
                      : formatExamPoints(publishValidation.totalPoints || totalPoints)}{' '}
                    điểm
                  </span>
                </div>
                {!publishValidation.valid && (
                  <ul className="list-disc list-inside text-xs space-y-0.5 max-h-32 overflow-y-auto mt-2 text-amber-800">
                    {publishValidation.issues.slice(0, 10).map((iss, idx) => (
                      <li key={idx}>{iss.message}</li>
                    ))}
                    {publishValidation.issues.length > 10 && (
                      <li>...và {publishValidation.issues.length - 10} mục khác.</li>
                    )}
                  </ul>
                )}
              </div>

              {/* PART I Answer Key Matrix */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                  Phần I — Bảng Đáp Án Trắc Nghiệm 1 Lựa Chọn (
                  {examTemplateType === 'standard_10pt'
                    ? '0.25 điểm / câu'
                    : autoBalanceCustomPoints && customPointDistribution.counts.part_1_mcq > 0
                    ? `${formatExamPoints(customPointDistribution.pointsPerType.part_1_mcq)} điểm / câu — hệ số 1`
                    : 'theo điểm từng câu'}
                  )
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                  {normalizedExamQuestions
                    .filter((q) => q.sectionId === 'part_1_mcq')
                    .map((q, idx) => {
                      const activeAns =
                        q.options?.find((o) => o.isCorrect)?.label ||
                        q.options?.find((o) => o.isCorrect)?.id ||
                        (typeof q.correctAnswer === 'string' ? q.correctAnswer : '');
                      return (
                        <div
                          key={q.id}
                          className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col gap-1.5"
                        >
                          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                            <span>Câu {idx + 1}</span>
                            <span className="text-indigo-600">{activeAns || '?'}</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {(['A', 'B', 'C', 'D'] as const).map((lbl) => {
                              const isSelected = activeAns === lbl;
                              return (
                                <button
                                  key={lbl}
                                  type="button"
                                  onClick={() =>
                                    updateExamQuestion(q.id, (prev) => ({
                                      ...prev,
                                      correctAnswer: lbl,
                                      options: (['A', 'B', 'C', 'D'] as const).map((l, oIdx) => {
                                        const ex = prev.options?.[oIdx];
                                        const t = ex ? getOptionText(ex) : '';
                                        return {
                                          id: l,
                                          label: l,
                                          text: t,
                                          content: t,
                                          isCorrect: l === lbl,
                                          ...(ex?.diagrams && ex.diagrams.length > 0
                                            ? { diagrams: ex.diagrams }
                                            : {}),
                                        };
                                      }),
                                    }))
                                  }
                                  className={`py-1 rounded text-xs font-bold transition-colors ${
                                    isSelected
                                      ? 'bg-indigo-600 text-white shadow-2xs'
                                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {lbl}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* PART II Answer Key Matrix (4 Statements a, b, c, d) */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                  {(() => {
                    const tfPts =
                      examTemplateType === 'standard_10pt'
                        ? 1.0
                        : autoBalanceCustomPoints && customPointDistribution.counts.part_2_tf > 0
                        ? customPointDistribution.pointsPerType.part_2_tf
                        : null;
                    if (tfPts !== null) {
                      return `Phần II — Bảng Đáp Án Đúng / Sai 4 Mệnh Đề a, b, c, d (${formatExamPoints(tfPts)} điểm / câu: 1 ý=${formatExamPoints(calculateTrueFalse4StatementScore(1, tfPts))}đ, 2 ý=${formatExamPoints(calculateTrueFalse4StatementScore(2, tfPts))}đ, 3 ý=${formatExamPoints(calculateTrueFalse4StatementScore(3, tfPts))}đ, 4 ý=${formatExamPoints(tfPts)}đ)`;
                    }
                    return 'Phần II — Bảng Đáp Án Đúng / Sai 4 Mệnh Đề a, b, c, d (tỷ lệ 1 ý=10%, 2 ý=25%, 3 ý=50%, 4 ý=100% điểm câu)';
                  })()}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {normalizedExamQuestions
                    .filter((q) => q.sectionId === 'part_2_tf')
                    .map((q, idx) => {
                      const stmtMap = extractStatementAnswersMap(q);
                      return (
                        <div
                          key={q.id}
                          className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2"
                        >
                          <div className="text-xs font-bold text-slate-900">
                            Câu {idx + 1} (Phần II — Tối đa {formatExamPoints(q.points)} điểm)
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {TRUE_FALSE_STATEMENT_KEYS.map((stmtKey) => {
                              const val = stmtMap[stmtKey];
                              return (
                                <div
                                  key={stmtKey}
                                  className="p-2 rounded-lg bg-white border border-slate-200 flex flex-col gap-1"
                                >
                                  <span className="text-xs font-bold text-slate-700">
                                    Ý {stmtKey})
                                  </span>
                                  <div className="grid grid-cols-2 gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const cur = extractStatementAnswersMap(prev);
                                          const nextMap: Record<TrueFalseStatementKey, boolean> = {
                                            a: Boolean(cur.a),
                                            b: Boolean(cur.b),
                                            c: Boolean(cur.c),
                                            d: Boolean(cur.d),
                                            [stmtKey]: true,
                                          };
                                          return {
                                            ...prev,
                                            statementAnswers: nextMap,
                                            options: ensureFourStatements(prev.options, nextMap),
                                          };
                                        })
                                      }
                                      className={`py-1 rounded text-[11px] font-bold ${
                                        val === true
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      Đ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateExamQuestion(q.id, (prev) => {
                                          const cur = extractStatementAnswersMap(prev);
                                          const nextMap: Record<TrueFalseStatementKey, boolean> = {
                                            a: Boolean(cur.a),
                                            b: Boolean(cur.b),
                                            c: Boolean(cur.c),
                                            d: Boolean(cur.d),
                                            [stmtKey]: false,
                                          };
                                          return {
                                            ...prev,
                                            statementAnswers: nextMap,
                                            options: ensureFourStatements(prev.options, nextMap),
                                          };
                                        })
                                      }
                                      className={`py-1 rounded text-[11px] font-bold ${
                                        val === false
                                          ? 'bg-rose-600 text-white'
                                          : 'bg-slate-100 text-slate-600'
                                      }`}
                                    >
                                      S
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* PART III Answer Key Matrix (1–4 character Short Answer) */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                  Phần III — Bảng Đáp Án Trả Lời Ngắn 1–4 Ký Tự (
                  {examTemplateType === 'standard_10pt'
                    ? '0.25 điểm / câu'
                    : autoBalanceCustomPoints && customPointDistribution.counts.part_3_short > 0
                    ? `${formatExamPoints(customPointDistribution.pointsPerType.part_3_short)} điểm / câu — hệ số 1`
                    : 'theo điểm từng câu'}
                  )
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {normalizedExamQuestions
                    .filter((q) => q.sectionId === 'part_3_short')
                    .map((q, idx) => {
                      const rawAns = Array.isArray(q.correctAnswer)
                        ? q.correctAnswer[0] || ''
                        : q.correctAnswer || '';
                      const valRes = validateShortAnswerInput(rawAns, true);
                      return (
                        <div
                          key={q.id}
                          className={`p-3 rounded-xl border ${
                            valRes.valid
                              ? 'border-slate-200 bg-slate-50'
                              : 'border-rose-300 bg-rose-50/40'
                          } space-y-1.5`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>Câu {idx + 1} (Phần III)</span>
                            <span
                              className={
                                valRes.valid ? 'text-emerald-700' : 'text-rose-600'
                              }
                            >
                              {String(rawAns).trim().length}/4 ký tự
                            </span>
                          </div>
                          <input
                            type="text"
                            value={String(rawAns)}
                            onChange={(e) =>
                              updateExamQuestion(q.id, (prev) => ({
                                ...prev,
                                correctAnswer: e.target.value,
                              }))
                            }
                            placeholder="Nhập đáp án 1-4 ký tự..."
                            className="w-full px-2.5 py-1.5 text-xs font-mono font-bold bg-white border border-slate-300 rounded-lg"
                          />
                          {!valRes.valid && valRes.error && (
                            <p className="text-[10px] text-rose-600">{valRes.error}</p>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Đóng
          </button>

          <div className="flex items-center gap-3">
            {status !== 'draft' && !publishValidation.valid && (
              <button
                type="button"
                onClick={() => setStatus('draft')}
                className="px-4 py-2 text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded-xl"
              >
                Chuyển sang Lưu nháp (Draft)
              </button>
            )}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving || !title.trim() || normalizedExamQuestions.length === 0}
              className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-xs flex items-center space-x-2 transition-all"
            >
              {isSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>Đang lưu đề thi & bảo mật đáp án...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>
                    {status === 'draft'
                      ? `Lưu Bản Nháp (${normalizedExamQuestions.length} câu)`
                      : `Xuất Bản Đề Thi (${normalizedExamQuestions.length} câu — ${
                          examTemplateType === 'standard_10pt' || autoBalanceCustomPoints
                            ? '10'
                            : formatExamPoints(publishValidation.totalPoints || totalPoints)
                        } điểm)`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {isLatexModalOpen && (
        <LatexImportModal
          isOpen={isLatexModalOpen}
          onClose={() => setIsLatexModalOpen(false)}
          subjects={subjects}
          defaultSubjectId={subjectId}
          mode="exam_editor"
          onImportQuestions={(imported, _action, importedGroups) => {
            handleImportFromLatex(imported, importedGroups);
            setIsLatexModalOpen(false);
          }}
        />
      )}
    </div>
  );
};
