import React, { useState, useMemo } from 'react';
import { X, Tag, ShieldCheck, AlertCircle, BookOpen, Layers, Loader2 } from 'lucide-react';
import { PracticeCategory, Skill, Subject, Topic } from '../../types';
import {
  buildClassificationPatch,
  ClassificationClearableField,
  ClassificationPatch,
  getChaptersForSubject,
  getLessonsForChapter,
  PRACTICE_CATEGORY_META,
  resolvePracticeCategory,
} from '../../utils/practiceClassification';

export interface ClassificationEditableItem {
  id: string;
  title: string;
  itemTypeLabel: string;
  practiceCategory?: PracticeCategory;
  subjectId?: string;
  gradeLevel?: string;
  curriculumChapterId?: string;
  curriculumLessonId?: string;
  examTemplateType?: string;
  templateType?: string;
  isHomeworkQuiz?: boolean;
}

interface ClassificationEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: ClassificationEditableItem;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  onSave: (
    patch: ClassificationPatch,
    clearedFields: ClassificationClearableField[]
  ) => Promise<void>;
}

export const ClassificationEditorModal: React.FC<ClassificationEditorModalProps> = ({
  isOpen,
  onClose,
  item,
  subjects,
  topics,
  skills,
  onSave,
}) => {
  const [practiceCategory, setPracticeCategory] = useState<PracticeCategory>(
    resolvePracticeCategory(item)
  );
  const [subjectId, setSubjectId] = useState<string>(
    item.subjectId || subjects[0]?.id || ''
  );
  const [gradeLevel, setGradeLevel] = useState<string>(item.gradeLevel || '');
  const [curriculumChapterId, setCurriculumChapterId] = useState<string>(
    item.curriculumChapterId || ''
  );
  const [curriculumLessonId, setCurriculumLessonId] = useState<string>(
    item.curriculumLessonId || ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const subjectChapters = useMemo(
    () => getChaptersForSubject(topics, subjectId),
    [topics, subjectId]
  );

  const chapterLessons = useMemo(
    () => getLessonsForChapter(skills, subjectId, curriculumChapterId),
    [skills, subjectId, curriculumChapterId]
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const built = buildClassificationPatch({
      practiceCategory,
      subjectId,
      gradeLevel,
      curriculumChapterId,
      curriculumLessonId,
      subjects,
      topics,
      skills,
    });

    if (!built.valid || !built.patch) {
      setErrorMsg(built.error || 'Thông tin phân loại chưa hợp lệ.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(built.patch, built.clearedFields);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể lưu phân loại. Vui lòng thử lại.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center shrink-0">
              <Tag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm truncate">Chỉnh sửa Phân loại &amp; Chương học</h3>
              <p className="text-[11px] text-slate-300 truncate">
                {item.itemTypeLabel}: {item.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* Safety assurance banner */}
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Thao tác này chỉ cập nhật <strong>thông tin phân loại</strong> (hình thức luyện tập, môn học, khối, chương/bài). Toàn bộ câu hỏi, đáp án, tệp đính kèm, hạn nộp, điểm số và lịch sử làm bài của học sinh được giữ nguyên.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Practice Category */}
          <div>
            <label className="block font-bold text-slate-800 mb-1.5">
              Hình thức luyện tập <span className="text-rose-500">*</span>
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
                      setErrorMsg(null);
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
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      {cat === 'classroom_topic' ? (
                        <BookOpen className="w-3.5 h-3.5 text-teal-600" />
                      ) : (
                        <Layers className="w-3.5 h-3.5 text-purple-600" />
                      )}
                      <span>{meta.label}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 leading-snug">
                      {meta.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subject & Grade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Môn học <span className="text-rose-500">*</span>
              </label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setCurriculumChapterId('');
                  setCurriculumLessonId('');
                  setErrorMsg(null);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Chọn môn học --</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Khối lớp (tùy chọn)
              </label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Không giới hạn khối --</option>
                <option value="Khối 10">Khối 10</option>
                <option value="Khối 11">Khối 11</option>
                <option value="Khối 12">Khối 12</option>
              </select>
            </div>
          </div>

          {/* Chapter & Optional Lesson for Classroom Topic Practice */}
          {practiceCategory === 'classroom_topic' ? (
            <div className="p-3.5 rounded-xl bg-teal-50/50 border border-teal-200/80 space-y-3">
              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Chương học (từ Quản lý Môn học &amp; Chương trình){' '}
                  {subjectChapters.length > 0 && <span className="text-rose-500">*</span>}
                </label>
                <select
                  value={curriculumChapterId}
                  onChange={(e) => {
                    setCurriculumChapterId(e.target.value);
                    setCurriculumLessonId('');
                    setErrorMsg(null);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">
                    {subjectChapters.length > 0
                      ? '-- Chọn chương học --'
                      : '-- Môn học này chưa có chương nào --'}
                  </option>
                  {subjectChapters.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.name}
                    </option>
                  ))}
                </select>
                {subjectChapters.length === 0 && (
                  <p className="text-[11px] text-amber-800 mt-1">
                    Chưa có chương nào được tạo cho môn học này trong Quản lý Môn học &amp; Chương trình.
                  </p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bài học / Kỹ năng chi tiết (tùy chọn)
                </label>
                <select
                  value={curriculumLessonId}
                  onChange={(e) => {
                    setCurriculumLessonId(e.target.value);
                    setErrorMsg(null);
                  }}
                  disabled={!curriculumChapterId || chapterLessons.length === 0}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:ring-2 focus:ring-teal-500 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {!curriculumChapterId
                      ? '-- Chọn chương trước --'
                      : chapterLessons.length > 0
                      ? '-- Toàn bộ chương (không gắn bài cụ thể) --'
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
          ) : (
            <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 text-[11px]">
              Đề thuộc mục <strong>Luyện đề THPTQG</strong> là đề tổng hợp nên không yêu cầu gắn chương học. Mọi liên kết chương/bài cũ (nếu có) sẽ được gỡ bỏ sạch sẽ khi lưu.
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Tag className="w-3.5 h-3.5" />
                  <span>Lưu phân loại</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
