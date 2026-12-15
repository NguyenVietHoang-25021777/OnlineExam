import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Edit2,
  Trash2,
  Save,
  ArrowLeft,
  HelpCircle,
  FileText,
  Check,
  X,
  Layers,
  ChevronDown,
  Info,
  ArrowUp,
  ArrowDown,
  Plus,
  Play,
  Clock,
  Calendar,
  Users
} from 'lucide-react';
import {
  ExtractedQuestionDraft,
  PracticeCategory,
  Question,
  QuestionDiagram,
  SharedStimulusGroup,
  Subject,
  Topic,
  Skill,
  ClassRoom,
  Examination
} from '../../types';
import { MathRenderer } from '../common/MathRenderer';
import { DiagramRenderer } from '../common/DiagramRenderer';
import { OptionImageInput, PasteableQuestionTextarea } from '../common/PasteableQuestionFields';
import { SharedStimulusManager } from '../common/SharedStimulusManager';
import { PracticeClassificationSelector } from '../common/PracticeClassificationSelector';
import {
  buildAndValidatePracticeClassification,
  inferGradeLevelFromClasses,
} from '../../utils/practiceClassification';
import {
  linkQuestionToGroup,
  syncQuestionsAndStimulusGroups,
  unlinkQuestionFromGroup,
} from '../../utils/sharedStimulus';
import {
  balanceCustomExamQuestionPoints,
  CUSTOM_EXAM_DEFAULT_MAX_POINTS,
  formatExamPoints,
} from '../../utils/examStandard';

interface ExtractionReviewProps {
  documentTitle: string;
  sourceDocId?: string;
  sourceFileName?: string;
  initialQuestions: ExtractedQuestionDraft[];
  initialStimulusGroups?: SharedStimulusGroup[];
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  classes?: ClassRoom[];
  onSaveToQuestionBank: (approvedQuestions: Omit<Question, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'usageCount'>[]) => Promise<void>;
  onCreateExamFromQuestions?: (examData: Omit<Examination, 'id' | 'teacherId' | 'createdAt' | 'updatedAt' | 'submissionsCount'>) => Promise<void>;
  onBack: () => void;
}

