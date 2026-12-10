import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  Layers,
  Target,
  Edit2,
  Trash2,
  Atom,
  CheckCircle2
} from 'lucide-react';
import { Subject, Topic, Skill } from '../../types';
import { SubjectModal } from './SubjectModal';
import { TopicModal } from './TopicModal';
import { SkillModal } from './SkillModal';
import { PhysicsCurriculumSyncModal } from './PhysicsCurriculumSyncModal';
import {
  planPhysicsCurriculumSync,
  type PhysicsCurriculumSyncOptions,
  type PhysicsCurriculumSyncResult,
} from '../../utils/physicsCurriculumSync';

interface SubjectManagementProps {
  teacherId: string;
  subjects: Subject[];
  topics: Topic[];
  skills: Skill[];
  onAddSubject: (data: any) => Promise<void>;
  onUpdateSubject: (id: string, data: any) => Promise<void>;
  onDeleteSubject: (id: string) => Promise<void>;
  onAddTopic: (data: any) => Promise<void>;
  onDeleteTopic: (id: string) => Promise<void>;
  onAddSkill: (data: any) => Promise<void>;
  onDeleteSkill: (id: string) => Promise<void>;
  onSyncPhysicsLabCurriculum?: (
    options?: PhysicsCurriculumSyncOptions
  ) => Promise<PhysicsCurriculumSyncResult>;
}

