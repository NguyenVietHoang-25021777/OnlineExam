import React, { useState, useEffect } from 'react';
import { X, School, AlertCircle, Check, GraduationCap, MapPin } from 'lucide-react';
import { ClassRoom, Subject, UserProfile } from '../../types';
import {
  resolveClassTeacherDisplayName,
  sanitizeTeacherDisplayName
} from '../../utils/teacherResolver';

interface ClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (classData: any) => Promise<void>;
  classRoom?: ClassRoom | null;
  subjects: Subject[];
  creatorTeacherName?: string | null;
  teacherProfiles?: Record<string, UserProfile>;
}

export const ClassModal: React.FC<ClassModalProps> = ({
  isOpen,
  onClose,
  onSave,
  classRoom,
  subjects,
  creatorTeacherName,
  teacherProfiles
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [grade, setGrade] = useState('Lớp 10');
  const [academicYear, setAcademicYear] = useState('2025 - 2026');
  const [homeroomTeacher, setHomeroomTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (classRoom) {
      setName(classRoom.name);
      setCode(classRoom.code);
      setGrade(classRoom.grade || 'Lớp 10');
      setAcademicYear(classRoom.academicYear || '2025 - 2026');
      const existingResolved = resolveClassTeacherDisplayName(classRoom, teacherProfiles);
      const cleanExisting = sanitizeTeacherDisplayName(existingResolved);
      setHomeroomTeacher(
        sanitizeTeacherDisplayName(classRoom.homeroomTeacher) ||
          sanitizeTeacherDisplayName(classRoom.teacherName) ||
          cleanExisting ||
          ''
      );
      setRoom(classRoom.room || '');
      setSelectedSubjectIds(classRoom.subjectIds || []);
      setStatus(classRoom.status || 'active');
      setDescription(classRoom.description || '');
    } else {
      setName('');
      setCode(`CLS-${Math.floor(10 + Math.random() * 89)}A1`);
      setGrade('Lớp 10');
      setAcademicYear('2025 - 2026');
      setHomeroomTeacher(sanitizeTeacherDisplayName(creatorTeacherName) || '');
      setRoom('');
      setSelectedSubjectIds(subjects.map(s => s.id));
      setStatus('active');
      setDescription('');
    }
    setError('');
  }, [classRoom, isOpen, subjects, creatorTeacherName, teacherProfiles]);

  if (!isOpen) return null;

  const toggleSubject = (subjectId: string) => {
    if (selectedSubjectIds.includes(subjectId)) {
      setSelectedSubjectIds(selectedSubjectIds.filter(id => id !== subjectId));
    } else {
      setSelectedSubjectIds([...selectedSubjectIds, subjectId]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      setError('Tên lớp và Mã lớp không được để trống.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const cleanTeacher = sanitizeTeacherDisplayName(homeroomTeacher);
      const payload: Record<string, any> = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        grade,
        academicYear,
        ...(cleanTeacher ? { homeroomTeacher: cleanTeacher } : {}),
        ...( !classRoom && (cleanTeacher || sanitizeTeacherDisplayName(creatorTeacherName))
          ? { teacherName: cleanTeacher || sanitizeTeacherDisplayName(creatorTeacherName) }
          : {}),
        ...(room.trim() ? { room: room.trim() } : {}),
        subjectIds: selectedSubjectIds,
        studentIds: classRoom?.studentIds || [],
        status,
        description: description.trim()
      };

      await onSave(payload);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Lỗi khi lưu lớp học.');
    } finally {
      setLoading(false);
    }
  };

  const displayedCreatorName = classRoom
    ? resolveClassTeacherDisplayName(classRoom, teacherProfiles, { bilingualFallback: true })
    : sanitizeTeacherDisplayName(creatorTeacherName) || 'Giáo viên đang đăng nhập';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-700 to-blue-800 p-5 text-white flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              {classRoom ? 'Chỉnh Sửa Lớp Học' : 'Thêm Lớp Học Mới'}
            </h2>
            <p className="text-xs text-indigo-100 mt-0.5">
              Cấu hình thông tin lớp, giáo viên phụ trách, khối học và môn học áp dụng
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-indigo-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên lớp học <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <School className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Lớp 10A1"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mã lớp <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CLS-10A1"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Giáo viên tạo lớp / Phụ trách
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={homeroomTeacher}
                  onChange={(e) => setHomeroomTeacher(e.target.value)}
                  placeholder={displayedCreatorName}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Người tạo lớp: <strong className="text-slate-600">{displayedCreatorName}</strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phòng học (Tùy chọn)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Phòng A201"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Khối lớp
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="Lớp 10">Lớp 10</option>
                <option value="Lớp 11">Lớp 11</option>
                <option value="Lớp 12">Lớp 12</option>
                <option value="Khác">Khác</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Niên khóa
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2025 - 2026"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Subject Assignments */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
              <span>Môn học áp dụng</span>
              <span className="text-[11px] text-slate-400 font-normal">
                Đã chọn {selectedSubjectIds.length} môn
              </span>
            </label>
            {subjects.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {subjects.map((sub) => {
                  const isSelected = selectedSubjectIds.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => toggleSubject(sub.id)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{sub.name}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 ml-1" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                Chưa có môn học nào trong hệ thống. Bạn có thể tạo lớp học trước và gán môn học sau trong phần Quản lý Môn học.
              </div>
            )}
          </div>

          {/* Status & Description */}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Trạng thái hoạt động
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="active">Đang giảng dạy (Hoạt động)</option>
                <option value="archived">Lưu trữ (Đã hoàn thành khóa học)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mô tả lớp học
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="VD: Lớp chọn định hướng khối A, học tăng cường Toán & Tin..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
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
              className="py-2 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition-colors disabled:opacity-60"
            >
              {loading ? 'Đang lưu...' : classRoom ? 'Cập nhật' : 'Tạo lớp học'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
