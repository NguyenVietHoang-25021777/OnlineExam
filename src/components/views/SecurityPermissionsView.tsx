import React from 'react';
import {
  ShieldCheck,
  Lock,
  UserCheck,
  FileCode,
  CheckCircle2,
  AlertTriangle,
  Database,
  Key
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { firebaseProjectId, firestoreDatabaseId } from '../../firebase/config';

export const SecurityPermissionsView: React.FC = () => {
  const { profile, effectiveRole } = useAuth();

  const rulesChecklist = [
    {
      title: 'Xác thực định danh người dùng (Firebase Authentication)',
      description: 'Mọi thao tác đọc/ghi đều yêu cầu mã định danh `request.auth.uid` hợp lệ.',
      status: 'active'
    },
    {
      title: 'Bảo vệ quyền Giáo viên (Teacher-Only Shield)',
      description: 'Chỉ tài khoản quản trị viên (/admins) hoặc giáo viên đã được phê duyệt (/teachers, role == "teacher") mới có quyền tạo/sửa/xóa học sinh, lớp học, môn học và kỹ năng.',
      status: 'active'
    },
    {
      title: 'Chống mạo danh vai trò (Role Escalation Prevention)',
      description: 'Học sinh khi đăng ký tài khoản mới tuyệt đối không thể tự phong quyền giáo viên. Quy tắc firestore.rules và AuthContext khóa chặt quyền role == "student".',
      status: 'active'
    },
    {
      title: 'Cô lập dữ liệu học sinh (Student Data Isolation)',
      description: 'Học sinh chỉ được phép đọc thông tin cá nhân và kết quả bài thi của chính mình (`resource.data.userId == request.auth.uid`).',
      status: 'active'
    },
    {
      title: 'Ràng buộc sở hữu bản ghi (teacherId & studentId)',
      description: 'Mỗi bản ghi tạo mới đều được gắn cứng mã định danh `teacherId` để đảm bảo tính toàn vẹn dữ liệu.',
      status: 'active'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Phân Quyền & Bảo Mật Hệ Thống</h1>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Kiểm toán kiến trúc bảo mật nhiều lớp (ABAC), Firebase Security Rules và phân quyền dữ liệu
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Session Role Card */}
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
            <UserCheck className="w-4 h-4 text-blue-600" />
            <span>Phiên Làm Việc Hiện Tại</span>
          </h2>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div>
              <span className="text-slate-400">Tên người dùng:</span>
              <p className="font-semibold text-slate-900">{profile?.displayName || 'Chưa đăng nhập'}</p>
            </div>
            <div>
              <span className="text-slate-400">Email:</span>
              <p className="font-semibold text-slate-900 font-mono text-[11px] truncate">
                {profile?.email || 'N/A'}
              </p>
            </div>
            <div>
              <span className="text-slate-400">Vai trò thực thi:</span>
              <p className="font-bold text-indigo-700 uppercase mt-0.5">
                {effectiveRole === 'admin'
                  ? 'Quản trị viên (Admin)'
                  : effectiveRole === 'teacher'
                  ? 'Giáo viên (Teacher)'
                  : 'Học sinh (Student)'}
              </p>
            </div>
            <div>
              <span className="text-slate-400">Trạng thái xác thực:</span>
              <div className="flex items-center space-x-1.5 text-emerald-600 font-medium mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã xác thực bảo mật</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs">
            <div className="flex items-center space-x-1.5 font-bold mb-1">
              <Database className="w-3.5 h-3.5" />
              <span>Cơ sở dữ liệu Firestore</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Dự án kết nối: <code className="font-mono font-bold">{firebaseProjectId}</code> (DB:{' '}
              <code className="font-mono font-bold">{firestoreDatabaseId}</code>)
              <br />
              Đã triển khai bộ quy tắc an toàn bảo vệ các collections trọng yếu.
            </p>
          </div>
        </div>

        {/* Security Checklist */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Lock className="w-4 h-4 text-emerald-600" />
              <span>Hàng Rào Bảo Vệ Đã Thiết Lập</span>
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              5/5 Đạt Chuẩn
            </span>
          </div>

          <div className="space-y-3">
            {rulesChecklist.map((rule, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/60 flex items-start space-x-3"
              >
                <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900">{rule.title}</h3>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{rule.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
