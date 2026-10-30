import React, { useState, useEffect } from 'react';
import { X, Target, AlertCircle } from 'lucide-react';
import { Skill, Topic, Subject } from '../../types';

interface SkillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  subject: Subject;
  topics: Topic[];
  skill?: Skill | null;
  defaultTopicId?: string;
}

export const SkillModal: React.FC<SkillModalProps> = ({
  isOpen,
  onClose,
  onSave,
  subject,
  topics,
  skill,
  defaultTopicId
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [topicId, setTopicId] = useState(defaultTopicId || (topics[0]?.id || ''));
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (skill) {
      setName(skill.name);
      setCode(skill.code || '');
      setTopicId(skill.topicId || defaultTopicId || topics[0]?.id || '');
      setDifficulty(skill.difficulty || 'medium');
      setDescription(skill.description || '');
    } else {
      setName('');
      setCode(`KN-${Math.floor(10 + Math.random() * 89)}`);
      setTopicId(defaultTopicId || topics[0]?.id || '');
      setDifficulty('medium');
      setDescription('');
    }
    setError('');
  }, [skill, isOpen, defaultTopicId, topics]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên kỹ năng không được để trống.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onSave({
        subjectId: subject.id,
        topicId: topicId || undefined,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        difficulty,
        description: description.trim()
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Lỗi khi lưu kỹ năng.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              {skill ? 'Chỉnh Sửa Kỹ Năng' : 'Thêm Kỹ Năng Mục Tiêu'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Môn học: <strong className="text-blue-400">{subject.name}</strong>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tên kỹ năng đạt được <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Target className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Xác định tọa độ đỉnh Parabol"
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mã kỹ năng
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: HS-02"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mức độ chuẩn hóa
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden font-medium"
              >
                <option value="easy">Nhận biết (Dễ)</option>
                <option value="medium">Thông hiểu (Vừa)</option>
                <option value="hard">Vận dụng cao (Khó)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Thuộc chủ đề / Chương
            </label>
            <select
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            >
              <option value="">-- Kỹ năng chung của môn học --</option>
              {topics.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Yêu cầu cần đạt
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Học sinh giải quyết được bài toán cực trị..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-4 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="py-2 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md transition-colors disabled:opacity-60"
            >
              {loading ? 'Đang lưu...' : skill ? 'Cập nhật' : 'Thêm kỹ năng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
