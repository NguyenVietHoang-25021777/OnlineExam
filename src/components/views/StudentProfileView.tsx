import React, { useState } from 'react';
import {
  UserCheck,
  Mail,
  Phone,
  Calendar,
  Award,
  BookOpen,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
  Send,
  Sparkles
} from 'lucide-react';
import { Student, ClassRoom } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface StudentProfileViewProps {
  students: Student[];
  classes: ClassRoom[];
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({ students, classes }) => {
  const { profile, applyForTeacherRole } = useAuth();
  const currentStudent = students.find(s => s.userId === profile?.uid || (profile?.email && s.email === profile.email)) || null;

  const assignedClasses = classes.filter(c =>
    (currentStudent && currentStudent.classIds?.includes(c.id)) ||
    (currentStudent && c.studentIds?.includes(currentStudent.id)) ||
    (profile?.uid && c.studentIds?.includes(profile.uid))
  );

  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [subjectSpecialty, setSubjectSpecialty] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);
  const [applyError, setApplyError] = useState('');

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyError('');
    setIsSubmitting(true);
    try {
      await applyForTeacherRole({
        schoolName,
        subjectSpecialty,
        phone,
        bio
      });
      setApplySuccess(true);
      setTimeout(() => {
        setIsApplyModalOpen(false);
        setApplySuccess(false);
      }, 2000);
    } catch (err: any) {
      setApplyError(err.message || 'Lỗi khi gửi yêu cầu.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isTeacherPending = profile?.teacherApprovalStatus === 'pending';

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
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

        {profile?.role === 'student' && (
          <div>
            {isTeacherPending ? (
              <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center space-x-1.5">
                <Clock className="w-4 h-4 text-amber-600 animate-spin" />
                <span>Yêu cầu Giáo viên đang chờ Quản trị viên duyệt</span>
              </div>
            ) : (
              <button
                onClick={() => setIsApplyModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-semibold text-xs shadow-md shadow-indigo-500/20 transition-all flex items-center space-x-1.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Đăng ký làm Giáo viên</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Banner */}
        <div className="bg-gradient-to-r from-teal-600 to-blue-700 p-8 text-white flex items-center space-x-4">
          <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl font-black border border-white/20">
            {profile?.displayName?.charAt(0) || currentStudent?.fullName?.charAt(0) || 'H'}
          </div>
          <div>
            <h2 className="text-2xl font-extrabold">
              {profile?.displayName || currentStudent?.fullName || (profile?.email ? profile.email.split('@')[0] : 'Học sinh')}
            </h2>
            <p className="text-sm text-teal-100 mt-1 font-mono">
              Email: {profile?.email || currentStudent?.email}
            </p>
            <div className="mt-2 flex items-center space-x-2">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs font-semibold">
                Lớp: {assignedClasses.map(c => c.name).join(', ') || 'Chưa phân lớp'}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/30 text-emerald-100 font-semibold">
                Đang hoạt động
              </span>
              {isTeacherPending && (
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-400/30 text-amber-100 font-semibold">
                  Chờ duyệt Giáo viên
                </span>
              )}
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
                <p className="font-semibold text-slate-800">{profile?.email || currentStudent?.email}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center space-x-3">
              <Phone className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-slate-400 text-[11px]">Số điện thoại</p>
                <p className="font-semibold text-slate-800">{currentStudent?.phone || 'Chưa cập nhật'}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center space-x-3">
              <Calendar className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-slate-400 text-[11px]">Ngày sinh</p>
                <p className="font-semibold text-slate-800">{currentStudent?.dateOfBirth || 'Chưa cập nhật'}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center space-x-3">
              <Award className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-slate-400 text-[11px]">Điểm trung bình toàn khóa</p>
                <p className="font-bold text-blue-600 text-sm">
                  {typeof currentStudent?.averageScore === 'number' && currentStudent.averageScore > 0
                    ? `${currentStudent.averageScore.toFixed(1)}/10`
                    : 'Chưa có điểm'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Teacher Application Modal */}
      {isApplyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Đăng ký Cấp Quyền Giáo Viên</h3>
              </div>
              <button
                onClick={() => setIsApplyModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {applySuccess ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                <h4 className="font-bold text-slate-900 text-base">Đã gửi đơn xét duyệt thành công!</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Quản trị viên hệ thống sẽ xem xét hồ sơ và phê duyệt tài khoản giáo viên của bạn trong thời gian sớm nhất.
                </p>
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-4 pt-4 text-xs">
                {applyError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{applyError}</span>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Trường học / Cơ sở đào tạo</label>
                  <input
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="VD: THPT Chuyên Hà Nội - Amsterdam"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Bộ môn giảng dạy</label>
                    <input
                      type="text"
                      required
                      value={subjectSpecialty}
                      onChange={(e) => setSubjectSpecialty(e.target.value)}
                      placeholder="VD: Vật Lý, Toán Học..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Số điện thoại liên hệ</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0912 345 678"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Giới thiệu ngắn gọn / Kinh nghiệm</label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Mô tả kinh nghiệm sư phạm hoặc thông tin xác minh giáo viên..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-hidden resize-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsApplyModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center space-x-1.5 shadow-md shadow-indigo-500/20 disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmitting ? 'Đang gửi...' : 'Gửi yêu cầu'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
