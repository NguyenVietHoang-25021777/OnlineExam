import React from 'react';
import {
  LayoutDashboard,
  School,
  BookOpen,
  ClipboardList,
  BarChart3,
  Settings,
  GraduationCap,
  Award,
  Sparkles,
  Database,
  Brain,
  ShieldAlert,
  Atom,
  PenTool
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export type NavTab =
  | 'dashboard'
  | 'admin_management'
  | 'students'
  | 'classes'
  | 'subjects'
  | 'documents'
  | 'extraction_review'
  | 'questions'
  | 'assignments_exams'
  | 'examinations'
  | 'exam_generator'
  | 'exam_monitoring'
  | 'exam_correction'
  | 'homework'
  | 'results'
  | 'analytics'
  | 'weakness_analysis'
  | 'personalized_practice'
  | 'physics_lab'
  | 'permissions'
  | 'settings'
  | 'student_dashboard'
  | 'my_classes'
  | 'my_exams'
  | 'my_assignments'
  | 'my_homework'
  | 'my_results'
  | 'my_analytics'
  | 'my_learning_progress'
  | 'my_knowledge_map'
  | 'my_practice'
  | 'my_recommended_practice'
  | 'my_practice_history'
  | 'my_profile'
  | 'my_settings';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  studentsCount?: number;
  classesCount?: number;
  subjectsCount?: number;
  documentsCount?: number;
  questionsCount?: number;
  onSeedData?: () => void;
  isSeeding?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  classesCount = 0,
  subjectsCount = 0,
  questionsCount = 0,
  onSeedData,
  isSeeding = false
}) => {
  const { effectiveRole, isAdmin } = useAuth();

  // Teacher Navigation (Consolidated: Student Management inside My Classes; Homework & Examinations merged)
  const teacherMenu: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    ...(isAdmin
      ? [{ id: 'admin_management' as NavTab, label: 'Quản trị Hệ thống', icon: <ShieldAlert className="w-5 h-5 text-purple-600" /> }]
      : []),
    { id: 'dashboard', label: 'Bảng điều khiển', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'classes', label: 'Lớp học của tôi', icon: <School className="w-5 h-5" />, badge: classesCount },
    { id: 'assignments_exams', label: 'Bài tập & Bài thi', icon: <ClipboardList className="w-5 h-5" /> },
    { id: 'exam_correction', label: 'Chữa đề', icon: <PenTool className="w-5 h-5" /> },
    { id: 'questions', label: 'Ngân hàng câu hỏi', icon: <Database className="w-5 h-5" />, badge: questionsCount },
    { id: 'physics_lab', label: 'Phòng thí nghiệm Vật lý', icon: <Atom className="w-5 h-5" /> },
    { id: 'analytics', label: 'Phân tích & Chẩn đoán', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'subjects', label: 'Môn học & Chương trình', icon: <BookOpen className="w-5 h-5" />, badge: subjectsCount },
    { id: 'settings', label: 'Cấu hình & Bảo mật', icon: <Settings className="w-5 h-5" /> }
  ];

  const adminMenu: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'admin_management', label: 'Quản trị Tài khoản & Duyệt GV', icon: <ShieldAlert className="w-5 h-5" /> },
    { id: 'dashboard', label: 'Tổng quan Học thuật', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'classes', label: 'Lớp học & Học sinh', icon: <School className="w-5 h-5" />, badge: classesCount },
    { id: 'assignments_exams', label: 'Bài tập & Bài thi', icon: <ClipboardList className="w-5 h-5" /> },
    { id: 'exam_correction', label: 'Chữa đề', icon: <PenTool className="w-5 h-5" /> },
    { id: 'questions', label: 'Ngân hàng câu hỏi', icon: <Database className="w-5 h-5" />, badge: questionsCount },
    { id: 'physics_lab', label: 'Phòng thí nghiệm Vật lý', icon: <Atom className="w-5 h-5" /> },
    { id: 'subjects', label: 'Môn học & Chương trình', icon: <BookOpen className="w-5 h-5" />, badge: subjectsCount },
    { id: 'settings', label: 'Cấu hình Hệ thống', icon: <Settings className="w-5 h-5" /> }
  ];

  // Student Navigation (Unified My Classes central workspace + unified Assignments & Examinations)
  const studentMenu: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'student_dashboard', label: 'Tổng quan học tập', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'my_classes', label: 'Lớp học của tôi', icon: <School className="w-5 h-5" /> },
    { id: 'my_assignments', label: 'Bài tập & Bài thi', icon: <ClipboardList className="w-5 h-5" /> },
    { id: 'exam_correction', label: 'Xem chữa đề', icon: <PenTool className="w-5 h-5" /> },
    { id: 'physics_lab', label: 'Phòng thí nghiệm Vật lý', icon: <Atom className="w-5 h-5" /> },
    { id: 'my_results', label: 'Kết quả học tập', icon: <Award className="w-5 h-5" /> },
    { id: 'my_learning_progress', label: 'Bản đồ năng lực & AI', icon: <Brain className="w-5 h-5" /> },
    { id: 'my_recommended_practice', label: 'Luyện tập cá nhân hóa', icon: <Sparkles className="w-5 h-5" /> },
    { id: 'my_settings', label: 'Hồ sơ cá nhân', icon: <GraduationCap className="w-5 h-5" /> }
  ];

  const menuItems =
    effectiveRole === 'admin'
      ? adminMenu
      : effectiveRole === 'teacher'
      ? teacherMenu
      : studentMenu;

  return (
    <aside className="w-full md:w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between shrink-0 select-none">
      <div className="p-4">
        <div className="mb-3 px-3 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {effectiveRole === 'admin'
              ? 'Quản trị Hệ thống'
              : effectiveRole === 'teacher'
              ? 'Không gian Giáo viên'
              : 'Cổng Học sinh'}
          </span>
        </div>

        <nav className="space-y-1">
          {menuItems.map(item => {
            const isActive =
              currentTab === item.id ||
              (item.id === 'classes' && currentTab === 'students') ||
              (item.id === 'assignments_exams' &&
                ['examinations', 'homework', 'exam_generator', 'exam_monitoring', 'results', 'documents'].includes(
                  currentTab
                )) ||
              (item.id === 'my_assignments' && currentTab === 'my_homework') ||
              (item.id === 'my_results' && currentTab === 'my_exams');

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <span className={isActive ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                      isActive ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer / Sample Data Helper for Teacher */}
      {effectiveRole === 'teacher' && onSeedData && (
        <div className="p-4 border-t border-slate-100">
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md">
            <div className="flex items-center space-x-2 mb-1.5">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-bold">Khởi tạo dữ liệu mẫu</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed mb-3">
              Tạo nhanh 3 lớp học, 50 học sinh và môn học chuẩn để kiểm thử hệ thống.
            </p>
            <button
              onClick={onSeedData}
              disabled={isSeeding}
              className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white transition cursor-pointer shadow-xs"
            >
              {isSeeding ? 'Đang khởi tạo...' : 'Nạp 50 Học sinh & 3 Lớp'}
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
