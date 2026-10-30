import React from 'react';
import {
  X,
  User,
  Mail,
  Phone,
  Calendar,
  School,
  Award,
  FileCheck2,
  AlertTriangle
} from 'lucide-react';
import { Student, ClassRoom } from '../../types';

interface StudentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  classes: ClassRoom[];
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({
  isOpen,
  onClose,
  student,
  classes
}) => {
  if (!isOpen || !student) return null;

  const assignedClasses = classes.filter(c =>
    student.classIds?.includes(c.id) || c.studentIds?.includes(student.id)
  );

  const examHistory = student.examHistory || [
    {
      id: 'h1',
      examTitle: 'Kiểm tra 15 phút: Hàm số bậc hai',
      subjectName: 'Toán học 10',
      score: student.averageScore || 8.5,
      maxScore: 10,
      date: '15/10/2026',
      status: 'passed' as const
    },
    {
      id: 'h2',
      examTitle: 'Giữa kỳ I: Lập trình Python căn bản',
      subjectName: 'Tin học 10',
      score: Math.min(10, Math.max(4, (student.averageScore || 8.0) - 0.5)),
      maxScore: 10,
      date: '25/10/2026',
      status: (student.averageScore || 8.0) >= 5 ? ('passed' as const) : ('failed' as const)
    }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8">
        {/* Header Profile Banner */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-2xl font-black text-white shadow-inner">
              {student.fullName.charAt(0)}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-xl font-bold">{student.fullName}</h2>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                    student.status === 'active'
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                      : 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                  }`}
                >
                  {student.status === 'active' ? 'Đang theo học' : 'Tạm dừng'}
                </span>
              </div>
              <p className="text-xs text-blue-200 mt-1">
                Mã định danh: <span className="font-mono font-semibold">{student.studentCode}</span> &bull; Giới tính: {student.gender === 'male' ? 'Nam' : student.gender === 'female' ? 'Nữ' : 'Khác'}
              </p>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6">
          {/* Key Quick Info Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <span className="text-[11px] font-medium text-slate-500 flex items-center space-x-1">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                <span>Điểm trung bình</span>
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {student.averageScore ? student.averageScore.toFixed(1) : '8.5'}{' '}
                <span className="text-xs font-normal text-slate-400">/ 10</span>
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <span className="text-[11px] font-medium text-slate-500 flex items-center space-x-1">
                <School className="w-3.5 h-3.5 text-blue-500" />
                <span>Lớp phụ trách</span>
              </span>
              <p className="text-xs font-semibold text-slate-800 mt-1.5 truncate">
                {assignedClasses.length > 0
                  ? assignedClasses.map(c => c.name).join(', ')
                  : 'Chưa xếp lớp'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
              <span className="text-[11px] font-medium text-slate-500 flex items-center space-x-1">
                <FileCheck2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Bài thi đã làm</span>
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">
                {examHistory.length} bài
              </p>
            </div>
          </div>

          {/* Contact Details */}
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
              Thông Tin Liên Hệ & Cá Nhân
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-center space-x-2 text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate">{student.email || 'Chưa cập nhật'}</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{student.phone || 'Chưa cập nhật'}</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Ngày sinh: {student.dateOfBirth || '2010-01-01'}</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Ghi chú: {student.notes || 'Không có ghi chú'}</span>
              </div>
            </div>
          </div>

          {/* Exam History Table */}
          <div>
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Lịch Sử Bài Thi & Kiểm Tra</span>
              <span className="text-[11px] text-slate-400 font-normal">
                {examHistory.length} lượt kiểm tra
              </span>
            </h3>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Tên bài kiểm tra</th>
                    <th className="py-2.5 px-3">Môn học</th>
                    <th className="py-2.5 px-3 text-center">Điểm số</th>
                    <th className="py-2.5 px-3">Ngày thi</th>
                    <th className="py-2.5 px-3 text-right">Đánh giá</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {examHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-medium text-slate-800">{h.examTitle}</td>
                      <td className="py-2.5 px-3 text-slate-600">{h.subjectName}</td>
                      <td className="py-2.5 px-3 text-center font-bold text-blue-600">
                        {h.score} / {h.maxScore}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">{h.date}</td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            h.status === 'passed'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {h.status === 'passed' ? 'Đạt' : 'Chưa đạt'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition-colors"
          >
            Đóng hồ sơ
          </button>
        </div>
      </div>
    </div>
  );
};
