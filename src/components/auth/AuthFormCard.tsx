import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X,
  Mail,
  Lock,
  User,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
  BookOpen,
  Eye,
  EyeOff,
  Check,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type AuthMode = 'login' | 'register' | 'forgot_password';
export type RegisterRole = 'student' | 'teacher';

interface AuthFormCardProps {
  initialMode?: AuthMode;
  initialRole?: RegisterRole;
  /** Incrementing key lets parent landing sections switch mode/role & focus smoothly */
  syncKey?: number;
  /** Optional close button (used inside modal presentation) */
  onClose?: () => void;
  /** Callback invoked when authentication succeeds */
  onAuthSuccess?: () => void;
  /** Visual variant: 'embedded' on hero or 'modal' in dialog */
  variant?: 'embedded' | 'modal';
}

export const AuthFormCard: React.FC<AuthFormCardProps> = ({
  initialMode = 'login',
  initialRole = 'student',
  syncKey = 0,
  onClose,
  onAuthSuccess,
  variant = 'embedded',
}) => {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerUserAccount,
    resetPassword,
  } = useAuth();

  const tabGroupId = useId();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [registerRole, setRegisterRole] = useState<RegisterRole>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setRegisterRole(initialRole);
    setErrorMsg('');
    setSuccessMsg('');
  }, [initialMode, initialRole, syncKey]);

  const handleModeChange = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleComplete = () => {
    if (onAuthSuccess) onAuthSuccess();
    else if (onClose) onClose();
  };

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
        handleComplete();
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

        await registerUserAccount(email, password, fullName, registerRole);
        if (registerRole === 'teacher') {
          setSuccessMsg(
            'Đăng ký tài khoản thành công! Hồ sơ Giáo viên đã được gửi tới Quản trị viên để xét duyệt. Bạn có thể sử dụng các chức năng học tập cơ bản trong thời gian chờ duyệt.'
          );
        } else {
          setSuccessMsg(
            `Chào mừng ${fullName.trim()}! Đăng ký tài khoản Học sinh thành công.`
          );
        }
        setTimeout(() => handleComplete(), 1800);
      } else if (mode === 'forgot_password') {
        if (!email) {
          setErrorMsg('Vui lòng nhập địa chỉ Email để khôi phục mật khẩu.');
          setSubmitting(false);
          return;
        }
        await resetPassword(email);
        setSuccessMsg(
          'Đã gửi email khôi phục mật khẩu. Vui lòng kiểm tra hộp thư đến!'
        );
      }
    } catch (err: any) {
      console.error(err);
      if (
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/invalid-credential'
      ) {
        setErrorMsg('Email hoặc mật khẩu không chính xác.');
      } else if (err.code === 'auth/email-already-in-use') {
        setErrorMsg('Email này đã được đăng ký trong hệ thống.');
      } else if (err.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Cửa sổ đăng nhập đã bị đóng.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Đăng ký bằng Email & Mật khẩu chưa được bật trong Firebase Console. Vui lòng nhấn nút "Tiếp tục với Google" ngay bên trên.'
        );
      } else {
        setErrorMsg(err.message || 'Có lỗi xảy ra, vui lòng thử lại.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      await loginWithGoogle(mode === 'register' ? registerRole : undefined);
      if (mode === 'register' && registerRole === 'teacher') {
        setSuccessMsg(
          'Đăng ký tài khoản Giáo viên qua Google thành công! Đang chờ Quản trị viên duyệt.'
        );
        setTimeout(() => handleComplete(), 1500);
      } else {
        handleComplete();
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/popup-closed-by-user') {
        setErrorMsg('Cửa sổ đăng nhập Google đã bị đóng.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setErrorMsg('Phương thức đăng nhập này chưa được kích hoạt trong Firebase Console.');
      } else {
        setErrorMsg(err.message || 'Không thể xác thực bằng Google.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: AuthMode; label: string }> = [
    { id: 'login', label: 'Đăng nhập' },
    { id: 'register', label: 'Đăng ký' },
    { id: 'forgot_password', label: 'Khôi phục' },
  ];

  const passwordStrength =
    password.length === 0
      ? 0
      : password.length < 6
      ? 1
      : password.length >= 10 && /[A-Z]/.test(password) && /\d/.test(password)
      ? 3
      : 2;

  return (
    <div
      className={`relative w-full bg-white text-slate-900 rounded-2xl border border-slate-200/90 overflow-hidden ${
        variant === 'embedded'
          ? 'shadow-[0_28px_72px_-16px_rgba(2,6,23,0.65)]'
          : 'shadow-[0_24px_64px_-12px_rgba(2,6,23,0.45)]'
      }`}
    >
      {/* Subtle 3px architectural cobalt top bar */}
      <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-amber-500" />

      {/* Card Header */}
      <div className="px-6 pt-6 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-blue-700 tracking-tight">
              Cổng xác thực SmartExam
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 mt-1">
              {mode === 'login' && 'Chào mừng trở lại'}
              {mode === 'register' && 'Tạo tài khoản mới'}
              {mode === 'forgot_password' && 'Khôi phục mật khẩu'}
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {mode === 'login' &&
                'Truy cập phòng thi trực tuyến, bài tập và bảng phân tích năng lực.'}
              {mode === 'register' &&
                'Chọn vai trò phù hợp để tham gia lớp học hoặc khởi tạo đề thi.'}
              {mode === 'forgot_password' &&
                'Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu an toàn.'}
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đăng nhập"
              className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Segmented Mode Switcher */}
        <div
          role="tablist"
          aria-label="Chế độ xác thực"
          className="mt-5 grid grid-cols-3 p-1 rounded-xl bg-slate-100 border border-slate-200/70"
        >
          {tabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleModeChange(tab.id)}
                className={`relative py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`auth-tab-bg-${tabGroupId}`}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-lg shadow-xs border border-slate-200/80"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form Body */}
      <div className="px-6 pb-6">
        {/* Alert Messages */}
        <AnimatePresence mode="wait">
          {errorMsg && (
            <motion.div
              key="auth-error"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{errorMsg}</span>
            </motion.div>
          )}
          {successMsg && (
            <motion.div
              key="auth-success"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{successMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Role Selector on Register */}
            {mode === 'register' && (
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Vai trò tham gia
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRegisterRole('student')}
                    className={`group relative p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      registerRole === 'student'
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-600/15'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                          registerRole === 'student'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      {registerRole === 'student' && (
                        <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-900">Học sinh</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      Kích hoạt ngay · Làm bài & xem điểm
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegisterRole('teacher')}
                    className={`group relative p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      registerRole === 'teacher'
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-600/15'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                          registerRole === 'teacher'
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <BookOpen className="w-4 h-4" />
                      </div>
                      {registerRole === 'teacher' && (
                        <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-900">Giáo viên</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      Cần duyệt · Tạo đề & quản lý lớp
                    </div>
                  </button>
                </div>

                {registerRole === 'teacher' && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2 leading-relaxed">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-600 mt-0.5" />
                    <div>
                      <strong>Chính sách bảo mật:</strong> Tài khoản Giáo viên mới sẽ ở trạng thái{' '}
                      <strong>Chờ phê duyệt</strong> của Quản trị viên để bảo vệ đề thi và dữ liệu lớp học.
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Google Sign In / Sign Up */}
            {mode !== 'forgot_password' && (
              <div className="mb-4">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={submitting}
                  className="w-full h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 active:scale-[0.99] text-slate-800 font-semibold text-xs transition-all flex items-center justify-center gap-2.5 shadow-2xs disabled:opacity-60 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                  <span className="truncate">
                    {mode === 'login'
                      ? 'Tiếp tục với Google'
                      : `Đăng ký nhanh với Google (${
                          registerRole === 'teacher' ? 'Giáo viên' : 'Học sinh'
                        })`}
                  </span>
                </button>

                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-[11px]">
                    <span className="bg-white px-3 text-slate-400 font-medium">
                      hoặc sử dụng Email & Mật khẩu
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Main Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Họ và tên đầy đủ
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={
                        registerRole === 'teacher'
                          ? 'Thầy/Cô Nguyễn Văn B'
                          : 'Nguyễn Văn An'
                      }
                      className="w-full h-11 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 focus:outline-hidden transition-all"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Địa chỉ Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@school.edu.vn"
                    className="w-full h-11 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 focus:outline-hidden transition-all"
                  />
                </div>
              </div>

              {mode !== 'forgot_password' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Mật khẩu
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => handleModeChange('forgot_password')}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                      >
                        Quên mật khẩu?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={
                        mode === 'login' ? 'current-password' : 'new-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu"
                      className="w-full h-11 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 focus:outline-hidden transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {mode === 'register' && password.length > 0 && (
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 grid grid-cols-3 gap-1">
                        {[1, 2, 3].map((lvl) => (
                          <div
                            key={lvl}
                            className={`h-1 rounded-full transition-colors ${
                              passwordStrength >= lvl
                                ? passwordStrength === 1
                                  ? 'bg-rose-500'
                                  : passwordStrength === 2
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                                : 'bg-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500 shrink-0">
                        {passwordStrength === 1
                          ? 'Tối thiểu 6 ký tự'
                          : passwordStrength === 2
                          ? 'Đạt yêu cầu'
                          : 'Mật khẩu mạnh'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Xác nhận mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu"
                      className="w-full h-11 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 focus:outline-hidden transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? 'Ẩn mật khẩu xác nhận'
                          : 'Hiện mật khẩu xác nhận'
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-4 mt-1 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'login'
                        ? 'Đăng nhập hệ thống'
                        : mode === 'register'
                        ? registerRole === 'teacher'
                          ? 'Gửi đăng ký Giáo viên'
                          : 'Tạo tài khoản Học sinh'
                        : 'Gửi liên kết khôi phục'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer Switch Link */}
            <div className="mt-4 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <>
                  Chưa có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => handleModeChange('register')}
                    className="font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                  >
                    Đăng ký miễn phí
                  </button>
                </>
              ) : (
                <>
                  Đã có tài khoản SmartExam?{' '}
                  <button
                    type="button"
                    onClick={() => handleModeChange('login')}
                    className="font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                  >
                    Quay lại đăng nhập
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
