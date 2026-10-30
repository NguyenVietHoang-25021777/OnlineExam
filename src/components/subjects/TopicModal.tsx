import React, { useState, useEffect } from 'react';
import { X, Layers, AlertCircle } from 'lucide-react';
import { Topic, Subject } from '../../types';

interface TopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  subject: Subject;
  topic?: Topic | null;
}

export const TopicModal: React.FC<TopicModalProps> = ({
  isOpen,
  onClose,
  onSave,
  subject,
  topic
}) => {
  const [name, setName] = useState('');
  const [order, setOrder] = useState(1);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (topic) {
      setName(topic.name);
      setOrder(topic.order || 1);
      setDescription(topic.description || '');
    } else {
      setName('');
      setOrder(1);
      setDescription('');
    }
    setError('');
  }, [topic, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tên chủ đề / chương không được để trống.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onSave({
        subjectId: subject.id,
        name: name.trim(),
        order: Number(order) || 1,
        description: description.trim()
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Lỗi khi lưu chủ đề.');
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
              {topic ? 'Chỉnh Sửa Chủ Đề' : 'Thêm Chủ Đề / Chương Mới'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Thuộc môn: <strong className="text-blue-400">{subject.name}</strong>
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
              Tên chủ đề / Chương bài học <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Layers className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Chương 1: Hàm số và Đồ thị bậc hai"
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Thứ tự hiển thị (Chương 1, 2, 3...)
            </label>
            <input
              type="number"
              min={1}
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mục tiêu kiến thức / Mô tả ngắn
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kiến thức trọng tâm về khảo sát sự biến thiên..."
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
              {loading ? 'Đang lưu...' : topic ? 'Cập nhật' : 'Thêm chủ đề'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
