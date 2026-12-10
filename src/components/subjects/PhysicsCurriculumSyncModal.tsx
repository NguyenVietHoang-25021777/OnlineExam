import React, { useMemo, useState } from 'react';
import {
  Atom,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Target,
  X,
  AlertCircle,
} from 'lucide-react';
import type { PhysicsGrade } from '../physicsLab/physicsCatalog';
import type { Skill, Subject, Topic } from '../../types';
import {
  getPhysicsLabCurriculumBlueprints,
  isGenericPhysicsSubject,
  planPhysicsCurriculumSync,
  type PhysicsCurriculumSyncMode,
  type PhysicsCurriculumSyncOptions,
  type PhysicsCurriculumSyncResult,
} from '../../utils/physicsCurriculumSync';

interface PhysicsCurriculumSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  teacherId: string;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  activeSubject?: Subject | null;
  onSync: (options: PhysicsCurriculumSyncOptions) => Promise<PhysicsCurriculumSyncResult>;
  onSyncedSelectSubject?: (subjectId: string) => void;
}

const ALL_GRADES: readonly PhysicsGrade[] = [10, 11, 12];

export const PhysicsCurriculumSyncModal: React.FC<PhysicsCurriculumSyncModalProps> = ({
  isOpen,
  onClose,
  teacherId,
  subjects,
  topics,
  skills,
  activeSubject,
  onSync,
  onSyncedSelectSubject,
}) => {
  const [selectedGrades, setSelectedGrades] = useState<PhysicsGrade[]>([10, 11, 12]);
  const [includeSpecialized, setIncludeSpecialized] = useState<boolean>(true);
  const [includeLessons, setIncludeLessons] = useState<boolean>(true);
  const [showChapterPreview, setShowChapterPreview] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const genericPhysicsSubjects = useMemo(
    () => subjects.filter((s) => isGenericPhysicsSubject(s)),
    [subjects]
  );

  const defaultGenericTarget = useMemo(() => {
    if (activeSubject && isGenericPhysicsSubject(activeSubject)) return activeSubject;
    return genericPhysicsSubjects[0] || null;
  }, [activeSubject, genericPhysicsSubjects]);

  const [syncMode, setSyncMode] = useState<PhysicsCurriculumSyncMode>('per_grade');
  const [selectedSingleSubjectId, setSelectedSingleSubjectId] = useState<string>(
    defaultGenericTarget?.id || ''
  );

  const effectiveSingleSubjectId =
    selectedSingleSubjectId && genericPhysicsSubjects.some((s) => s.id === selectedSingleSubjectId)
      ? selectedSingleSubjectId
      : defaultGenericTarget?.id || '';

  const effectiveOptions: PhysicsCurriculumSyncOptions = useMemo(
    () => ({
      grades: selectedGrades,
      includeSpecialized,
      includeLessons,
      mode: syncMode === 'single_subject' && effectiveSingleSubjectId ? 'single_subject' : 'per_grade',
      targetSubjectId:
        syncMode === 'single_subject' && effectiveSingleSubjectId
          ? effectiveSingleSubjectId
          : undefined,
    }),
    [selectedGrades, includeSpecialized, includeLessons, syncMode, effectiveSingleSubjectId]
  );

  const plan = useMemo(
    () =>
      planPhysicsCurriculumSync({
        teacherId,
        existingSubjects: subjects,
        existingTopics: topics,
        existingSkills: skills,
        options: effectiveOptions,
      }),
    [teacherId, subjects, topics, skills, effectiveOptions]
  );

  const previewBlueprints = useMemo(
    () =>
      getPhysicsLabCurriculumBlueprints({
        grades: selectedGrades,
        includeSpecialized,
        includeGradePrefixInChapterName: plan.mode === 'single_subject',
      }),
    [selectedGrades, includeSpecialized, plan.mode]
  );

  if (!isOpen) return null;

  const toggleGrade = (grade: PhysicsGrade) => {
    setErrorMsg(null);
    setSelectedGrades((prev) => {
      if (prev.includes(grade)) {
        if (prev.length === 1) return prev; // Keep at least one grade selected
        return prev.filter((g) => g !== grade);
      }
      return [...prev, grade].sort((a, b) => a - b);
    });
  };

  const handleConfirmSync = async () => {
    setErrorMsg(null);
    setIsSyncing(true);
    try {
      const result = await onSync(effectiveOptions);
      if (result.primarySubjectId) {
        onSyncedSelectSubject?.(result.primarySubjectId);
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể đồng bộ chương trình Vật lý. Vui lòng thử lại.');
    } finally {
      setIsSyncing(false);
    }
  };

  const isAlreadySynced = plan.totalWrites === 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
              <Atom className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base truncate">
                Đồng bộ từ Phòng thí nghiệm Vật lý
              </h3>
              <p className="text-[11px] text-slate-300 truncate">
                Chương trình Vật lí 10, 11, 12 (Kết nối tri thức — GDPT 2018)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSyncing}
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs max-h-[78vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Grade selector */}
          <div className="space-y-2">
            <label className="block font-bold text-slate-800">
              1. Chọn khối lớp cần đồng bộ
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {ALL_GRADES.map((grade) => {
                const active = selectedGrades.includes(grade);
                const gradeChapterCount = grade === 10 ? 7 : 4;
                return (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => toggleGrade(grade)}
                    className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-sky-600 bg-sky-50/70 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">Vật lý {grade}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {gradeChapterCount} chương SGK{includeSpecialized ? ' · 3 chuyên đề' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Options */}
          <div className="space-y-2.5">
            <label className="block font-bold text-slate-800">2. Phạm vi dữ liệu đồng bộ</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSpecialized}
                  onChange={(e) => setIncludeSpecialized(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <div>
                  <div className="font-semibold text-slate-800">Bao gồm Chuyên đề học tập</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Thêm 3 chuyên đề/khối lớp theo sách Chuyên đề học tập Vật lí KNTT.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLessons}
                  onChange={(e) => setIncludeLessons(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <div>
                  <div className="font-semibold text-slate-800">Đồng bộ kèm danh sách Bài học</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tự động gắn các bài học (kỹ năng) chi tiết vào từng chương.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Optional target mode if a generic "Vật lý" subject already exists */}
          {genericPhysicsSubjects.length > 0 && (
            <div className="space-y-2">
              <label className="block font-bold text-slate-800">3. Cách tổ chức môn học</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSyncMode('per_grade')}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    syncMode === 'per_grade'
                      ? 'border-sky-600 bg-sky-50/60'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="font-bold text-slate-900">Tách theo khối lớp (Khuyên dùng)</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tạo/cập nhật riêng Vật lý 10, Vật lý 11, Vật lý 12 theo chuẩn SmartExam.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSyncMode('single_subject')}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    syncMode === 'single_subject'
                      ? 'border-sky-600 bg-sky-50/60'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="font-bold text-slate-900">
                    Gộp vào môn "{defaultGenericTarget?.name}"
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Đưa các chương vào 1 môn chung, tự gắn nhãn Lớp 10/11/12 để lọc theo khối.
                  </p>
                </button>
              </div>

              {syncMode === 'single_subject' && genericPhysicsSubjects.length > 1 && (
                <select
                  value={effectiveSingleSubjectId}
                  onChange={(e) => setSelectedSingleSubjectId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium"
                >
                  {genericPhysicsSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.code})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Diff Preview Summary */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800">Xem trước kết quả đồng bộ</span>
              {isAlreadySynced ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Đã khớp hoàn toàn
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full">
                  {plan.totalWrites} mục sẽ được thêm/cập nhật
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                  <span>Môn học</span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-base font-bold text-slate-900">
                    +{plan.subjectsToCreate.length}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    mới ({plan.reusedSubjectIds.length} đã có)
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Chương / Chuyên đề</span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-base font-bold text-slate-900">
                    +{plan.topicsToCreate.length}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    mới
                    {plan.topicsToUpdate.length > 0 ? `, ${plan.topicsToUpdate.length} cập nhật` : ''}
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                  <Target className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Bài học / Kỹ năng</span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-base font-bold text-slate-900">
                    +{plan.skillsToCreate.length}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {includeLessons
                      ? `mới${
                          plan.skillsToUpdate.length > 0
                            ? `, ${plan.skillsToUpdate.length} cập nhật`
                            : ''
                        }`
                      : 'đã tắt'}
                  </span>
                </div>
              </div>
            </div>

            {/* Expandable chapter list preview */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowChapterPreview((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                {showChapterPreview ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
                <span>
                  {showChapterPreview ? 'Ẩn' : 'Xem'} danh sách {previewBlueprints.length} chương từ
                  Phòng thí nghiệm Vật lý
                </span>
              </button>

              {showChapterPreview && (
                <div className="mt-2.5 space-y-2.5 max-h-52 overflow-y-auto pr-1">
                  {selectedGrades.map((grade) => {
                    const gradeChapters = previewBlueprints.filter((bp) => bp.grade === grade);
                    if (gradeChapters.length === 0) return null;
                    return (
                      <div
                        key={grade}
                        className="bg-white rounded-xl border border-slate-200 p-3 space-y-1.5"
                      >
                        <div className="text-[11px] font-bold text-slate-800">
                          Vật lý {grade} ({gradeChapters.length} chương/chuyên đề)
                        </div>
                        <ul className="space-y-1 text-[11px] text-slate-600">
                          {gradeChapters.map((bp) => (
                            <li
                              key={bp.chapterId}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="truncate">• {bp.displayName}</span>
                              {includeLessons && (
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  {bp.lessons.length} bài
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Non-destructive assurance */}
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Đồng bộ an toàn: hệ thống chỉ <strong>thêm mới hoặc bổ sung thông tin còn thiếu</strong>
              . Mọi môn học, chương, bài học, câu hỏi và đề thi bạn đã tạo trước đó đều được giữ
              nguyên.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={isSyncing || isAlreadySynced}
            onClick={handleConfirmSync}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang đồng bộ...</span>
              </>
            ) : isAlreadySynced ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã đồng bộ đầy đủ</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Đồng bộ ngay ({plan.totalWrites} mục)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