export const SubjectManagement: React.FC<SubjectManagementProps> = ({
  teacherId,
  subjects,
  topics,
  skills,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddTopic,
  onDeleteTopic,
  onAddSkill,
  onDeleteSkill,
  onSyncPhysicsLabCurriculum
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id || ''
  );

  // Modals state
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);

  const [isSkillModalOpen, setIsSkillModalOpen] = useState(false);
  const [targetTopicIdForSkill, setTargetTopicIdForSkill] = useState<string | undefined>(undefined);
  const [isPhysicsSyncModalOpen, setIsPhysicsSyncModalOpen] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    type: 'subject' | 'topic' | 'skill';
    id: string;
    name: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const defaultPhysicsSyncPlan = useMemo(
    () =>
      planPhysicsCurriculumSync({
        teacherId,
        existingSubjects: subjects,
        existingTopics: topics,
        existingSkills: skills,
      }),
    [teacherId, subjects, topics, skills]
  );

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    setIsDeleting(true);
    try {
      if (confirmDeleteTarget.type === 'subject') {
        await onDeleteSubject(confirmDeleteTarget.id);
      } else if (confirmDeleteTarget.type === 'topic') {
        await onDeleteTopic(confirmDeleteTarget.id);
      } else {
        await onDeleteSkill(confirmDeleteTarget.id);
      }
      setConfirmDeleteTarget(null);
    } catch (_err) {
      // Error toast handled in parent
    } finally {
      setIsDeleting(false);
    }
  };

  // Active Subject
  const activeSubject = subjects.find(s => s.id === selectedSubjectId) || subjects[0];

  // Topics and skills for active subject (sorted cleanly by order / lesson code)
  const subjectTopics = useMemo(
    () =>
      topics
        .filter(t => t.subjectId === activeSubject?.id)
        .sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name, 'vi')),
    [topics, activeSubject?.id]
  );
  const subjectSkills = useMemo(
    () =>
      skills
        .filter(s => s.subjectId === activeSubject?.id)
        .sort(
          (a, b) =>
            (a.code || '').localeCompare(b.code || '', 'vi') || a.name.localeCompare(b.name, 'vi')
        ),
    [skills, activeSubject?.id]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Quản Lý Môn Học & Kỹ Năng</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {subjects.length} bộ môn
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Thiết lập chương trình đào tạo, tổ chức cây chủ đề và đồng bộ trực tiếp với Phòng thí nghiệm Vật lý
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSyncPhysicsLabCurriculum && (
            <button
              type="button"
              onClick={() => setIsPhysicsSyncModalOpen(true)}
              className={`py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer border ${
                defaultPhysicsSyncPlan.totalWrites === 0
                  ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                  : 'bg-sky-600 hover:bg-sky-700 text-white border-sky-600 shadow-md shadow-sky-500/20'
              }`}
            >
              {defaultPhysicsSyncPlan.totalWrites === 0 ? (
                <CheckCircle2 className="w-4 h-4 text-sky-600" />
              ) : (
                <Atom className="w-4 h-4" />
              )}
              <span>
                {defaultPhysicsSyncPlan.totalWrites === 0
                  ? 'Đã đồng bộ Phòng TN Vật lý'
                  : 'Đồng bộ Phòng TN Vật lý'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingSubject(null);
              setIsSubjectModalOpen(true);
            }}
            className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md shadow-emerald-500/20 transition-colors flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo môn học mới</span>
          </button>
        </div>
      </div>

      {/* Subjects Switcher Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {subjects.map((sub) => {
          const isSelected = sub.id === activeSubject?.id;
          const subTopicsCount = topics.filter(t => t.subjectId === sub.id).length;
          const subSkillsCount = skills.filter(s => s.subjectId === sub.id).length;

          return (
            <div
              key={sub.id}
              onClick={() => setSelectedSubjectId(sub.id)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-white border-2 shadow-md'
                  : 'bg-white/70 border-slate-200 hover:border-slate-300'
              }`}
              style={{ borderColor: isSelected ? sub.color || '#10b981' : undefined }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md text-white font-mono"
                    style={{ backgroundColor: sub.color || '#10b981' }}
                  >
                    {sub.code}
                  </span>
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingSubject(sub);
                        setIsSubjectModalOpen(true);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteTarget({
                          type: 'subject',
                          id: sub.id,
                          name: sub.name
                        });
                      }}
                      title="Xóa môn học"
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="text-sm font-bold text-slate-900 mt-2">{sub.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-1">{sub.description || 'Chương trình chuẩn'}</p>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span className="flex items-center space-x-1">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span>{subTopicsCount} chủ đề</span>
                </span>
                <span className="flex items-center space-x-1">
                  <Target className="w-3.5 h-3.5 text-slate-400" />
                  <span>{subSkillsCount} kỹ năng</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Subject Detail & Topic/Skill Tree */}
      {activeSubject && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-6">
          {/* Active Subject Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <div className="flex items-center space-x-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: activeSubject.color || '#10b981' }}
                />
                <h2 className="text-lg font-bold text-slate-900">
                  Cấu Trúc Chương Trình: {activeSubject.name}
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeSubject.description || 'Chương trình chuẩn theo khung năng lực'}
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => {
                  setEditingTopic(null);
                  setIsTopicModalOpen(true);
                }}
                className="py-2 px-3.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm chủ đề</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTargetTopicIdForSkill(undefined);
                  setIsSkillModalOpen(true);
                }}
                className="py-2 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm kỹ năng</span>
              </button>
            </div>
          </div>

          {/* Topics and Skills Hierarchy */}
          <div className="space-y-4">
            {subjectTopics.length > 0 ? (
              subjectTopics.map((topic) => {
                const topicSkills = subjectSkills.filter(s => s.topicId === topic.id);

                return (
                  <div
                    key={topic.id}
                    className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/40"
                  >
                    {/* Topic Banner */}
                    <div className="p-4 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <span className="w-6 h-6 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {topic.order}
                        </span>
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">{topic.name}</h4>
                          {topic.description && (
                            <p className="text-[11px] text-slate-500 mt-0.5">{topic.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setTargetTopicIdForSkill(topic.id);
                            setIsSkillModalOpen(true);
                          }}
                          className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs flex items-center space-x-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Gán kỹ năng</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteTarget({
                              type: 'topic',
                              id: topic.id,
                              name: topic.name
                            })
                          }
                          title="Xóa chủ đề"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Topic Skills List */}
                    <div className="p-4">
                      {topicSkills.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {topicSkills.map((skill) => {
                            const diffBadge =
                              skill.difficulty === 'easy'
                                ? { label: 'Nhận biết', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                                : skill.difficulty === 'medium'
                                ? { label: 'Thông hiểu', cls: 'bg-blue-50 text-blue-700 border-blue-200' }
                                : { label: 'Vận dụng', cls: 'bg-amber-50 text-amber-700 border-amber-200' };

                            return (
                              <div
                                key={skill.id}
                                className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-start justify-between group hover:border-blue-300 transition-colors"
                              >
                                <div>
                                  <div className="flex items-center space-x-2">
                                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700">
                                      {skill.code || 'KN'}
                                    </span>
                                    <span
                                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${diffBadge.cls}`}
                                    >
                                      {diffBadge.label}
                                    </span>
                                  </div>
                                  <p className="text-xs font-semibold text-slate-900 mt-1.5">
                                    {skill.name}
                                  </p>
                                  {skill.description && (
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      {skill.description}
                                    </p>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteTarget({
                                      type: 'skill',
                                      id: skill.id,
                                      name: skill.name
                                    })
                                  }
                                  title="Xóa kỹ năng"
                                  className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 italic py-2">
                          Chưa có kỹ năng nào được gán cho chủ đề này. Nhấn "Gán kỹ năng" để thêm mục tiêu năng lực.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <Layers className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-700">Chưa có chủ đề / chương nào</p>
                <p className="text-xs text-slate-400 mt-1">
                  Nhấn "Thêm chủ đề" để bắt đầu xây dựng cây kiến thức cho môn học này
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {confirmDeleteTarget.type === 'subject'
                  ? 'Xác nhận xóa môn học'
                  : confirmDeleteTarget.type === 'topic'
                  ? 'Xác nhận xóa chủ đề'
                  : 'Xác nhận xóa kỹ năng'}
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              {confirmDeleteTarget.type === 'subject'
                ? `Bạn có chắc chắn muốn xóa môn học "${confirmDeleteTarget.name}"? Các chủ đề và kỹ năng thuộc môn học này cũng sẽ bị xóa.`
                : confirmDeleteTarget.type === 'topic'
                ? `Bạn có chắc chắn muốn xóa chủ đề "${confirmDeleteTarget.name}" và các kỹ năng trực thuộc?`
                : `Bạn có chắc chắn muốn xóa kỹ năng "${confirmDeleteTarget.name}"?`}
            </p>
            <div className="flex items-center justify-end space-x-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {isSubjectModalOpen && (
        <SubjectModal
          isOpen={isSubjectModalOpen}
          onClose={() => {
            setIsSubjectModalOpen(false);
            setEditingSubject(null);
          }}
          onSave={async (data) => {
            if (editingSubject) {
              await onUpdateSubject(editingSubject.id, data);
            } else {
              await onAddSubject(data);
            }
          }}
          subject={editingSubject}
        />
      )}

      {isTopicModalOpen && activeSubject && (
        <TopicModal
          isOpen={isTopicModalOpen}
          onClose={() => {
            setIsTopicModalOpen(false);
            setEditingTopic(null);
          }}
          onSave={async (data) => {
            await onAddTopic(data);
          }}
          subject={activeSubject}
          topic={editingTopic}
        />
      )}

      {isSkillModalOpen && activeSubject && (
        <SkillModal
          isOpen={isSkillModalOpen}
          onClose={() => {
            setIsSkillModalOpen(false);
            setTargetTopicIdForSkill(undefined);
          }}
          onSave={async (data) => {
            await onAddSkill(data);
          }}
          subject={activeSubject}
          topics={subjectTopics}
          defaultTopicId={targetTopicIdForSkill}
        />
      )}

      {isPhysicsSyncModalOpen && onSyncPhysicsLabCurriculum && (
        <PhysicsCurriculumSyncModal
          isOpen={isPhysicsSyncModalOpen}
          onClose={() => setIsPhysicsSyncModalOpen(false)}
          teacherId={teacherId}
          subjects={subjects}
          topics={topics}
          skills={skills}
          activeSubject={activeSubject}
          onSync={onSyncPhysicsLabCurriculum}
          onSyncedSelectSubject={(subId) => setSelectedSubjectId(subId)}
        />
      )}
    </div>
  );
};
