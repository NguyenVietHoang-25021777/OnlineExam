import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  X,
  AlertCircle,
  CheckCircle,
  HelpCircle,
  Sliders,
  Clock,
  Layers,
  Award,
  BookOpenCheck
} from 'lucide-react';
import { Subject, Topic, Skill, ClassRoom, Question, ExamGeneratorCriteria, PracticeCategory } from '../../types';
import { PracticeClassificationSelector } from '../common/PracticeClassificationSelector';
import { buildAndValidatePracticeClassification } from '../../utils/practiceClassification';
import { normalizeDatetimeLocalToIso } from '../../utils/examDeadline';

interface ExamGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  classes: ClassRoom[];
  bankQuestions: Question[];
  onGenerate: (criteria: ExamGeneratorCriteria) => Promise<void>;
  isGenerating?: boolean;
}

export const ExamGeneratorModal: React.FC<ExamGeneratorModalProps> = ({
  isOpen,
  onClose,
  subjects,
  topics,
  skills,
  classes,
  bankQuestions,
  onGenerate,
  isGenerating = false
}) => {
  const [title, setTitle] = useState('');
  const [practiceCategory, setPracticeCategory] = useState<PracticeCategory>('classroom_topic');
  const [gradeLevel, setGradeLevel] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id || '');
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [classificationError, setClassificationError] = useState<string | null>(null);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(classes.map(c => c.id));
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [totalPoints, setTotalPoints] = useState(10);

  // Difficulty distribution
  const [easyPercent, setEasyPercent] = useState(40);
  const [mediumPercent, setMediumPercent] = useState(40);
  const [hardPercent, setHardPercent] = useState(20);

  // Exam behavior options
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [allowNavigation, setAllowNavigation] = useState(true);
  const [deadline, setDeadline] = useState('');

  // Auto set title when subject changes
  const handleSubjectChange = (subId: string) => {
    setSelectedSubjectId(subId);
    setSelectedTopicId('');
    setSelectedSkillId('');
    const sub = subjects.find(s => s.id === subId);
    if (sub && !title) {
      setTitle(`Kỳ thi khảo sát kiến thức môn ${sub.name}`);
    }
  };

  // Check matching questions in the question bank
  const bankStats = useMemo(() => {
    const effectiveTopicId = practiceCategory === 'classroom_topic' ? selectedTopicId : '';
    const effectiveSkillId = practiceCategory === 'classroom_topic' ? selectedSkillId : '';
    const matching = bankQuestions.filter(q => {
      if (q.status !== 'approved') return false;
      if (selectedSubjectId && q.subjectId !== selectedSubjectId) return false;
      if (effectiveTopicId && q.topicId !== effectiveTopicId) return false;
      if (effectiveSkillId && q.skillId !== effectiveSkillId) return false;
      return true;
    });

    const easyCount = matching.filter(q => q.difficulty === 'easy').length;
    const mediumCount = matching.filter(q => q.difficulty === 'medium').length;
    const hardCount = matching.filter(q => q.difficulty === 'hard').length;

    return {
      total: matching.length,
      easyCount,
      mediumCount,
      hardCount
    };
  }, [bankQuestions, practiceCategory, selectedSubjectId, selectedTopicId, selectedSkillId]);

  // Calculate target question counts based on percentages
  const targetEasy = Math.round((totalQuestions * easyPercent) / 100);
  const targetMedium = Math.round((totalQuestions * mediumPercent) / 100);
  const targetHard = Math.max(0, totalQuestions - targetEasy - targetMedium);

  const percentSum = easyPercent + mediumPercent + hardPercent;
  const isPercentValid = percentSum === 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!selectedSubjectId) return;
    if (selectedClassIds.length === 0) return;
    if (!isPercentValid) return;

    const classificationValidation = buildAndValidatePracticeClassification({
      practiceCategory,
      subjectId: selectedSubjectId,
      gradeLevel,
      curriculumChapterId: selectedTopicId,
      curriculumLessonId: selectedSkillId,
      topics,
      skills,
      subjects,
      requireChapterIfAvailable: true
    });

    if (!classificationValidation.valid) {
      setClassificationError(classificationValidation.error || 'Vui lòng chọn chương cho đề ôn tập.');
      return;
    }
    setClassificationError(null);

    const payload = classificationValidation.payload;

    await onGenerate({
      title: title.trim(),
      subjectId: selectedSubjectId,
      practiceCategory: payload.practiceCategory,
      gradeLevel: payload.gradeLevel,
      curriculumChapterId: payload.curriculumChapterId || undefined,
      curriculumLessonId: payload.curriculumLessonId || undefined,
      topicId: payload.curriculumChapterId || undefined,
      skillId: payload.curriculumLessonId || undefined,
      classIds: selectedClassIds,
      totalQuestions,
      durationMinutes,
      totalPoints,
      easyPercent,
      mediumPercent,
      hardPercent,
      shuffleQuestions,
      shuffleOptions,
      allowNavigation,
      deadline: normalizeDatetimeLocalToIso(deadline),
      startTime: new Date().toISOString()
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-700 via-indigo-600 to-blue-600 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-amber-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Tạo Đề Thi Tự Động (Ma Trận Đề)</h2>
              <p className="text-xs text-indigo-100">
                Tự động chọn lọc câu hỏi theo cấu trúc ma trận năng lực và độ phân hóa
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* General Information */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <BookOpenCheck className="w-4 h-4 text-indigo-600" />
              1. Thông tin chung kỳ thi
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tiêu đề kỳ thi <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="VD: Kiểm Tra Định Kỳ 45 Phút - Khảo Sát Hàm Số"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <PracticeClassificationSelector
              practiceCategory={practiceCategory}
              onChangePracticeCategory={next => {
                setPracticeCategory(next);
                setClassificationError(null);
                if (next === 'thptqg') {
                  setSelectedTopicId('');
                  setSelectedSkillId('');
                }
              }}
              subjectId={selectedSubjectId}
              onChangeSubjectId={subId => {
                handleSubjectChange(subId);
                setClassificationError(null);
              }}
              gradeLevel={gradeLevel}
              onChangeGradeLevel={setGradeLevel}
              curriculumChapterId={selectedTopicId}
              onChangeCurriculumChapterId={chId => {
                setSelectedTopicId(chId);
                setClassificationError(null);
              }}
              curriculumLessonId={selectedSkillId}
              onChangeCurriculumLessonId={setSelectedSkillId}
              subjects={subjects}
              topics={topics}
              skills={skills}
              compact
              validationError={classificationError}
            />

            {/* Target Classes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Giao cho các lớp học <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {classes.map(cls => {
                  const isSelected = selectedClassIds.includes(cls.id);
                  return (
                    <button
                      type="button"
                      key={cls.id}
                      onClick={() => {
                        setSelectedClassIds(prev =>
                          isSelected ? prev.filter(id => id !== cls.id) : [...prev, cls.id]
                        );
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-300 font-semibold'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {cls.name} ({cls.studentIds?.length || 0} HS)
                    </button>
                  );
                })}
              </div>
              {selectedClassIds.length === 0 && (
                <p className="text-xs text-rose-500 mt-1">Vui lòng chọn ít nhất một lớp học.</p>
              )}
            </div>
          </div>

          {/* Matrix & Distribution */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-600" />
              2. Ma trận phân hóa & Số lượng câu hỏi
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tổng số câu hỏi
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={totalQuestions}
                    onChange={e => setTotalQuestions(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">câu</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Thời lượng làm bài
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={durationMinutes}
                    onChange={e => setDurationMinutes(Math.max(1, parseInt(e.target.value) || 15))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">phút</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tổng thang điểm
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={totalPoints}
                    onChange={e => setTotalPoints(Math.max(1, parseInt(e.target.value) || 10))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400">điểm</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Tự cân bằng điểm theo hệ số: Trắc nghiệm (×1), Đúng/Sai (×4), Trả lời ngắn (×1).
                </p>
              </div>
            </div>

            {/* Difficulty sliders */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Tỷ lệ phân bổ độ khó (Tổng: {percentSum}%)</span>
                {!isPercentValid ? (
                  <span className="text-xs font-semibold text-rose-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Tổng phải đúng 100%
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" /> Hợp lệ (100%)
                  </span>
                )}
              </div>

              {/* Easy */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-emerald-700">
                    🟢 Nhận biết / Dễ: {easyPercent}% ({targetEasy} câu)
                  </span>
                  <span className="text-slate-500">Trong kho: {bankStats.easyCount} câu</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={easyPercent}
                  onChange={e => setEasyPercent(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Medium */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-amber-700">
                    🟡 Thông hiểu / Trung bình: {mediumPercent}% ({targetMedium} câu)
                  </span>
                  <span className="text-slate-500">Trong kho: {bankStats.mediumCount} câu</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={mediumPercent}
                  onChange={e => setMediumPercent(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              {/* Hard */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-rose-700">
                    🔴 Vận dụng cao / Khó: {hardPercent}% ({targetHard} câu)
                  </span>
                  <span className="text-slate-500">Trong kho: {bankStats.hardCount} câu</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={hardPercent}
                  onChange={e => setHardPercent(Number(e.target.value))}
                  className="w-full accent-rose-600 cursor-pointer"
                />
              </div>

              {/* Availability Notice */}
              <div className="mt-2 pt-2 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                <span>
                  Tổng câu phù hợp trong ngân hàng:{' '}
                  <strong className="text-indigo-600 font-bold">{bankStats.total} câu</strong>
                </span>
                {bankStats.total < totalQuestions && (
                  <span className="text-amber-600 font-medium">
                    ⚠️ Ngân hàng có ít hơn {totalQuestions} câu, hệ thống sẽ lấy tối đa câu có sẵn.
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Exam security & options */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              3. Cấu hình làm bài & Liêm chính
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex items-center space-x-2 p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={e => setShuffleQuestions(e.target.checked)}
                  className="rounded-sm text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-medium text-slate-700">Xáo trộn thứ tự câu hỏi</span>
              </label>

              <label className="flex items-center space-x-2 p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={shuffleOptions}
                  onChange={e => setShuffleOptions(e.target.checked)}
                  className="rounded-sm text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-medium text-slate-700">Xáo trộn đáp án trắc nghiệm</span>
              </label>

              <label className="flex items-center space-x-2 p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={allowNavigation}
                  onChange={e => setAllowNavigation(e.target.checked)}
                  className="rounded-sm text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-medium text-slate-700">Cho phép quay lại câu trước</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hạn chót nộp bài (Deadline)
              </label>
              <input
                type="datetime-local"
                value={deadline}
                onChange={e => setDeadline(e.target.value)}
                className="w-full sm:w-72 px-3 py-2 text-sm rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Học sinh sẽ không thể bắt đầu hoặc nộp bài sau thời gian này.
              </p>
            </div>
          </div>
        </form>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            disabled={isGenerating}
            className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Hủy bỏ
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isGenerating || !isPercentValid || !title.trim() || selectedClassIds.length === 0}
            className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-xs flex items-center space-x-2 transition-all"
          >
            {isGenerating ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Đang trích xuất ma trận & tạo đề...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Sinh đề thi & Xuất bản</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
