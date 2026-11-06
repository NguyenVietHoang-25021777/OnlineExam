import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  Filter,
  UserCheck,
  UserX,
  Edit2,
  Trash2,
  Eye,
  School,
  Sparkles,
  ArrowUpDown
} from 'lucide-react';
import { Student, ClassRoom } from '../../types';
import { StudentModal } from './StudentModal';
import { StudentDetailModal } from './StudentDetailModal';

interface StudentManagementProps {
  students: Student[];
  classes: ClassRoom[];
  onAddStudent: (data: any) => Promise<void>;
  onUpdateStudent: (id: string, data: any) => Promise<void>;
  onDeleteStudent: (id: string) => Promise<void>;
  onToggleStatus: (id: string, currentStatus: 'active' | 'inactive') => Promise<void>;
  onSeedData: () => void;
  isSeeding: boolean;
}

export const StudentManagement: React.FC<StudentManagementProps> = ({
  students,
  classes,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onToggleStatus,
  onSeedData,
  isSeeding
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'code' | 'score'>('name');

  // Modals state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState<Student | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteStudent) return;
    setIsDeleting(true);
    try {
      await onDeleteStudent(confirmDeleteStudent.id);
      setConfirmDeleteStudent(null);
    } catch (_err) {
      // Error toast handled in parent
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter & Search logic
  const filteredStudents = useMemo(() => {
    return students
      .filter((stu) => {
        // Search text (Name, Code, Email)
        const matchSearch =
          stu.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          stu.studentCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
          stu.email.toLowerCase().includes(searchQuery.toLowerCase());

        // Class filter
        const matchClass =
          selectedClassFilter === 'all'
            ? true
            : stu.classIds?.includes(selectedClassFilter) ||
              classes.find(c => c.id === selectedClassFilter)?.studentIds?.includes(stu.id);

        // Status filter
        const matchStatus =
          selectedStatusFilter === 'all'
            ? true
            : stu.status === selectedStatusFilter;

        return matchSearch && matchClass && matchStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.fullName.localeCompare(b.fullName, 'vi');
        if (sortBy === 'code') return a.studentCode.localeCompare(b.studentCode);
        if (sortBy === 'score') return (b.averageScore || 0) - (a.averageScore || 0);
        return 0;
      });
  }, [students, classes, searchQuery, selectedClassFilter, selectedStatusFilter, sortBy]);

  const activeCount = students.filter(s => s.status === 'active').length;
  const inactiveCount = students.filter(s => s.status === 'inactive').length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Quản Lý Học Sinh</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {students.length} học sinh
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Tra cứu, cập nhật thông tin, kích hoạt/tạm dừng và phân lớp cho học sinh
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {students.length === 0 && (
            <button
              onClick={onSeedData}
              disabled={isSeeding}
              className="py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-900 text-xs font-bold shadow-xs transition-colors flex items-center space-x-1.5 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isSeeding ? 'Đang nạp...' : 'Nạp 50 học sinh mẫu'}</span>
            </button>
          )}

          <button
            onClick={() => {
              setEditingStudent(null);
              setIsEditModalOpen(true);
            }}
            className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition-colors flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm học sinh mới</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên, mã HS, email..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-slate-50 focus:bg-white transition-colors"
          />
        </div>

        {/* Filter controls */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Class Filter */}
          <div className="flex items-center space-x-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
            <School className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="text-xs bg-transparent border-none text-slate-700 focus:outline-hidden font-medium cursor-pointer"
            >
              <option value="all">Tất cả lớp học ({classes.length})</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center space-x-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="text-xs bg-transparent border-none text-slate-700 focus:outline-hidden font-medium cursor-pointer"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang học ({activeCount})</option>
              <option value="inactive">Tạm dừng ({inactiveCount})</option>
            </select>
          </div>

          {/* Sort By */}
          <div className="flex items-center space-x-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-xs bg-transparent border-none text-slate-700 focus:outline-hidden font-medium cursor-pointer"
            >
              <option value="name">Sắp xếp: Tên A-Z</option>
              <option value="code">Sắp xếp: Mã học sinh</option>
              <option value="score">Sắp xếp: Điểm cao nhất</option>
            </select>
          </div>
        </div>
      </div>

      {/* Students Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Học sinh</th>
                <th className="py-3 px-4">Mã số</th>
                <th className="py-3 px-4">Lớp phụ trách</th>
                <th className="py-3 px-4">Liên hệ</th>
                <th className="py-3 px-4 text-center">Điểm TB</th>
                <th className="py-3 px-4 text-center">Trạng thái</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length > 0 ? (
                filteredStudents.map((student) => {
                  const studentClasses = classes.filter(c =>
                    student.classIds?.includes(c.id) || c.studentIds?.includes(student.id)
                  );

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-blue-50/40 transition-colors group"
                    >
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold flex items-center justify-center shrink-0 shadow-xs">
                            {student.fullName.charAt(0)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                              {student.fullName}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {student.gender === 'male' ? 'Nam' : student.gender === 'female' ? 'Nữ' : 'Khác'} &bull; Sinh năm {student.dateOfBirth?.substring(0, 4) || '2010'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Code */}
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                          {student.studentCode}
                        </span>
                      </td>

                      {/* Classes */}
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {studentClasses.length > 0 ? (
                            studentClasses.map(cls => (
                              <span
                                key={cls.id}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200"
                              >
                                {cls.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Chưa xếp lớp</span>
                          )}
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-4 text-slate-600">
                        <p className="truncate max-w-[160px]">{student.email}</p>
                        <p className="text-[11px] text-slate-400">{student.phone || 'Chưa có SĐT'}</p>
                      </td>

                      {/* Average Score */}
                      <td className="py-3 px-4 text-center">
                        <span className="font-bold text-slate-800 bg-amber-50 text-amber-700 px-2.5 py-1 rounded-lg border border-amber-200">
                          {student.averageScore ? student.averageScore.toFixed(1) : '7.5'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => onToggleStatus(student.id, student.status)}
                          title="Nhấn để đổi trạng thái học tập"
                          className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                            student.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200 border border-slate-200'
                          }`}
                        >
                          {student.status === 'active' ? (
                            <>
                              <UserCheck className="w-3 h-3 text-emerald-600" />
                              <span>Đang học</span>
                            </>
                          ) : (
                            <>
                              <UserX className="w-3 h-3 text-slate-400" />
                              <span>Tạm dừng</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Action buttons */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => {
                              setDetailStudent(student);
                              setIsDetailModalOpen(true);
                            }}
                            title="Xem hồ sơ & Lịch sử thi"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingStudent(student);
                              setIsEditModalOpen(true);
                            }}
                            title="Chỉnh sửa thông tin"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStudent(student)}
                            title="Xóa học sinh"
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-medium text-slate-600">Không tìm thấy học sinh nào</p>
                    <p className="text-xs mt-1">
                      {searchQuery
                        ? 'Thử thay đổi từ khóa tìm kiếm hoặc bỏ chọn bộ lọc'
                        : 'Hãy thêm học sinh đầu tiên hoặc nạp 50 học sinh mẫu'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table footer with counts */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <span>
            Hiển thị <strong>{filteredStudents.length}</strong> / <strong>{students.length}</strong> học sinh
          </span>
          <div className="flex items-center space-x-4">
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Đang học: {activeCount}</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span>Tạm dừng: {inactiveCount}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center space-x-3 text-rose-600 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Xác nhận xóa học sinh</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed mb-5">
              Bạn có chắc chắn muốn xóa hồ sơ học sinh <strong>"{confirmDeleteStudent.fullName}"</strong> ({confirmDeleteStudent.studentCode})? Học sinh sẽ được gỡ khỏi tất cả danh sách lớp liên quan.
            </p>
            <div className="flex items-center justify-end space-x-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteStudent(null)}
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
      {isEditModalOpen && (
        <StudentModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingStudent(null);
          }}
          onSave={async (data) => {
            if (editingStudent) {
              await onUpdateStudent(editingStudent.id, data);
            } else {
              await onAddStudent(data);
            }
          }}
          student={editingStudent}
          classes={classes}
        />
      )}

      {isDetailModalOpen && (
        <StudentDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => {
            setIsDetailModalOpen(false);
            setDetailStudent(null);
          }}
          student={detailStudent}
          classes={classes}
        />
      )}
    </div>
  );
};
