import React from 'react';
import { UserCheck, Mail, Phone, Calendar, School, Award, Shield } from 'lucide-react';
import { Student, ClassRoom } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface StudentProfileViewProps {
  students: Student[];
  classes: ClassRoom[];
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({ students, classes }) => {
  const { profile } = useAuth();
  const currentStudent = students.find(s => s.userId === profile?.uid || s.email === profile?.email)
    || students[0];

  const assignedClasses = classes.filter(c =>
    currentStudent?.classIds?.includes(c.id) || c.studentIds?.includes(currentStudent?.id || '')
  );

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
            <UserCheck className="w-4 h-4" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Hồ Sơ Học Sinh</h1>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Thông tin cá nhân, định danh học sinh và hồ sơ học tập
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Banner */}
        <div className="bg-gradient-to-r from-teal-600 to-blue-700 p-8 text-white flex items-center space-x-4">
          <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl font-black border border-white/20">
            {currentStudent?.fullName?.charAt(0) || 'H'}
          </div>
          <div>
            <h2 className="text-2xl font-extrabold">{currentStudent?.fullName || 'Nguyễn Văn An'}</h2>
            <p className="text-sm text-teal-100 mt-1 font-mono">
              Mã học sinh: {currentStudent?.studentCode || 'HS2025-001'}
            </p>
            <div className="mt-2 flex items-center space-x-2">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs font-semibold">
                Lớp: {assignedClasses.map(c => c.name).join(', ') || 'Lớp 10A1'}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/30 text-emerald-100 font-semibold">
                Đang theo học
              </span>
            </div>
          </div>
        </div>

        {/* Details List */}
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center space-x-3">
              <Mail className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-slate-400 text-[11px]">Email liên hệ</p>
                <p className="font-semibold text-slate-800">{currentStudent?.email || profile?.email}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center space-x-3">
              <Phone className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-slate-400 text-[11px]">Số điện thoại</p>
                <p className="font-semibold text-slate-800">{currentStudent?.phone || '0912 345 678'}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center space-x-3">
              <Calendar className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-slate-400 text-[11px]">Ngày sinh</p>
                <p className="font-semibold text-slate-800">{currentStudent?.dateOfBirth || '2010-01-01'}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center space-x-3">
              <Award className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-slate-400 text-[11px]">Điểm trung bình toàn khóa</p>
                <p className="font-bold text-blue-600 text-sm">
                  {currentStudent?.averageScore ? currentStudent.averageScore.toFixed(1) : '8.8'}/10
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
