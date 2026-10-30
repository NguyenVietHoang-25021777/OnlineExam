import React from 'react';
import {
  LayoutDashboard,
  Users,
  School,
  BookOpenCheck,
  FileQuestion,
  ShieldCheck,
  Sparkles,
  BookMarked,
  Award,
  UserCheck,
  UploadCloud,
  Layers,
  FileText,
  Brain,
  Target
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type NavTab =
  | 'dashboard'
  | 'documents'
  | 'extraction_review'
  | 'questions'
  | 'students'
  | 'classes'
  | 'subjects'
  | 'assignments_exams'
  | 'analytics'
  | 'permissions'
  | 'student_dashboard'
  | 'my_classes'
  | 'my_homework'
  | 'my_exams'
  | 'my_practice'
  | 'my_analytics'
  | 'my_profile';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  studentsCount: number;
  classesCount: number;
  subjectsCount: number;
  documentsCount?: number;
  questionsCount?: number;
  onSeedData: () => void;
  isSeeding: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  studentsCount,
  classesCount,
  subjectsCount,
  documentsCount = 0,
  questionsCount = 0,
  onSeedData,
  isSeeding
}) => {
  const { effectiveRole } = useAuth();

  const teacherNavItems = [
    {
      id: 'dashboard' as NavTab,
      label: 'Tổng quan',
      icon: LayoutDashboard,
      badge: null
    },
    {
      id: 'analytics' as NavTab,
      label: 'Phân tích & Lỗ hổng AI',
      icon: Brain,
      badge: 'AI Phase 4'
    },
    {
      id: 'documents' as NavTab,
      label: 'Tài liệu & Document AI',
      icon: UploadCloud,
      badge: documentsCount > 0 ? documentsCount : 'AI'
    },
    {
      id: 'questions' as NavTab,
      label: 'Ngân hàng câu hỏi',
      icon: FileQuestion,
      badge: questionsCount > 0 ? questionsCount : null
    },
    {
      id: 'students' as NavTab,
      label: 'Quản lý học sinh',
      icon: Users,
      badge: studentsCount > 0 ? studentsCount : null
    },
    {
      id: 'classes' as NavTab,
      label: 'Quản lý lớp học',
      icon: School,
      badge: classesCount > 0 ? classesCount : null
    },
    {
      id: 'subjects' as NavTab,
      label: 'Môn học & Kỹ năng',
      icon: BookOpenCheck,
      badge: subjectsCount > 0 ? subjectsCount : null
    },
    {
      id: 'assignments_exams' as NavTab,
      label: 'Bài tập & Kỳ thi',
      icon: Layers,
      badge: null
    },
    {
      id: 'permissions' as NavTab,
      label: 'Phân quyền & Bảo mật',
      icon: ShieldCheck,
      badge: null
    }
  ];

  const studentNavItems = [
    {
      id: 'student_dashboard' as NavTab,
      label: 'Bàn làm việc học tập',
      icon: LayoutDashboard,
      badge: null
    },
    {
      id: 'my_analytics' as NavTab,
      label: 'Năng lực & Lỗ hổng AI',
      icon: Brain,
      badge: 'Phân tích'
    },
    {
      id: 'my_practice' as NavTab,
      label: 'Luyện tập cá nhân hóa',
      icon: Target,
      badge: 'Cá nhân hóa'
    },
    {
      id: 'my_classes' as NavTab,
      label: 'Lớp học của tôi',
      icon: School,
      badge: classesCount > 0 ? `${classesCount} lớp` : null
    },
    {
      id: 'my_homework' as NavTab,
      label: 'Bài tập về nhà',
      icon: FileText,
      badge: null
    },
    {
      id: 'my_exams' as NavTab,
      label: 'Lịch sử bài thi',
      icon: Award,
      badge: null
    },
    {
      id: 'my_profile' as NavTab,
      label: 'Hồ sơ học sinh',
      icon: UserCheck,
      badge: null
    }
  ];


  const items = effectiveRole === 'teacher' ? teacherNavItems : studentNavItems;

  return (
    <aside className="w-full md:w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 min-h-[calc(100vh-4rem)] border-r border-slate-800">
      {/* Role contextual badge */}
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {effectiveRole === 'teacher' ? 'Cổng Giáo Viên' : 'Cổng Học Sinh'}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-slate-800 text-slate-300 border border-slate-700">
            {effectiveRole === 'teacher' ? 'Admin Role' : 'Student Access'}
          </span>
        </div>
      </div>

      {/* Navigation menu items */}
      <nav className="flex-1 p-3 space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== null && (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                    isActive
                      ? 'bg-blue-700 text-blue-100'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quick Setup helper for teacher (1-click seed ~50 students and classes) */}
      {effectiveRole === 'teacher' && (
        <div className="p-3.5 m-3 rounded-xl bg-gradient-to-br from-slate-800 to-slate-850 border border-slate-700 text-xs">
          <div className="flex items-center space-x-2 text-amber-400 font-semibold mb-1">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Dữ liệu mẫu 50 Học sinh</span>
          </div>
          <p className="text-slate-400 text-[11px] leading-relaxed mb-3">
            Khởi tạo nhanh danh sách 50 học sinh, 3 lớp học (10A1, 10A2, 11B1) cùng bộ môn Toán & Tin học.
          </p>
          <button
            onClick={onSeedData}
            disabled={isSeeding}
            className="w-full flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-semibold text-xs transition-colors shadow-xs disabled:opacity-60"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isSeeding ? 'animate-spin' : ''}`} />
            <span>{isSeeding ? 'Đang khởi tạo...' : 'Nạp dữ liệu mẫu'}</span>
          </button>
        </div>
      )}

      {/* Footer system status */}
      <div className="p-4 border-t border-slate-800 text-[11px] text-slate-500">
        <div className="flex items-center justify-between">
          <span>SmartExam Core</span>
          <span className="flex items-center space-x-1 text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Trực tuyến</span>
          </span>
        </div>
        <p className="text-[10px] text-slate-600 mt-1">Firestore Database Connected</p>
      </div>
    </aside>
  );
};
