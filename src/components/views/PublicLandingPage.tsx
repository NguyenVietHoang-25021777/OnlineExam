import React from 'react';
import {
  GraduationCap,
  Sparkles,
  ShieldCheck,
  FileText,
  Users,
  Award,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lock,
  Layers,
  BarChart3
} from 'lucide-react';

interface PublicLandingPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onQuickDemo: (role: 'teacher' | 'student' | 'admin') => void;
}

export const PublicLandingPage: React.FC<PublicLandingPageProps> = ({
  onOpenAuth,
  onQuickDemo
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <span className="text-lg font-bold bg-gradient-to-r from-blue-700 to-indigo-700 bg-clip-text text-transparent">
                SmartExam
              </span>
              <span className="ml-1.5 px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-100 text-blue-700 uppercase tracking-wider">
                Public Multi-User
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-blue-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Đăng nhập
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm shadow-blue-500/20 transition-all flex items-center space-x-1.5"
            >
              <span>Đăng ký ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden pt-12 pb-20 lg:pt-16 lg:pb-24 bg-gradient-to-b from-blue-50/50 via-white to-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="text-center max-w-3xl mx-auto">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-100/80 border border-blue-200 text-blue-800 text-xs font-semibold mb-6">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Nền tảng Khảo thí & Quản lý Giáo dục Trực tuyến</span>
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
                Thi Trực Tuyến & Quản Lý Học Tập <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">Thông Minh</span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed">
                Tích hợp AI trích xuất đề thi từ PDF/Word, ngân hàng câu hỏi công thức toán LaTeX, phòng thi trực tuyến chống gian lận và phân tích năng lực học sinh chuyên sâu.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => onOpenAuth('register')}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center space-x-2"
                >
                  <span>Tạo tài khoản miễn phí</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold text-sm transition-all flex items-center justify-center space-x-2"
                >
                  <Lock className="w-4 h-4 text-slate-500" />
                  <span>Đăng nhập hệ thống</span>
                </button>
              </div>

              {/* Fast interactive demo shortcuts */}
              <div className="mt-8 p-3 rounded-xl bg-white border border-slate-200 shadow-xs inline-flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="text-slate-500 font-medium flex items-center space-x-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Khám phá nhanh:</span>
                </span>
                <button
                  onClick={() => onQuickDemo('teacher')}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold border border-blue-200 transition-colors"
                >
                  Xem vai: Giáo viên
                </button>
                <button
                  onClick={() => onQuickDemo('student')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 transition-colors"
                >
                  Xem vai: Học sinh
                </button>
                <button
                  onClick={() => onQuickDemo('admin')}
                  className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 font-semibold border border-purple-200 transition-colors"
                >
                  Xem vai: Quản trị (Admin)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Core Roles Section */}
        <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Phân Quyền & Vai Trò Rõ Ràng (RBAC)
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Cách ly dữ liệu đa người dùng an toàn tuyệt đối, phân định trách nhiệm chặt chẽ.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Student Role */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-4">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-bold text-slate-900">Học Sinh (Student)</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Đăng ký tức thì
                </span>
              </div>
              <p className="text-xs text-slate-600 mb-4">
                Tham gia lớp học thông qua mã lớp, làm bài thi trực tuyến, nộp bài tập và xem báo cáo năng lực.
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Tham gia lớp học bằng mã mời</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Thi trực tuyến với phòng thi chống gian lận</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Bảo vệ quyền riêng tư: không xem được bài học sinh khác</span>
                </li>
              </ul>
            </div>

            {/* Teacher Role */}
            <div className="bg-white rounded-2xl p-6 border border-blue-200 shadow-xs hover:shadow-md transition-shadow relative">
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center mb-4">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-bold text-slate-900">Giáo Viên (Teacher)</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  Xét duyệt an toàn
                </span>
              </div>
              <p className="text-xs text-slate-600 mb-4">
                Quản lý lớp học độc lập, tạo đề thi từ tài liệu AI, quản lý ngân hàng câu hỏi và chấm bài.
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                  <span>Tự động tách câu hỏi từ PDF/Word bằng AI</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                  <span>Cách ly dữ liệu: Chỉ xem và quản lý lớp của chính mình</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                  <span>Chấm bài tự luận có gợi ý tiêu chí từ AI</span>
                </li>
              </ul>
            </div>

            {/* Admin Role */}
            <div className="bg-white rounded-2xl p-6 border border-purple-200 shadow-xs hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 text-purple-600 flex items-center justify-center mb-4">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-bold text-slate-900">Quản Trị Viên (Admin)</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                  Khởi tạo 1 lần
                </span>
              </div>
              <p className="text-xs text-slate-600 mb-4">
                Quản lý người dùng toàn hệ thống, phê duyệt hồ sơ giáo viên, giám sát hạn mức lưu trữ và AI.
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                  <span>Phê duyệt hoặc thu hồi quyền Giáo viên</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                  <span>Quy trình Bootstrap Admin 1 lần khóa an toàn</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                  <span>Kiểm soát hạn mức gọi AI Gemini & chống lạm dụng</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Feature Highlights Grid */}
        <section className="py-16 bg-white border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Tính Năng Nổi Bật Dành Cho Trường Học
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Được thiết kế toàn diện phục vụ giảng dạy, kiểm tra đánh giá và theo dõi tiến độ học tập.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                <FileText className="w-8 h-8 text-blue-600 mb-3" />
                <h3 className="font-bold text-sm text-slate-900 mb-1.5">AI OCR & Trích xuất đề</h3>
                <p className="text-xs text-slate-600">
                  Tải lên tài liệu PDF, Word, Excel; AI tự động nhận dạng loại câu hỏi, trắc nghiệm, công thức và đáp án.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                <Layers className="w-8 h-8 text-indigo-600 mb-3" />
                <h3 className="font-bold text-sm text-slate-900 mb-1.5">Công thức toán LaTeX</h3>
                <p className="text-xs text-slate-600">
                  Hỗ trợ đầy đủ biểu thức đại số, hình học, căn thức, ma trận và tích phân chuẩn KaTeX/LaTeX.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                <Lock className="w-8 h-8 text-emerald-600 mb-3" />
                <h3 className="font-bold text-sm text-slate-900 mb-1.5">Phòng thi chống gian lận</h3>
                <p className="text-xs text-slate-600">
                  Giám sát chuyển tab, mất tập trung, tự động lưu bài làm từng giây để bảo vệ quyền lợi học sinh.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                <BarChart3 className="w-8 h-8 text-purple-600 mb-3" />
                <h3 className="font-bold text-sm text-slate-900 mb-1.5">Phân tích năng lực AI</h3>
                <p className="text-xs text-slate-600">
                  Chỉ ra chính xác lỗ hổng kiến thức, chủ đề cần cải thiện và tự động tạo bài tập củng cố cá nhân hóa.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-10 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between text-xs space-y-4 sm:space-y-0">
          <div className="flex items-center space-x-2">
            <GraduationCap className="w-5 h-5 text-blue-400" />
            <span className="font-bold text-white text-sm">SmartExam</span>
            <span>— Nền tảng khảo thí và quản lý học sinh trực tuyến</span>
          </div>
          <div className="text-slate-500">
            Hỗ trợ Firebase Auth, Firestore RBAC & Supabase Private Storage.
          </div>
        </div>
      </footer>
    </div>
  );
};