export const ExtractionReview: React.FC<ExtractionReviewProps> = ({
  documentTitle,
  sourceDocId,
  sourceFileName,
  initialQuestions,
  initialStimulusGroups = [],
  subjects,
  topics,
  skills,
  classes = [],
  onSaveToQuestionBank,
  onCreateExamFromQuestions,
  onBack
}) => {
  const initialSynced = syncQuestionsAndStimulusGroups(initialStimulusGroups, initialQuestions);
  const [stimulusGroups, setStimulusGroups] = useState<SharedStimulusGroup[]>(
    initialSynced.stimulusGroups
  );
  const [questions, setQuestions] = useState<ExtractedQuestionDraft[]>(initialSynced.questions);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ExtractedQuestionDraft>>({});
  const [saving, setSaving] = useState(false);
  const [targetSubjectId, setTargetSubjectId] = useState<string>(subjects[0]?.id || '');
  const [validationMsg, setValidationMsg] = useState<string>('');

  // Exam Creation Modal State
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [examTitle, setExamTitle] = useState(`Đề kiểm tra: ${documentTitle}`);
  const [examDuration, setExamDuration] = useState(45);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(classes.map(c => c.id));
  const [practiceCategory, setPracticeCategory] = useState<PracticeCategory>('classroom_topic');
  const [gradeLevel, setGradeLevel] = useState<string>(() =>
    inferGradeLevelFromClasses(classes.map(c => c.id), classes)
  );
  const [curriculumChapterId, setCurriculumChapterId] = useState<string>('');
  const [curriculumLessonId, setCurriculumLessonId] = useState<string>('');
  const [classificationError, setClassificationError] = useState<string | null>(null);
  const [startTime, setStartTime] = useState('');
  const [deadline, setDeadline] = useState('');
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [allowNavigation, setAllowNavigation] = useState(true);
  const [autoBalanceToTen, setAutoBalanceToTen] = useState(true);
  const [isCreatingExam, setIsCreatingExam] = useState(false);

  const approvedCount = questions.filter(q => q.approved).length;
  const uncertainCount = questions.filter(q => q.isUncertain).length;

  const toggleApprove = (tempId: string) => {
    setQuestions(prev => prev.map(q => q.tempId === tempId ? { ...q, approved: !q.approved } : q));
  };

  const approveAll = () => {
    setQuestions(prev => prev.map(q => ({ ...q, approved: true })));
  };

  const removeQuestion = (tempId: string) => {
    const remaining = questions.filter(q => q.tempId !== tempId);
    const synced = syncQuestionsAndStimulusGroups(stimulusGroups, remaining);
    setStimulusGroups(synced.stimulusGroups);
    setQuestions(synced.questions);
  };

  // Reordering (keeps group links synced in exact display order)
  const moveUp = (index: number) => {
    if (index === 0) return;
    const copy = [...questions];
    const temp = copy[index];
    copy[index] = copy[index - 1];
    copy[index - 1] = temp;
    const synced = syncQuestionsAndStimulusGroups(stimulusGroups, copy);
    setStimulusGroups(synced.stimulusGroups);
    setQuestions(synced.questions);
  };

  const moveDown = (index: number) => {
    if (index >= questions.length - 1) return;
    const copy = [...questions];
    const temp = copy[index];
    copy[index] = copy[index + 1];
    copy[index + 1] = temp;
    const synced = syncQuestionsAndStimulusGroups(stimulusGroups, copy);
    setStimulusGroups(synced.stimulusGroups);
    setQuestions(synced.questions);
  };

  const handleAssignQuestionGroup = (tempId: string, nextGroupId: string) => {
    const res = nextGroupId
      ? linkQuestionToGroup(stimulusGroups, questions, tempId, nextGroupId)
      : unlinkQuestionFromGroup(stimulusGroups, questions, tempId);
    setStimulusGroups(res.stimulusGroups);
    setQuestions(res.questions);
  };

  // Add question
  const handleAddQuestion = () => {
    const selectedSubject = subjects.find(s => s.id === targetSubjectId);
    const newDraft: ExtractedQuestionDraft = {
      tempId: `draft_manual_${Date.now()}`,
      questionText: 'Nội dung câu hỏi mới...',
      questionType: 'single_choice',
      difficulty: 'medium',
      subjectId: targetSubjectId,
      subjectName: selectedSubject?.name || 'Môn học chung',
      options: [
        { id: 'A', text: 'Lựa chọn A' },
        { id: 'B', text: 'Lựa chọn B' },
        { id: 'C', text: 'Lựa chọn C' },
        { id: 'D', text: 'Lựa chọn D' }
      ],
      correctAnswer: 'A',
      points: 1,
      explanation: '',
      tags: [],
      images: [],
      status: 'approved',
      approved: true,
      isUncertain: false
    };
    setQuestions(prev => [...prev, newDraft]);
    startEditing(newDraft);
  };

  const startEditing = (q: ExtractedQuestionDraft) => {
    setEditingId(q.tempId);
    setEditForm({ ...q, options: q.options ? [...q.options] : [] });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEditing = () => {
    if (!editingId) return;
    setQuestions(prev => prev.map(q => q.tempId === editingId ? { ...q, ...editForm } as ExtractedQuestionDraft : q));
    setEditingId(null);
    setEditForm({});
  };

  // Option handlers in edit form
  const handleAddOption = () => {
    const curOptions = editForm.options || [];
    const nextChar = String.fromCharCode(65 + curOptions.length);
    setEditForm({
      ...editForm,
      options: [...curOptions, { id: nextChar, text: '' }]
    });
  };

  const handleRemoveOption = (index: number) => {
    const curOptions = editForm.options || [];
    setEditForm({
      ...editForm,
      options: curOptions.filter((_, i) => i !== index)
    });
  };

  const handleOptionTextChange = (index: number, text: string) => {
    setEditForm(prev => {
      const curOptions = prev.options ? [...prev.options] : [];
      if (curOptions[index]) {
        curOptions[index] = { ...curOptions[index], text, content: text };
      }
      return { ...prev, options: curOptions };
    });
  };

  const handleOptionDiagramsChange = (index: number, nextDiagrams: QuestionDiagram[]) => {
    setEditForm(prev => {
      const curOptions = prev.options ? [...prev.options] : [];
      if (curOptions[index]) {
        curOptions[index] = { ...curOptions[index], diagrams: nextDiagrams };
      }
      return { ...prev, options: curOptions };
    });
  };

  // Save to Question Bank
  const handleFinalSave = async () => {
    setValidationMsg('');
    const toSave = questions.filter(q => q.approved);
    if (toSave.length === 0) {
      setValidationMsg('Vui lòng chọn phê duyệt ít nhất 1 câu hỏi trước khi lưu vào Ngân hàng câu hỏi.');
      return;
    }

    setSaving(true);
    try {
      const selectedSubject = subjects.find(s => s.id === targetSubjectId);

      const payload = toSave.map(q => ({
        questionText: q.questionText,
        subjectId: targetSubjectId,
        subjectName: selectedSubject?.name || 'Môn học chung',
        topicId: q.topicId,
        topicName: q.topicName,
        skillId: q.skillId,
        skillName: q.skillName,
        questionType: q.questionType,
        difficulty: q.difficulty,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        points: q.points || 1,
        explanation: q.explanation || '',
        tags: q.tags || [],
        diagrams: q.diagrams,
        images: q.images || [],
        stimulusGroupId: q.stimulusGroupId,
        hasSharedStimulus: Boolean(q.stimulusGroupId),
        stimulusQuestionIndex: q.stimulusQuestionIndex,
        hasIndividualMedia: Boolean(
          (q.diagrams && q.diagrams.length > 0) || (q.images && q.images.length > 0)
        ),
        referencedFigureLabel: q.referencedFigureLabel,
        sourceDocumentId: sourceDocId,
        sourceFileName: sourceFileName || documentTitle,
        sourcePage: q.sourcePage || 1,
        sourcePages: q.sourcePages,
        status: 'approved' as const,
        isUncertain: q.isUncertain,
        uncertaintyReason: q.uncertaintyReason,
        confidenceScore: q.confidenceScore || 0.95
      }));

      await onSaveToQuestionBank(payload);
    } finally {
      setSaving(false);
    }
  };

  // Open Exam Creation Modal
  const handleOpenCreateExamModal = () => {
    setValidationMsg('');
    const toSave = questions.filter(q => q.approved);
    if (toSave.length === 0) {
      setValidationMsg('Vui lòng phê duyệt ít nhất 1 câu hỏi để tạo đề thi trực tuyến.');
      return;
    }

    // Default dates
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    setStartTime(now.toISOString().slice(0, 16));

    const end = new Date(Date.now() + 7 * 86400000);
    end.setMinutes(end.getMinutes() - end.getTimezoneOffset());
    setDeadline(end.toISOString().slice(0, 16));

    setIsExamModalOpen(true);
  };

  // Confirm Exam Creation
  const handleConfirmCreateExam = async (status: 'active' | 'scheduled' | 'draft') => {
    if (!onCreateExamFromQuestions) return;

    const approvedQuestions = questions.filter(q => q.approved);
    if (approvedQuestions.length === 0) return;

    const classificationValidation = buildAndValidatePracticeClassification({
      practiceCategory,
      subjectId: targetSubjectId,
      gradeLevel,
      curriculumChapterId,
      curriculumLessonId,
      topics,
      skills,
      subjects,
      requireChapterIfAvailable: status !== 'draft'
    });
    if (!classificationValidation.valid) {
      setClassificationError(classificationValidation.error || 'Vui lòng chọn chương cho đề ôn tập.');
      return;
    }
    setClassificationError(null);

    setIsCreatingExam(true);
    try {
      const selectedSubject = subjects.find(s => s.id === targetSubjectId);
      const classNames = selectedClassIds.map(
        cid => classes.find(c => c.id === cid)?.name || 'Lớp'
      );

      // Map approved drafts to frozen snapshot Question objects while preserving shared stimulus links
      const freezeSeed = Date.now();
      const rawFrozenQuestions: Question[] = approvedQuestions.map((q, idx) => ({
        id: `qst_frozen_${freezeSeed}_${idx}`,
        teacherId: '',
        questionText: q.questionText,
        subjectId: targetSubjectId,
        subjectName: selectedSubject?.name || 'Môn học chung',
        topicId: q.topicId,
        topicName: q.topicName,
        skillId: q.skillId,
        skillName: q.skillName,
        questionType: q.questionType,
        difficulty: q.difficulty,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        points: q.points || 1,
        explanation: q.explanation || '',
        tags: q.tags || [],
        diagrams: q.diagrams,
        images: q.images || [],
        stimulusGroupId: q.stimulusGroupId,
        hasSharedStimulus: Boolean(q.stimulusGroupId),
        stimulusQuestionIndex: q.stimulusQuestionIndex,
        hasIndividualMedia: Boolean(
          (q.diagrams && q.diagrams.length > 0) || (q.images && q.images.length > 0)
        ),
        referencedFigureLabel: q.referencedFigureLabel,
        sourcePage: q.sourcePage,
        sourcePages: q.sourcePages,
        usageCount: 1,
        status: 'approved',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }));

      // Keep only stimulus groups referenced by at least one approved question (or manually created with content)
      const usedGroupIds = new Set(
        rawFrozenQuestions.map(q => q.stimulusGroupId).filter((id): id is string => Boolean(id))
      );
      const activeStimulusGroups = stimulusGroups.filter(
        g => usedGroupIds.has(g.id) || (g.linkedQuestionIds.length === 0 && g.content.trim().length > 0)
      );
      const syncedExamData = syncQuestionsAndStimulusGroups(activeStimulusGroups, rawFrozenQuestions);
      const frozenQuestions = autoBalanceToTen
        ? balanceCustomExamQuestionPoints(syncedExamData.questions, CUSTOM_EXAM_DEFAULT_MAX_POINTS)
        : syncedExamData.questions;
      const frozenStimulusGroups = syncedExamData.stimulusGroups;

      const totalPoints = autoBalanceToTen
        ? CUSTOM_EXAM_DEFAULT_MAX_POINTS
        : frozenQuestions.reduce((sum, q) => sum + (q.points || 1), 0);

      await onCreateExamFromQuestions({
        title: examTitle.trim() || `Đề thi: ${documentTitle}`,
        description: `Đề thi trực tuyến được tạo từ tài liệu "${sourceFileName || documentTitle}" thông qua Document AI.`,
        examTemplateType: 'custom',
        templateType: 'custom',
        subjectId: targetSubjectId,
        subjectName: selectedSubject?.name || 'Môn học chung',
        ...classificationValidation.payload,
        classIds: selectedClassIds,
        classNames,
        durationMinutes: examDuration || 45,
        totalQuestions: frozenQuestions.length,
        totalPoints: Number(totalPoints.toFixed(2)),
        startTime: startTime ? new Date(startTime).toISOString() : new Date().toISOString(),
        deadline: deadline ? new Date(deadline).toISOString() : new Date(Date.now() + 7 * 86400000).toISOString(),
        status,
        shuffleQuestions,
        shuffleOptions,
        allowNavigation,
        questions: frozenQuestions,
        stimulusGroups: frozenStimulusGroups
      });

      setIsExamModalOpen(false);
    } finally {
      setIsCreatingExam(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                  Document AI Review
                </span>
                <span className="text-xs text-slate-400">
                  {questions.length} câu hỏi bóc tách
                </span>
              </div>
              <h1 className="text-lg font-bold text-slate-900 mt-0.5">
                Kiểm Duyệt & Cấu Hình Đề Thi: {documentTitle}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleAddQuestion}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm câu hỏi</span>
            </button>

            <button
              onClick={approveAll}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Duyệt tất cả ({questions.length})</span>
            </button>

            <button
              onClick={handleFinalSave}
              disabled={saving || approvedCount === 0}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 shadow-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Save className="w-4 h-4 text-slate-500" />
              <span>{saving ? 'Đang lưu...' : `Lưu vào Ngân hàng (${approvedCount})`}</span>
            </button>

            {onCreateExamFromQuestions && (
              <button
                onClick={handleOpenCreateExamModal}
                disabled={approvedCount === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Layers className="w-4 h-4 text-amber-300" />
                <span>Tạo kỳ thi trực tuyến ngay ({approvedCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Indicators & Subject Select */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Đã phê duyệt: {approvedCount} / {questions.length}</span>
            </span>

            {uncertainCount > 0 && (
              <span className="flex items-center gap-1.5 text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded-full">
                <AlertTriangle className="w-4 h-4" />
                <span>Cần kiểm tra kỹ: {uncertainCount} câu</span>
              </span>
            )}
            {validationMsg && (
              <span className="flex items-center gap-1.5 text-rose-700 font-semibold bg-rose-50 px-2.5 py-0.5 rounded-full">
                <AlertTriangle className="w-4 h-4" />
                <span>{validationMsg}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Lưu vào bộ môn:</span>
            <select
              value={targetSubjectId}
              onChange={e => setTargetSubjectId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-medium text-xs text-slate-800"
            >
              {subjects.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Shared Stimulus Groups Manager (Review, Edit, Create, Merge, Split, Preview, Safe Delete) */}
      <SharedStimulusManager
        stimulusGroups={stimulusGroups}
        questions={questions}
        onChange={(nextGroups, nextQuestions) => {
          setStimulusGroups(nextGroups);
          setQuestions(nextQuestions);
        }}
      />

      {/* Questions Review List */}
      <div className="space-y-4">
        {questions.map((q, index) => {
          const isEditing = editingId === q.tempId;
          const linkedGroup = q.stimulusGroupId
            ? stimulusGroups.find(g => g.id === q.stimulusGroupId)
            : undefined;

          return (
            <div
              key={q.tempId}
              className={`p-5 rounded-2xl bg-white border transition-all ${
                q.approved
                  ? 'border-slate-200/80 shadow-xs'
                  : 'border-slate-200 opacity-60 bg-slate-50/50'
              } ${q.isUncertain ? 'ring-1 ring-amber-300' : ''}`}
            >
              {isEditing ? (
                /* Edit Question Form */
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="font-bold text-sm text-indigo-700">Chỉnh sửa Câu {index + 1}</span>
                    <span className="text-slate-400">Hỗ trợ công thức LaTeX: $...$ hoặc $$...$$</span>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Nội dung câu hỏi (nhấn Ctrl+V để dán ảnh chụp trực tiếp):
                    </label>
                    <PasteableQuestionTextarea
                      rows={3}
                      value={editForm.questionText || ''}
                      onChange={val => setEditForm(prev => ({ ...prev, questionText: val }))}
                      diagrams={editForm.diagrams}
                      images={editForm.images}
                      onMediaChange={(nextDiagrams, nextImageUrls) =>
                        setEditForm(prev => ({
                          ...prev,
                          diagrams: nextDiagrams,
                          images: nextImageUrls,
                        }))
                      }
                      placeholder="Nhập nội dung câu hỏi hoặc nhấn Ctrl+V để dán ảnh chụp..."
                      className="w-full p-2.5 rounded-xl border border-slate-300 font-mono text-xs"
                    />
                    <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] font-bold text-slate-600 mb-2">
                        Hình vẽ / Đồ thị minh họa câu hỏi:
                      </div>
                      <DiagramRenderer
                        diagrams={editForm.diagrams}
                        images={editForm.images}
                        editable
                        compact
                        onChange={(nextDiagrams, nextImageUrls) =>
                          setEditForm(prev => ({
                            ...prev,
                            diagrams: nextDiagrams,
                            images: nextImageUrls,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Loại câu hỏi:</label>
                      <select
                        value={editForm.questionType || 'single_choice'}
                        onChange={e => setEditForm({ ...editForm, questionType: e.target.value as any })}
                        className="w-full p-2 rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="single_choice">Trắc nghiệm 1 đáp án</option>
                        <option value="multiple_choice">Nhiều đáp án</option>
                        <option value="true_false">Đúng / Sai</option>
                        <option value="fill_in_the_blank">Điền khuyết</option>
                        <option value="numeric">Điền số</option>
                        <option value="short_answer">Trả lời ngắn</option>
                        <option value="essay">Tự luận</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Độ khó:</label>
                      <select
                        value={editForm.difficulty || 'medium'}
                        onChange={e => setEditForm({ ...editForm, difficulty: e.target.value as any })}
                        className="w-full p-2 rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="easy">Dễ (Nhận biết)</option>
                        <option value="medium">Vừa (Thông hiểu)</option>
                        <option value="hard">Khó (Vận dụng)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Điểm câu:</label>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={editForm.points || 1}
                        onChange={e => setEditForm({ ...editForm, points: Number(e.target.value) })}
                        className="w-full p-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  {/* Options edit */}
                  {(editForm.questionType === 'single_choice' || editForm.questionType === 'multiple_choice') && (
                    <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700">Các phương án lựa chọn:</span>
                        <button
                          type="button"
                          onClick={handleAddOption}
                          className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Thêm phương án</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        {(editForm.options || []).map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-start gap-2">
                            <span className="w-6 pt-2 font-bold text-center text-slate-600 shrink-0">{opt.id}.</span>
                            <OptionImageInput
                              value={opt.text}
                              onChange={val => handleOptionTextChange(oIdx, val)}
                              diagrams={opt.diagrams}
                              onDiagramsChange={nextDiagrams => handleOptionDiagramsChange(oIdx, nextDiagrams)}
                              optionLabel={opt.id}
                              placeholder={`Nội dung lựa chọn ${opt.id} (Ctrl+V để dán ảnh)...`}
                              inputClassName="flex-1 min-w-0 p-2 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveOption(oIdx)}
                              className="p-1.5 mt-0.5 text-slate-400 hover:text-rose-600 rounded shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-slate-200 flex items-center gap-3">
                        <span className="font-semibold text-slate-700">Đáp án đúng:</span>
                        <select
                          value={typeof editForm.correctAnswer === 'string' ? editForm.correctAnswer : ''}
                          onChange={e => setEditForm({ ...editForm, correctAnswer: e.target.value })}
                          className="px-3 py-1 rounded-lg border border-slate-300 bg-white font-bold text-emerald-700"
                        >
                          <option value="">-- Chưa chỉ định --</option>
                          {(editForm.options || []).map(opt => (
                            <option key={opt.id} value={opt.id}>
                              {opt.id}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Explanation */}
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Lời giải / Hướng dẫn giải chi tiết:</label>
                    <textarea
                      rows={2}
                      value={editForm.explanation || ''}
                      onChange={e => setEditForm({ ...editForm, explanation: e.target.value })}
                      placeholder="Giải thích các bước..."
                      className="w-full p-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>

                  {/* Actions */}
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Hủy bỏ
                    </button>
                    <button
                      type="button"
                      onClick={saveEditing}
                      className="px-4 py-1.5 rounded-lg bg-indigo-600 font-bold text-white hover:bg-indigo-700 shadow-xs"
                    >
                      Lưu thay đổi
                    </button>
                  </div>
                </div>
              ) : (
                /* Question View Card */
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-lg">
                        Câu {index + 1}
                      </span>

                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700">
                        {q.questionType === 'single_choice'
                          ? 'Trắc nghiệm 1 đáp án'
                          : q.questionType === 'multiple_choice'
                          ? 'Nhiều đáp án'
                          : q.questionType === 'true_false'
                          ? 'Đúng / Sai'
                          : q.questionType === 'essay'
                          ? 'Tự luận'
                          : 'Điền câu trả lời'}
                      </span>

                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        q.difficulty === 'easy'
                          ? 'bg-emerald-50 text-emerald-700'
                          : q.difficulty === 'hard'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}>
                        {q.difficulty === 'easy' ? 'Dễ' : q.difficulty === 'hard' ? 'Khó' : 'Trung bình'}
                      </span>

                      <span className="text-[11px] font-semibold text-indigo-600">
                        {q.points || 1} điểm
                      </span>

                      {linkedGroup ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-100 text-sky-900 border border-sky-200">
                          Dữ kiện chung: {linkedGroup.title}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                          Câu hỏi độc lập
                        </span>
                      )}

                      {stimulusGroups.length > 0 && (
                        <select
                          value={q.stimulusGroupId || ''}
                          onChange={e => handleAssignQuestionGroup(q.tempId, e.target.value)}
                          title="Chọn hoặc tách nhóm dữ kiện dùng chung cho câu hỏi này"
                          className="px-2 py-0.5 rounded-lg border border-slate-200 bg-white text-[10px] font-semibold text-slate-700 max-w-[180px]"
                        >
                          <option value="">Độc lập (không dùng chung)</option>
                          {stimulusGroups.map(g => (
                            <option key={g.id} value={g.id}>
                              Nhóm: {g.title}
                            </option>
                          ))}
                        </select>
                      )}

                      {q.isUncertain && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{q.uncertaintyReason || 'Cần kiểm tra lại'}</span>
                        </span>
                      )}
                    </div>

                    {/* Question Action Controls (Reorder, Edit, Delete, Toggle Approve) */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => moveUp(index)}
                        disabled={index === 0}
                        title="Di chuyển lên trên"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => moveDown(index)}
                        disabled={index === questions.length - 1}
                        title="Di chuyển xuống dưới"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => startEditing(q)}
                        title="Chỉnh sửa câu hỏi"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => removeQuestion(q.tempId)}
                        title="Xóa câu hỏi"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => toggleApprove(q.tempId)}
                        className={`ml-2 px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1 transition-all ${
                          q.approved
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{q.approved ? 'Đã duyệt' : 'Duyệt'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Render Question Text & Diagrams with LaTeX */}
                  <div className="text-sm text-slate-800 font-medium leading-relaxed space-y-2.5">
                    <MathRenderer content={q.questionText} />
                    <DiagramRenderer diagrams={q.diagrams} images={q.images} compact />
                  </div>

                  {/* Render Options */}
                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {q.options.map(opt => {
                        const isCorrect = q.correctAnswer === opt.id || (Array.isArray(q.correctAnswer) && q.correctAnswer.includes(opt.id));
                        return (
                          <div
                            key={opt.id}
                            className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 transition-colors ${
                              isCorrect
                                ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950 font-semibold'
                                : 'bg-slate-50/60 border-slate-200 text-slate-700'
                            }`}
                          >
                            <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 ${
                              isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {opt.id}
                            </span>
                            <div className="flex-1 min-w-0 space-y-1.5">
                              {opt.text && <MathRenderer content={opt.text} />}
                              {opt.diagrams && opt.diagrams.length > 0 && (
                                <DiagramRenderer diagrams={opt.diagrams} compact variant="option" />
                              )}
                            </div>
                            {isCorrect && (
                              <span className="text-[10px] font-bold text-emerald-600 shrink-0">
                                (Đáp án)
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Correct Answer or Explanation if present */}
                  {q.correctAnswer && !q.options?.length && (
                    <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-200 text-xs text-emerald-800 font-semibold">
                      Đáp án đúng: {q.correctAnswer}
                    </div>
                  )}

                  {q.explanation && (
                    <div className="p-2.5 bg-blue-50/70 rounded-xl border border-blue-100 text-xs text-blue-900">
                      <strong>Lời giải:</strong> <MathRenderer content={q.explanation} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Exam Configuration Dialog Modal */}
      {isExamModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Layers className="w-4 h-4 text-indigo-600" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Cấu Hình Kỳ Thi Trực Tuyến Từ Tài Liệu
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {approvedCount} câu hỏi đã được phê duyệt sẽ được đóng băng snapshot vào đề thi
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsExamModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Tiêu đề kỳ thi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={e => setExamTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-sm"
                />
              </div>

              <PracticeClassificationSelector
                practiceCategory={practiceCategory}
                onChangePracticeCategory={next => {
                  setPracticeCategory(next);
                  setClassificationError(null);
                }}
                subjectId={targetSubjectId}
                onChangeSubjectId={nextSub => {
                  setTargetSubjectId(nextSub);
                  setClassificationError(null);
                }}
                gradeLevel={gradeLevel}
                onChangeGradeLevel={setGradeLevel}
                curriculumChapterId={curriculumChapterId}
                onChangeCurriculumChapterId={nextCh => {
                  setCurriculumChapterId(nextCh);
                  setClassificationError(null);
                }}
                curriculumLessonId={curriculumLessonId}
                onChangeCurriculumLessonId={setCurriculumLessonId}
                subjects={subjects}
                topics={topics}
                skills={skills}
                compact
                validationError={classificationError}
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Thời gian làm bài (Phút):</label>
                  <input
                    type="number"
                    min="5"
                    max="300"
                    value={examDuration}
                    onChange={e => setExamDuration(Number(e.target.value) || 45)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-indigo-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tổng số câu / Điểm:</label>
                  <div className="px-3 py-2 rounded-xl bg-slate-100 font-bold text-slate-700">
                    {approvedCount} câu &bull;{' '}
                    {autoBalanceToTen
                      ? '10'
                      : formatExamPoints(
                          questions.filter(q => q.approved).reduce((s, q) => s + (q.points || 1), 0)
                        )}{' '}
                    điểm
                  </div>
                  <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoBalanceToTen}
                      onChange={e => setAutoBalanceToTen(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Tự cân bằng về 10đ (TN ×1, Đ/S ×4, TLN ×1)</span>
                  </label>
                </div>
              </div>

              {/* Class selection */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Phân công cho lớp học:
                </label>
                <div className="flex flex-wrap gap-2">
                  {classes.map(c => {
                    const isSelected = selectedClassIds.includes(c.id);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() =>
                          setSelectedClassIds(prev =>
                            isSelected ? prev.filter(id => id !== c.id) : [...prev, c.id]
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {isSelected && '✓ '}
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Schedule time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Thời điểm mở thi:</label>
                  <input
                    type="datetime-local"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Thời hạn đóng đề thi:</label>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={e => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              {/* Anti-cheat & Shuffle options */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="font-semibold text-slate-700">Cài đặt phòng thi:</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shuffleQuestions}
                      onChange={e => setShuffleQuestions(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Xáo trộn câu hỏi</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shuffleOptions}
                      onChange={e => setShuffleOptions(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Xáo trộn đáp án</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowNavigation}
                      onChange={e => setAllowNavigation(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Cho phép xem lại câu</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsExamModalOpen(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Hủy
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleConfirmCreateExam('draft')}
                  disabled={isCreatingExam}
                  className="px-4 py-2 font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl"
                >
                  {isCreatingExam ? 'Đang tạo...' : 'Lưu bản nháp'}
                </button>

                <button
                  type="button"
                  onClick={() => handleConfirmCreateExam('active')}
                  disabled={isCreatingExam || selectedClassIds.length === 0}
                  className="px-5 py-2 font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isCreatingExam ? 'Đang xuất bản...' : 'Xuất bản & Cho phép thi ngay'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
