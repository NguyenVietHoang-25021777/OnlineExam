import React, { useMemo } from 'react';
import { BookOpen, GraduationCap, AlertCircle, Layers } from 'lucide-react';
import { PracticeCategory, Skill, Subject, Topic } from '../../types';
import {
  GRADE_LEVEL_OPTIONS,
  PRACTICE_CATEGORY_META,
  getChaptersForSubject,
  getLessonsForChapter,
  normalizeGradeLevel,
} from '../../utils/practiceClassification';

interface PracticeClassificationSelectorProps {
  practiceCategory: PracticeCategory;
  onChangePracticeCategory: (category: PracticeCategory) => void;
  subjectId: string;
  onChangeSubjectId?: (subjectId: string) => void;
  gradeLevel: string;
  onChangeGradeLevel: (gradeLevel: string) => void;
  curriculumChapterId: string;
  onChangeCurriculumChapterId: (chapterId: string) => void;
  curriculumLessonId: string;
  onChangeCurriculumLessonId: (lessonId: string) => void;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  showSubjectSelector?: boolean;
  compact?: boolean;
  validationError?: string | null;
}

export const PracticeClassificationSelector: React.FC<PracticeClassificationSelectorProps> = ({
  practiceCategory,
  onChangePracticeCategory,
  subjectId,
  onChangeSubjectId,
  gradeLevel,
  onChangeGradeLevel,
  curriculumChapterId,
  onChangeCurriculumChapterId,
  curriculumLessonId,
  onChangeCurriculumLessonId,
  subjects,
  topics,
  skills,
  showSubjectSelector = true,
  compact = false,
  validationError,
}) => {
  const normalizedGrade = normalizeGradeLevel(gradeLevel);

  const availableChapters = useMemo(
    () => getChaptersForSubject(topics, subjectId, normalizedGrade, subjects),
    [topics, subjectId, normalizedGrade, subjects]
  );

  const availableLessons = useMemo(
    () => getLessonsForChapter(skills, subjectId, curriculumChapterId),
    [skills, subjectId, curriculumChapterId]
  );

  const handleCategorySelect = (next: PracticeCategory) => {
    onChangePracticeCategory(next);
    if (next === 'thptqg') {
      onChangeCurriculumChapterId('');
      onChangeCurriculumLessonId('');
    }
  };

  const handleSubjectChange = (nextSubjectId: string) => {
    onChangeSubjectId?.(nextSubjectId);
    onChangeCurriculumChapterId('');
    onChangeCurriculumLessonId('');
  };

  const handleChapterChange = (nextChapterId: string) => {
    onChangeCurriculumChapterId(nextChapterId);
    onChangeCurriculumLessonId('');
  };

  const handleGradeChange = (nextGrade: string) => {
    onChangeGradeLevel(nextGrade);
    if (practiceCategory === 'classroom_topic' && curriculumChapterId) {
      const nextChapters = getChaptersForSubject(topics, subjectId, nextGrade, subjects);
      if (!nextChapters.some((ch) => ch.id === curriculumChapterId)) {
        onChangeCurriculumChapterId('');
        onChangeCurriculumLessonId('');
      }
    }
  };

  const selectedSubject = subjects.find((s) => s.id === subjectId);

  return (
    <div
      className={`rounded-2xl border border-slate-200/90 bg-slate-50/70 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-4'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
            Phân loại nội dung ôn tập *
          </span>
        </div>
        <span className="text-[11px] text-slate-500">
          Đồng bộ trực tiếp từ Quản lý Môn học &amp; Chương trình
        </span>
      </div>

      {/* Category Choice Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => handleCategorySelect('classroom_topic')}
          className={`text-left rounded-xl border p-3 transition-all cursor-pointer flex items-start gap-2.5 ${
            practiceCategory === 'classroom_topic'
              ? 'border-indigo-600 bg-white ring-2 ring-indigo-500/15 shadow-xs'
              : 'border-slate-200 bg-white/70 hover:bg-white hover:border-slate-300'
          }`}
        >
          <div
            className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
              practiceCategory === 'classroom_topic'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 leading-snug">
              {PRACTICE_CATEGORY_META.classroom_topic.labelVi}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
              Gắn với chương trình học theo môn và chương cụ thể trên lớp.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCategorySelect('thptqg')}
          className={`text-left rounded-xl border p-3 transition-all cursor-pointer flex items-start gap-2.5 ${
            practiceCategory === 'thptqg'
              ? 'border-amber-600 bg-white ring-2 ring-amber-500/15 shadow-xs'
              : 'border-slate-200 bg-white/70 hover:bg-white hover:border-slate-300'
          }`}
        >
          <div
            className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
              practiceCategory === 'thptqg'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 leading-snug">
              {PRACTICE_CATEGORY_META.thptqg.labelVi}
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
              Đề thi thử, đề luyện tổng hợp THPTQG (không ràng buộc 1 chương).
            </p>
          </div>
        </button>
      </div>

      {/* Subject + Grade row */}
      <div className={`grid grid-cols-1 ${showSubjectSelector ? 'sm:grid-cols-2' : ''} gap-3`}>
        {showSubjectSelector && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Môn học *</label>
            <select
              value={subjectId}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-800 font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">-- Chọn môn học --</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Khối lớp {practiceCategory === 'thptqg' ? '(tùy chọn)' : '(nếu áp dụng)'}
          </label>
          <select
            value={normalizedGrade}
            onChange={(e) => handleGradeChange(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-800 font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            {GRADE_LEVEL_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Conditional Chapter & Lesson Selectors */}
      {practiceCategory === 'classroom_topic' ? (
        <div className="space-y-3 pt-1 border-t border-slate-200/70">
          {!subjectId ? (
            <p className="text-xs text-slate-500 italic">
              Chọn môn học để tải danh sách chương từ Quản lý Môn học &amp; Chương trình.
            </p>
          ) : availableChapters.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                Môn <strong>{selectedSubject?.name || 'đã chọn'}</strong> chưa có chương nào trong
                mục <strong>Quản lý Môn học &amp; Chương trình</strong>. Bạn vẫn có thể lưu bài và
                gắn chương sau khi cập nhật chương trình học.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chương / Chủ đề *
                </label>
                <select
                  value={curriculumChapterId}
                  onChange={(e) => handleChapterChange(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-xl border bg-white text-slate-800 font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500 ${
                    validationError && !curriculumChapterId
                      ? 'border-rose-400 ring-1 ring-rose-300'
                      : 'border-slate-200'
                  }`}
                >
                  <option value="">-- Chọn chương trong chương trình học --</option>
                  {availableChapters.map((topic) => {
                    const lowerName = topic.name.trim().toLowerCase();
                    const hasExplicitPrefix =
                      lowerName.startsWith('chương') ||
                      lowerName.startsWith('chuyên đề') ||
                      lowerName.startsWith('chủ đề') ||
                      lowerName.startsWith('lớp ');
                    return (
                      <option key={topic.id} value={topic.id}>
                        {typeof topic.order === 'number' && !hasExplicitPrefix
                          ? `Chương ${topic.order}: ${topic.name}`
                          : topic.name}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bài học / Kỹ năng (tùy chọn)
                </label>
                <select
                  value={curriculumLessonId}
                  onChange={(e) => onChangeCurriculumLessonId(e.target.value)}
                  disabled={!curriculumChapterId || availableLessons.length === 0}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-800 font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {!curriculumChapterId
                      ? '-- Chọn chương trước --'
                      : availableLessons.length === 0
                      ? 'Chương này chưa có mục bài học riêng'
                      : '-- Áp dụng cho toàn bộ chương --'}
                  </option>
                  {availableLessons.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.code ? `[${skill.code}] ${skill.name}` : skill.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="pt-1 border-t border-slate-200/70 text-xs text-slate-600">
          Chế độ <strong>Ôn thi tốt nghiệp THPTQG</strong> không yêu cầu chọn một chương cụ thể và
          sẽ hiển thị trong mục ôn thi THPTQG riêng của học sinh.
        </div>
      )}

      {validationError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 flex items-center gap-2 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
};
