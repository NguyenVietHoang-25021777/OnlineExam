import React, { useState } from 'react';
import {
  GraduationCap,
  User as UserIcon,
  LogOut,
  LogIn,
  Eye,
  ShieldCheck,
  BookOpen,
  Bell,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AuthModal } from '../auth/AuthModal';

interface NavbarProps {
  onRefreshData?: () => void;
  isRefreshing?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ onRefreshData, isRefreshing }) => {
  const { profile, effectiveRole, isSimulatingStudent, setIsSimulatingStudent, logout } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            {/* Logo and Brand */}
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-700 via-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-xl font-bold tracking-tight text-slate-900">SmartExam</span>
                  <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    Phase 1
                  </span>
                </div>
                <p className="text-xs text-slate-500 hidden sm:block">
                  Nền tảng Quản lý & Thi trực tuyến thông minh
                </p>
              </div>
            </div>

            {/* Right Action Bar */}
            <div className="flex items-center space-x-3 sm:space-x-4">
              {onRefreshData && (
                <button
                  onClick={onRefreshData}
                  disabled={isRefreshing}
                  title="Làm mới dữ liệu từ máy chủ"
                  className="p-2 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
                </button>
              )}

              {/* Quick Role Simulation Switcher (Especially helpful for testing both roles) */}
              {profile?.role === 'teacher' && (
                <button
                  onClick={() => setIsSimulatingStudent(!isSimulatingStudent)}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    isSimulatingStudent
                      ? 'bg-amber-50 text-amber-800 border-amber-300 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                  title="Chuyển đổi góc nhìn giữa Giáo viên và Học sinh"
                >
                  <Eye className="w-3.5 h-3.5 text-amber-600" />
                  <span className="hidden md:inline">
                    {isSimulatingStudent ? 'Đang xem: Học sinh' : 'Xem dạng: Học sinh'}
                  </span>
                  <span className="md:hidden">
                    {isSimulatingStudent ? 'Học sinh' : 'Xem HS'}
                  </span>
                </button>
              )}

              {/* Role badge */}
              <div
                className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                  effectiveRole === 'admin'
                    ? 'bg-purple-50 text-purple-700 border border-purple-200'
                    : effectiveRole === 'teacher'
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {effectiveRole === 'admin' ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                    <span>Quản trị viên (Admin)</span>
                  </>
                ) : effectiveRole === 'teacher' ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Giáo viên</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Học sinh</span>
                  </>
                )}
              </div>

              {/* User Menu */}
              {profile ? (
                <div className="relative">
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center space-x-2 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-slate-700 to-slate-900 text-white flex items-center justify-center font-bold text-xs ring-2 ring-white">
                      {profile.displayName?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                    <div className="text-left hidden lg:block">
                      <p className="text-xs font-semibold text-slate-800 leading-none truncate max-w-[140px]">
                        {profile.displayName}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5 truncate max-w-[140px]">
                        {profile.email}
                      </p>
                    </div>
                  </button>

                  {/* Dropdown Menu */}
                  {showUserMenu && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-800">{profile.displayName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{profile.email}</p>
                        <p className="text-[10px] font-medium text-blue-600 mt-1 uppercase tracking-wider">
                          Vai trò: {effectiveRole === 'teacher' ? 'Giáo viên quản lý' : 'Học sinh'}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          setShowAuthModal(true);
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                      >
                        <UserIcon className="w-3.5 h-3.5 text-slate-500" />
                        <span>Chuyển đổi tài khoản</span>
                      </button>
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          logout();
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center space-x-2"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-500" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Đăng nhập</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Auth Modal */}
      {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
    </>
  );
};
