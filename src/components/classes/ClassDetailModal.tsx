import React, { useState } from 'react';
import {
  X,
  School,
  Users,
  BookOpen,
  UserPlus,
  Trash2,
  Search,
  CheckCircle2,
  Calendar
} from 'lucide-react';
import { ClassRoom, Student, Subject } from '../../types';

interface ClassDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  classRoom: ClassRoom | null;
  students: Student[];
  subjects: Subject[];
  onAddStudentToClass: (classId: string, studentId: string) => Promise<void>;
  onRemoveStudentFromClass: (classId: string, studentId: string) => Promise<void>;
}

export const ClassDetailModal: React.FC<ClassDetailModalProps> = ({
  isOpen,
  onClose,
  classRoom,
  students,
  subjects,
  onAddStudentToClass,
  onRemoveStudentFromClass
}) => {
  const [searchStudent, setSearchStudent] = useState('');
  const [selectedStudentToAdd, setSelectedStudentToAdd] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [confirmRemoveStudent, setConfirmRemoveStudent] = useState<Student | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  if (!isOpen || !classRoom) return null;

  // Students currently in this class
  const classStudents = students.filter(s =>
    classRoom.studentIds?.includes(s.id) || s.classIds?.includes(classRoom.id)
  );

  // Filtered by search
  const filteredClassStudents = classStudents.filter(s =>
    (s.fullName || '').toLowerCase().includes(searchStudent.toLowerCase()) ||
    (s.studentCode || '').toLowerCase().includes(searchStudent.toLowerCase())
  );

  // Available students not yet in this class
  const availableStudents = students.filter(s =>
    !classRoom.studentIds?.includes(s.id) && !s.classIds?.includes(classRoom.id)
  );

  // Class subjects
  const classSubjects = subjects.filter(sub => classRoom.subjectIds?.includes(sub.id));

  const handleAdd = async () => {
    if (!selectedStudentToAdd) return;
    setIsAdding(true);
    try {
      await onAddStudentToClass(classRoom.id, selectedStudentToAdd);
      setSelectedStudentToAdd('');
    } finally {
      setIsAdding(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemoveStudent) return;
    setIsRemoving(true);
    try {
      await onRemoveStudentFromClass(classRoom.id, confirmRemoveStudent.id);
      setConfirmRemoveStudent(null);
    } catch (_err) {
      // Toast handled in parent
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-indigo-900 p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full text-indigo-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/20">
              <School className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-xl font-bold">{classRoom.name}</h2>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono bg-indigo-500/30 text-indigo-100 border border-indigo-400/30">
                  {classRoom.code}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  {classRoom.status === 'active' ? 'Đang hoạt động' : 'Lưu trữ'}
                </span>
              </div>
              <p className="text-xs text-indigo-100 mt-1">
                {classRoom.grade} &bull; Niên khóa {classRoom.academicYear} &bull; Quy mô:{' '}
                <strong>{classStudents.length} học sinh</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Subjects enrolled */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            <span className="text-xs font-bold text-slate-700 flex items-center space-x-1 mb-2">
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span>Môn học được phân công giảng dạy cho lớp này:</span>
            </span>
            <div className="flex flex-wrap gap-2">
              {classSubjects.length > 0 ? (
                classSubjects.map(sub => (
                  <span
                    key={sub.id}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg text-white shadow-xs"
                    style={{ backgroundColor: sub.color || '#3b82f6' }}
                  >
                    {sub.name} ({sub.code})
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-400 italic">Chưa gán môn học nào</span>
              )}
            </div>
          </div>

          {/* Add Student to Class Bar */}
          <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 flex flex-col sm:flex-row items-center gap-3">
            <div className="flex-1 w-full">
              <label className="block text-xs font-bold text-indigo-950 mb-1">
                Thêm học sinh vào {classRoom.name}:
              </label>
              <select
                value={selectedStudentToAdd}
                onChange={(e) => setSelectedStudentToAdd(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-indigo-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden bg-white text-slate-800"
              >
                <option value="">-- Chọn học sinh từ danh sách ngoài lớp ({availableStudents.length} HS) --</option>
                {availableStudents.map(stu => (
                  <option key={stu.id} value={stu.id}>
                    {stu.fullName} ({stu.studentCode})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleAdd}
              disabled={!selectedStudentToAdd || isAdding}
              className="w-full sm:w-auto mt-auto py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors flex items-center justify-center space-x-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isAdding ? 'Đang thêm...' : 'Thêm vào lớp'}</span>
            </button>
          </div>

          {/* Class Roster Table */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-1.5">
                <Users className="w-4 h-4 text-slate-500" />
                <span>Danh sách học sinh trong lớp ({filteredClassStudents.length})</span>
              </h3>

              <div className="relative w-48 sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                <input
                  type="text"
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  placeholder="Lọc tên trong lớp..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">STT</th>
                    <th className="py-2.5 px-3">Học sinh</th>
                    <th className="py-2.5 px-3">Mã số</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3 text-center">Điểm TB</th>
                    <th className="py-2.5 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClassStudents.length > 0 ? (
                    filteredClassStudents.map((stu, index) => (
                      <tr key={stu.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 text-slate-400 font-mono">{index + 1}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{stu.fullName}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{stu.studentCode}</td>
                        <td className="py-2.5 px-3 text-slate-500 truncate max-w-[150px]">{stu.email}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-amber-600">
                          {typeof stu.averageScore === 'number' && stu.averageScore > 0
                            ? stu.averageScore.toFixed(1)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveStudent(stu)}
                            title="Xóa học sinh khỏi lớp"
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Không có học sinh nào trong lớp này
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Remove Student Confirmation Modal */}
        {confirmRemoveStudent && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center space-x-3 text-rose-600 mb-3">
                <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Xác nhận xóa học sinh khỏi lớp</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mb-5">
                Bạn có chắc chắn muốn xóa học sinh <strong>"{confirmRemoveStudent.fullName}"</strong> khỏi lớp <strong>{classRoom.name}</strong>?
              </p>
              <div className="flex items-center justify-end space-x-2">
                <button
                  type="button"
                  disabled={isRemoving}
                  onClick={() => setConfirmRemoveStudent(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isRemoving}
                  onClick={handleConfirmRemove}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center space-x-1.5 disabled:opacity-60 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isRemoving ? 'Đang xóa...' : 'Xóa khỏi lớp'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
