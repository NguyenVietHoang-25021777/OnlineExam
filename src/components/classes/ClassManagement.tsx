import React, { useState } from 'react';
import {
  School,
  Plus,
  Users,
  BookOpen,
  Edit2,
  Trash2,
  Archive,
  ArrowRight,
  Eye,
  CheckCircle2,
  Calendar
} from 'lucide-react';
import { ClassRoom, Student, Subject } from '../../types';
import { ClassModal } from './ClassModal';
import { ClassDetailModal } from './ClassDetailModal';

interface ClassManagementProps {
  classes: ClassRoom[];
  students: Student[];
  subjects: Subject[];
  onAddClass: (data: any) => Promise<void>;
  onUpdateClass: (id: string, data: any) => Promise<void>;
  onDeleteClass: (id: string) => Promise<void>;
  onToggleArchive: (id: string, currentStatus: 'active' | 'archived') => Promise<void>;
  onAddStudentToClass: (classId: string, studentId: string) => Promise<void>;
  onRemoveStudentFromClass: (classId: string, studentId: string) => Promise<void>;
}

export const ClassManagement: React.FC<ClassManagementProps> = ({
  classes,
  students,
  subjects,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onToggleArchive,
  onAddStudentToClass,
  onRemoveStudentFromClass
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [detailClass, setDetailClass] = useState<ClassRoom | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all');

  const filteredClasses = classes.filter(c => {
    if (statusFilter === 'all') return true;
    return c.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <School className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Quản Lý Lớp Học</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {classes.length} lớp
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Tổ chức danh sách lớp, gắn môn học giảng dạy và quản lý phân bổ học sinh
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {/* Status filter tabs */}
          <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-medium">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả ({classes.length})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                statusFilter === 'active'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hoạt động ({classes.filter(c => c.status === 'active').length})
            </button>
            <button
              onClick={() => setStatusFilter('archived')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                statusFilter === 'archived'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lưu trữ ({classes.filter(c => c.status === 'archived').length})
            </button>
          </div>

          <button
            onClick={() => {
              setEditingClass(null);
              setIsModalOpen(true);
            }}
            className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition-colors flex items-center space-x-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo lớp học</span>
          </button>
        </div>
      </div>

      {/* Class Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredClasses.length > 0 ? (
          filteredClasses.map((cls) => {
            const classStudents = students.filter(s =>
              cls.studentIds?.includes(s.id) || s.classIds?.includes(cls.id)
            );
            const classSubjects = subjects.filter(sub => cls.subjectIds?.includes(sub.id));

            return (
              <div
                key={cls.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all flex flex-col justify-between overflow-hidden group"
              >
                {/* Top card accent */}
                <div className="p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                          {cls.name}
                        </h2>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                          {cls.code}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {cls.grade} &bull; Niên khóa {cls.academicYear}
                        </span>
                      </p>
                    </div>

                    <span
                      className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border ${
                        cls.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {cls.status === 'active' ? 'Đang học' : 'Lưu trữ'}
                    </span>
                  </div>

                  {cls.description && (
                    <p className="text-xs text-slate-600 mt-3 line-clamp-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      {cls.description}
                    </p>
                  )}

                  {/* Student Counter Badge */}
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500 flex items-center space-x-1.5">
                      <Users className="w-4 h-4 text-indigo-600" />
                      <span>Sĩ số học sinh:</span>
                    </span>
                    <span className="text-xs font-bold text-slate-900 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
                      {classStudents.length} học sinh
                    </span>
                  </div>

                  {/* Subject Badges */}
                  <div className="mt-3">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                      Môn học giảng dạy:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {classSubjects.length > 0 ? (
                        classSubjects.map((sub) => (
                          <span
                            key={sub.id}
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-md text-white shadow-2xs"
                            style={{ backgroundColor: sub.color || '#4f46e5' }}
                          >
                            {sub.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400 italic">Chưa gán môn</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Action buttons */}
                <div className="px-6 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => {
                      setDetailClass(cls);
                      setIsDetailOpen(true);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center space-x-1"
                  >
                    <span>Xem danh sách lớp</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => onToggleArchive(cls.id, cls.status)}
                      title={cls.status === 'active' ? 'Chuyển sang Lưu trữ' : 'Kích hoạt lại'}
                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-white rounded-lg transition-colors"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingClass(cls);
                        setIsModalOpen(true);
                      }}
                      title="Chỉnh sửa lớp"
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Bạn có chắc chắn muốn xóa lớp "${cls.name}"?`)) {
                          onDeleteClass(cls.id);
                        }
                      }}
                      title="Xóa lớp"
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
            <School className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="font-semibold text-slate-700">Chưa có lớp học nào</p>
            <p className="text-xs text-slate-400 mt-1">
              Hãy tạo lớp học mới để bắt đầu sắp xếp học sinh và phân bổ môn học
            </p>
          </div>
        )}
      </div>

      {/* Modals */}
      {isModalOpen && (
        <ClassModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingClass(null);
          }}
          onSave={async (data) => {
            if (editingClass) {
              await onUpdateClass(editingClass.id, data);
            } else {
              await onAddClass(data);
            }
          }}
          classRoom={editingClass}
          subjects={subjects}
        />
      )}

      {isDetailOpen && (
        <ClassDetailModal
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false);
            setDetailClass(null);
          }}
          classRoom={detailClass}
          students={students}
          subjects={subjects}
          onAddStudentToClass={onAddStudentToClass}
          onRemoveStudentFromClass={onRemoveStudentFromClass}
        />
      )}
    </div>
  );
};
