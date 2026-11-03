import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  BookOpen,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AuthModalProps {
  onClose: () => void;
  initialMode?: 'login' | 'register' | 'forgot_password';
}

type AuthMode = 'login' | 'register' | 'forgot_password';

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, initialMode = 'login' }) => {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerUserAccount,
    resetPassword,
    demoLoginAsTeacher,
    demoLoginAsStudent,
    demoLoginAsAdmin
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [registerRole, setRegisterRole] = useState<'student' | 'teacher'>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        if (!email || !password) {
          setErrorMsg('Vui lòng nhập đầy đủ Email và Mật khẩu.');
          setSubmitting(false);
          return;
        }
        await loginWithEmail(email, password);
        onClose();
      } else if (mode === 'register') {
        if (!email || !password || !fullName) {
          setErrorMsg('Vui lòng điền đầy đủ họ tên, email và mật khẩu.');
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setErrorMsg('Mật khẩu phải có ít nhất 6 ký tự.');
          setSubmitting(false);
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg('Mật khẩu xác nhận không khớp.');
          setSubmitting(false);
          return;
        }

        // Register with selected role (Safe default: teacher request requires admin approval)
        await registerUserAccount(email, password, fullName, registerRole);
        if (registerRole === 'teacher') {
          setSuccessMsg('Đăng ký tài khoản Giáo viên thành công! Tài khoản đang chờ Quản trị viên duyệt.');
        } else {
          setSuccessMsg('Đăng ký tài khoản học sinh thành công!');
        }
        setTimeout(() => onClose(), 1500);
      } else if (mode === 'forgot_password') {
        if (!email) {
          setErrorMsg('Vui lòng nhập địa chỉ Email để khôi phục mật khẩu.');
          setSubmitting(false);
          return;
        }
        await resetPassword(email);
        setSuccessMsg('Đã gửi email khôi phục mật khẩu. Vui lòng kiểm tra hộp thư đến!');
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setErrorMsg('Email hoặc mật khẩu không chính xác.');
      } else if (err.code === 'auth/email-already-in-use') {
        setErrorMsg('Email này đã được đăng ký trong hệ thống.');
      } else if (err.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Cửa sổ đăng nhập đã bị đóng.');
      } else {
        setErrorMsg(err.message || 'Có lỗi xảy ra, vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Không thể đăng nhập bằng Google.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-800 p-6 text-white relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-white/10 border border-white/20">
              <ShieldCheck className="w-5 h-5 text-blue-200" />
            </span>
            <h2 className="text-xl font-bold tracking-tight">SmartExam ID</h2>
          </div>
          <p className="text-xs text-blue-100 mt-1.5">
            {mode === 'login' && 'Đăng nhập vào hệ thống kiểm tra và quản lý học tập'}
            {mode === 'register' && 'Đăng ký tài khoản thành viên mới trong hệ thống'}
            {mode === 'forgot_password' && 'Khôi phục mật khẩu tài khoản SmartExam'}
          </p>
        </div>

        {/* Mode switcher tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={() => { setMode('login'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`flex-1 py-3 text-xs font-semibold text-center transition-colors border-b-2 ${
              mode === 'login'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`flex-1 py-3 text-xs font-semibold text-center transition-colors border-b-2 ${
              mode === 'register'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Đăng ký tài khoản
          </button>
          <button
            type="button"
            onClick={() => { setMode('forgot_password'); setErrorMsg(''); setSuccessMsg(''); }}
            className={`flex-1 py-3 text-xs font-semibold text-center transition-colors border-b-2 ${
              mode === 'forgot_password'
                ? 'border-blue-600 text-blue-700 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Quên mật khẩu
          </button>
        </div>

        <div className="p-6">
          {/* Messages */}
          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-start space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Role selector on register */}
          {mode === 'register' && (
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Bạn muốn tham gia với vai trò nào?
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRegisterRole('student')}
                  className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                    registerRole === 'student'
                      ? 'border-blue-600 bg-blue-50/70 text-blue-900 ring-2 ring-blue-500/20'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <GraduationCap className={`w-4 h-4 ${registerRole === 'student' ? 'text-blue-600' : 'text-slate-500'}`} />
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">Mặc định</span>
                  </div>
                  <div className="text-xs font-bold">Học sinh</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Làm bài thi, nộp bài tập, theo dõi điểm</div>
                </button>

                <button
                  type="button"
                  onClick={() => setRegisterRole('teacher')}
                  className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                    registerRole === 'teacher'
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <BookOpen className={`w-4 h-4 ${registerRole === 'teacher' ? 'text-indigo-600' : 'text-slate-500'}`} />
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">Cần duyệt</span>
                  </div>
                  <div className="text-xs font-bold">Giáo viên</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Tạo đề thi AI, quản lý lớp, chấm điểm</div>
                </button>
              </div>

              {registerRole === 'teacher' && (
                <div className="mt-2.5 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-start space-x-2">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-0.5" />
                  <div>
                    <strong>Chính sách bảo mật:</strong> Để đảm bảo an toàn đề thi và quyền riêng tư lớp học, tài khoản Giáo viên mới sẽ ở trạng thái <strong>Chờ phê duyệt</strong> của Quản trị viên trước khi được cấp quyền quản lý đề thi.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quick Demo Logins for fast evaluation */}
          {mode === 'login' && (
            <div className="mb-5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Trải nghiệm nhanh theo vai trò (Demo)</span>
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    demoLoginAsTeacher();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-[11px] transition-colors flex items-center justify-center space-x-1 shadow-xs"
                >
                  <span>Giáo viên</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    demoLoginAsStudent();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[11px] transition-colors flex items-center justify-center space-x-1 shadow-xs"
                >
                  <span>Học sinh</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    demoLoginAsAdmin();
                    onClose();
                  }}
                  className="py-1.5 px-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-medium text-[11px] transition-colors flex items-center justify-center space-x-1 shadow-xs"
                >
                  <span>Quản trị (Admin)</span>
                </button>
              </div>
            </div>
          )}

          {/* Google Sign In */}
          {mode === 'login' && (
            <div className="mb-5">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors flex items-center justify-center space-x-2 shadow-xs disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Đăng nhập với Google</span>
              </button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-[10px] uppercase">
                  <span className="bg-white px-2 text-slate-400">hoặc dùng Email</span>
                </div>
              </div>
            </div>
          )}

          {/* Main Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ và tên đầy đủ
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={registerRole === 'teacher' ? 'Thầy/Cô Nguyễn Văn B' : 'Nguyễn Văn An'}
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Địa chỉ Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>
            </div>

            {mode !== 'forgot_password' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Xác nhận mật khẩu
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center justify-center space-x-1.5 shadow-md shadow-blue-500/20 disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Đang xử lý...'
                  : mode === 'login'
                  ? 'Đăng nhập'
                  : mode === 'register'
                  ? (registerRole === 'teacher' ? 'Đăng ký xét duyệt Giáo viên' : 'Đăng ký tài khoản Học sinh')
                  : 'Gửi liên kết khôi phục'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
