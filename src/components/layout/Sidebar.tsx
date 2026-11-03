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
  Target,
  AlertTriangle,
  TrendingUp,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type NavTab =
  | 'dashboard'
  | 'students'
  | 'classes'
  | 'subjects'
  | 'homework'
  | 'examinations'
  | 'assignments_exams'
  | 'questions'
  | 'exam_generator'
  | 'exam_monitoring'
  | 'results'
  | 'analytics'
  | 'weakness_analysis'
  | 'personalized_practice'
  | 'documents'
  | 'extraction_review'
  | 'settings'
  | 'student_dashboard'
  | 'my_assignments'
  | 'my_exams'
  | 'my_results'
  | 'my_learning_progress'
  | 'my_knowledge_map'
  | 'my_recommended_practice'
  | 'my_practice_history'
  | 'my_settings'
  | 'my_classes'
  | 'my_homework'
  | 'my_practice'
  | 'my_analytics'
  | 'my_profile'
  | 'permissions'
  | 'admin_management';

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
  const { effectiveRole, isAdmin } = useAuth();

  const teacherNavItems = [
    {
      id: 'dashboard' as NavTab,
      label: 'Dashboard (Tổng quan)',
      icon: LayoutDashboard,
      badge: null
    },
    {
      id: 'students' as NavTab,
      label: 'Students (Học sinh)',
      icon: Users,
      badge: studentsCount > 0 ? studentsCount : null
    },
    {
      id: 'classes' as NavTab,
      label: 'Classes (Lớp học)',
      icon: School,
      badge: classesCount > 0 ? classesCount : null
    },
    {
      id: 'subjects' as NavTab,
      label: 'Subjects (Môn & Kỹ năng)',
      icon: BookOpenCheck,
      badge: subjectsCount > 0 ? subjectsCount : null
    },
    {
      id: 'homework' as NavTab,
      label: 'Homework (Bài tập)',
      icon: FileText,
      badge: null
    },
    {
      id: 'examinations' as NavTab,
      label: 'Examinations (Kỳ thi)',
      icon: Layers,
      badge: null
    },
    {
      id: 'questions' as NavTab,
      label: 'Question Bank (Ngân hàng câu hỏi)',
      icon: FileQuestion,
      badge: questionsCount > 0 ? questionsCount : null
    },
    {
      id: 'exam_generator' as NavTab,
      label: 'Exam Generator (Tạo đề ma trận)',
      icon: Sparkles,
      badge: 'Auto'
    },
    {
      id: 'exam_monitoring' as NavTab,
      label: 'Exam Monitoring (Giám sát thi)',
      icon: ShieldCheck,
      badge: 'Live'
    },
    {
      id: 'results' as NavTab,
      label: 'Results (Kết quả & Chấm thi)',
      icon: Award,
      badge: null
    },
    {
      id: 'analytics' as NavTab,
      label: 'Learning Analytics (Phân tích lớp)',
      icon: Brain,
      badge: 'Báo cáo'
    },
    {
      id: 'weakness_analysis' as NavTab,
      label: 'Weakness Analysis (Phân tích lỗi sai)',
      icon: AlertTriangle,
      badge: 'AI'
    },
    {
      id: 'personalized_practice' as NavTab,
      label: 'Personalized Practice (Luyện tập)',
      icon: Target,
      badge: null
    },
    {
      id: 'documents' as NavTab,
      label: 'Documents (Document AI)',
      icon: UploadCloud,
      badge: documentsCount > 0 ? documentsCount : 'AI'
    },
    {
      id: 'settings' as NavTab,
      label: 'Settings (Cài đặt & Bảo mật)',
      icon: ShieldCheck,
      badge: null
    }
  ];

  const studentNavItems = [
    {
      id: 'student_dashboard' as NavTab,
      label: 'Dashboard (Bàn làm việc)',
      icon: LayoutDashboard,
      badge: null
    },
    {
      id: 'my_assignments' as NavTab,
      label: 'Assignments (Bài tập về nhà)',
      icon: FileText,
      badge: null
    },
    {
      id: 'my_exams' as NavTab,
      label: 'Examinations (Kỳ thi trực tuyến)',
      icon: Layers,
      badge: null
    },
    {
      id: 'my_results' as NavTab,
      label: 'Results (Kết quả bài nộp)',
      icon: Award,
      badge: null
    },
    {
      id: 'my_learning_progress' as NavTab,
      label: 'Learning Progress (Tiến độ học)',
      icon: TrendingUp,
      badge: 'Biểu đồ'
    },
    {
      id: 'my_knowledge_map' as NavTab,
      label: 'Knowledge Map (Bản đồ tri thức)',
      icon: Brain,
      badge: '4 Mức độ'
    },
    {
      id: 'my_recommended_practice' as NavTab,
      label: 'Recommended Practice (Luyện tập đề xuất)',
      icon: Target,
      badge: 'Gợi ý'
    },
    {
      id: 'my_practice_history' as NavTab,
      label: 'Practice History (Lịch sử luyện tập)',
      icon: CheckCircle2,
      badge: null
    },
    {
      id: 'my_settings' as NavTab,
      label: 'Account Settings (Hồ sơ học sinh)',
      icon: UserCheck,
      badge: null
    }
  ];

  const adminNavItems = [
    {
      id: 'admin_management' as NavTab,
      label: 'Admin (BQT & Phê duyệt)',
      icon: ShieldCheck,
      badge: 'Admin'
    },
    ...teacherNavItems
  ];

  const items = effectiveRole === 'admin'
    ? adminNavItems
    : effectiveRole === 'teacher'
    ? (isAdmin ? [{ id: 'admin_management' as NavTab, label: 'Admin (BQT & Phê duyệt)', icon: ShieldCheck, badge: 'BQT' }, ...teacherNavItems] : teacherNavItems)
    : studentNavItems;

  return (
    <aside className="w-full md:w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 min-h-[calc(100vh-4rem)] border-r border-slate-800">
      {/* Role contextual badge */}
      <div className="p-4 border-b border-slate-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {effectiveRole === 'admin' ? 'Cổng Quản Trị BQT' : effectiveRole === 'teacher' ? 'Cổng Giáo Viên' : 'Cổng Học Sinh'}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-slate-800 text-slate-300 border border-slate-700">
            {effectiveRole === 'admin' ? 'Master Admin' : effectiveRole === 'teacher' ? 'Teacher Access' : 'Student Access'}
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
