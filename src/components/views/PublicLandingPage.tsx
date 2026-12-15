import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  FlaskConical,
  GraduationCap,
  Lock,
  PenTool,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { SmartExam3DCanvas } from '../landing/SmartExam3DCanvas';
import { AuthFormCard, type AuthMode, type RegisterRole } from '../auth/AuthFormCard';

interface PublicLandingPageProps {
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Subtle hardware-accelerated 3D perspective tilt card on pointer hover.
 * Animates transform only; respects prefers-reduced-motion automatically.
 */
const TiltCard3D: React.FC<TiltCard3DProps> = ({ children, className = '' }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transformStyle, setTransformStyle] = useState(
    'perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)'
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    const rotY = px * 7;
    const rotX = -py * 7;
    setTransformStyle(
      `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, -3px, 0)`
    );
  };

  const handleMouseLeave = () => {
    setTransformStyle(
      'perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)'
    );
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: transformStyle,
        transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        willChange: 'transform',
      }}
      className={className}
    >
      {children}
    </div>
  );
};

export const PublicLandingPage: React.FC<PublicLandingPageProps> = ({
  onOpenAuth,
}) => {
  const [heroAuthMode, setHeroAuthMode] = useState<AuthMode>('login');
  const [heroAuthRole, setHeroAuthRole] = useState<RegisterRole>('student');
  const [heroSyncKey, setHeroSyncKey] = useState(0);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const focusAuthPortal = (mode: AuthMode, role: RegisterRole = 'student') => {
    setHeroAuthMode(mode);
    setHeroAuthRole(role);
    setHeroSyncKey((k) => k + 1);
    const portal = document.getElementById('auth-portal');
    if (portal) {
      portal.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (mode === 'login' || mode === 'register') {
      onOpenAuth(mode);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#060b16] text-slate-100 flex flex-col selection:bg-blue-600 selection:text-white overflow-x-clip">
      {/* Persistent Scroll-Reactive 3D WebGL Canvas */}
      <SmartExam3DCanvas className="fixed inset-0 z-0 w-full h-full" />

      {/* Measured contrast scrim over WebGL (no backdrop-blur over WebGL) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-b from-[#060b16]/45 via-[#060b16]/25 to-[#060b16]/85"
      />

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-16 bg-[#060b16]/95 border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#auth-portal"
            onClick={(e) => {
              e.preventDefault();
              focusAuthPortal('login');
            }}
            className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            SmartExam
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#tinh-nang"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('tinh-nang');
              }}
              className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              Tính năng
            </a>
            <a
              href="#quy-trinh"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('quy-trinh');
              }}
              className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              Quy trình
            </a>
            <a
              href="#phan-quyen"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('phan-quyen');
              }}
              className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              Phân quyền
            </a>
            <a
              href="#bao-mat"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('bao-mat');
              }}
              className="hover:text-white hover:underline underline-offset-8 decoration-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              Bảo mật
            </a>
          </nav>

          {/* Zone 3: 1 Primary CTA Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => focusAuthPortal('register', 'student')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Đăng ký miễn phí
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* =================================================================
            SECTION 1: FULL-VIEWPORT HERO + EMBEDDED LOGIN / REGISTER PORTAL
           ================================================================= */}
        <section
          id="auth-portal"
          className="scroll-mt-16 min-h-[calc(100vh-4rem)] flex items-center py-12 lg:py-16"
        >
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left 7 Cols: Editorial Proposition over 3D Astrolabe */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-7 space-y-6"
              >
                <p className="text-xs sm:text-sm font-semibold text-blue-400 tracking-wide">
                  Nền tảng Khảo thí Trực tuyến · Quản lý Lớp học · Phòng Thí nghiệm Số
                </p>

                <h1
                  className="font-extrabold tracking-tight text-white leading-[1.12] text-balance max-w-2xl"
                  style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.65rem)' }}
                >
                  Thi trực tuyến chuẩn mực, chấm chữa và mô phỏng trên một không gian duy nhất.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Biên soạn đề thi THPTQG 10 điểm hoặc đề tùy chỉnh tự cân bằng hệ số, trích xuất câu hỏi từ PDF/Word kèm công thức LaTeX, giám sát phòng thi theo hạn nộp và chấm chữa trực quan bằng bút viết tay.
                </p>

                {/* Quiet Unboxed Key Platform Capabilities */}
                <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/10 max-w-xl">
                  <div>
                    <div className="text-sm font-bold text-white tabular-nums">
                      Thang 10 tự cân bằng
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Hệ số Trắc nghiệm 1 · Đúng/Sai 4 · Trả lời ngắn 1
                    </p>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">
                      Chuẩn KaTeX / LaTeX
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Hiển thị công thức toán, vật lý sắc nét ở mọi bước
                    </p>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">
                      Bảo vệ đáp án đa lớp
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Tách biệt khóa đáp án và phân quyền theo lớp học
                    </p>
                  </div>
                </div>

                {/* Scroll-to-explore interactive cue */}
                <div className="pt-4 flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => scrollToSection('tinh-nang')}
                    className="group inline-flex items-center gap-2.5 text-sm font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="w-10 h-10 rounded-xl border border-white/20 bg-[#0d1424]/90 group-hover:border-blue-400/70 flex items-center justify-center transition-colors">
                      <motion.span
                        animate={{ y: [0, 3, 0] }}
                        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <ArrowDown className="w-4 h-4 text-blue-400" />
                      </motion.span>
                    </span>
                    <span>Cuộn xuống để khám phá hệ sinh thái</span>
                  </button>
                </div>
              </motion.div>

              {/* Right 5 Cols: Upgraded Interactive Login / Register Box */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5 w-full max-w-[460px] lg:ml-auto"
              >
                <AuthFormCard
                  initialMode={heroAuthMode}
                  initialRole={heroAuthRole}
                  syncKey={heroSyncKey}
                  variant="embedded"
                />
              </motion.div>
            </div>
          </div>
        </section>

        {/* =================================================================
            SECTION 2: ASYMMETRIC BENTO CAPABILITIES (3D TILT CARDS)
           ================================================================= */}
        <section
          id="tinh-nang"
          className="scroll-mt-20 py-20 lg:py-28 border-t border-white/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl mb-14"
            >
              <p className="text-xs font-semibold text-blue-400 tracking-wide">
                Khả năng cốt lõi
              </p>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Thiết kế cho quy trình dạy học, kiểm tra và ôn luyện thực tế
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                Mọi công cụ từ soạn đề, tổ chức phòng thi đến chữa bài và mô phỏng thí nghiệm được kết nối đồng bộ, không cần chuyển đổi giữa nhiều phần mềm rời rạc.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* 01. Marquee 2-column card */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4 }}
                className="lg:col-span-2"
              >
                <TiltCard3D className="h-full rounded-2xl bg-[#0d1424]/92 border border-white/12 p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <span className="text-xs font-semibold text-slate-400">
                        01. Biên soạn & Trích xuất tài liệu
                      </span>
                      <FileText className="w-5 h-5 text-blue-400 shrink-0" />
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">
                      Tách đề tự động từ PDF, Word và biên soạn chuẩn LaTeX
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed max-w-xl">
                      Tải lên đề thi PDF/Word hoặc mã nguồn LaTeX; hệ thống nhận dạng câu hỏi Trắc nghiệm, Đúng/Sai 4 mệnh đề, Trả lời ngắn và hình vẽ minh họa để đưa trực tiếp vào ngân hàng câu hỏi.
                    </p>
                  </div>

                  {/* Clean architectural formula showcase strip */}
                  <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div>
                      <div className="font-mono font-semibold text-blue-300 tabular-nums">
                        Phần I · 18 câu
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        Trắc nghiệm 4 phương án A, B, C, D
                      </div>
                    </div>
                    <div>
                      <div className="font-mono font-semibold text-amber-300 tabular-nums">
                        Phần II · 4 câu
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        Đúng/Sai 4 ý a, b, c, d theo thang bậc chuẩn
                      </div>
                    </div>
                    <div>
                      <div className="font-mono font-semibold text-emerald-300 tabular-nums">
                        Phần III · 6 câu
                      </div>
                      <div className="text-slate-400 mt-0.5">
                        Trả lời ngắn tự chuẩn hóa dấu chấm/phẩy
                      </div>
                    </div>
                  </div>
                </TiltCard3D>
              </motion.div>

              {/* 02. Weighted Auto-Balance */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, delay: 0.06 }}
              >
                <TiltCard3D className="h-full rounded-2xl bg-[#0d1424]/92 border border-white/12 p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <span className="text-xs font-semibold text-slate-400">
                        02. Chấm điểm thông minh
                      </span>
                      <Scale className="w-5 h-5 text-amber-400 shrink-0" />
                    </div>
                    <h3 className="text-lg font-bold text-white tracking-tight">
                      Tự cân bằng điểm tối đa về 10 cho mọi đề tùy chỉnh
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                      Dù đề có 4 câu hay 28 câu, hệ thống tự chia điểm chính xác theo hệ số Trắc nghiệm 1, Đúng/Sai 4 và Trả lời ngắn 1 mà vẫn giữ nguyên thang điểm thành phần.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/10 text-xs text-slate-400 font-mono tabular-nums">
                    4 câu TN → 2.5đ / câu · Tổng 10.0đ
                  </div>
                </TiltCard3D>
              </motion.div>

              {/* 03. Exam Proctoring & Deadlines */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, delay: 0.1 }}
              >
                <TiltCard3D className="h-full rounded-2xl bg-[#0d1424]/92 border border-white/12 p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <span className="text-xs font-semibold text-slate-400">
                        03. Giám sát phòng thi
                      </span>
                      <Lock className="w-5 h-5 text-blue-400 shrink-0" />
                    </div>
                    <h3 className="text-lg font-bold text-white tracking-tight">
                      Khóa đề đúng hạn nộp & thống kê lượt rời tab
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                      Theo dõi trạng thái làm bài trực tiếp, ghi nhận lượt chuyển cửa sổ và tự động đóng phòng giám sát khi hết hạn nộp, lưu lịch sử chi tiết cho giáo viên.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/10 text-xs text-slate-400">
                    Tự động lưu bài làm liên tục trong suốt phiên thi
                  </div>
                </TiltCard3D>
              </motion.div>

              {/* 04. Handwriting Correction Workspace */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, delay: 0.14 }}
              >
                <TiltCard3D className="h-full rounded-2xl bg-[#0d1424]/92 border border-white/12 p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <span className="text-xs font-semibold text-slate-400">
                        04. Không gian chữa đề
                      </span>
                      <PenTool className="w-5 h-5 text-emerald-400 shrink-0" />
                    </div>
                    <h3 className="text-lg font-bold text-white tracking-tight">
                      Chữa bài viết tay mượt mà & xuất tài liệu PDF
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                      Bảng viết tay mở rộng tự động theo từng câu hỏi với chế độ tập trung, lưu nét vẽ theo phiên bản và chỉ mở xem bài chữa cho học sinh đã hoàn thành đề.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/10 text-xs text-slate-400">
                    Hỗ trợ chế độ Focus Mode & Notebook Mode
                  </div>
                </TiltCard3D>
              </motion.div>

              {/* 05. Physics Lab */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, delay: 0.18 }}
              >
                <TiltCard3D className="h-full rounded-2xl bg-[#0d1424]/92 border border-white/12 p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <span className="text-xs font-semibold text-slate-400">
                        05. Mô phỏng trực quan
                      </span>
                      <FlaskConical className="w-5 h-5 text-amber-400 shrink-0" />
                    </div>
                    <h3 className="text-lg font-bold text-white tracking-tight">
                      Phòng thí nghiệm Vật lý & công thức trọng tâm
                    </h3>
                    <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                      Trực quan hóa dao động điều hòa, sóng cơ, vật lý nhiệt, từ trường cùng hệ thống công thức trọng tâm bám sát chương trình Kết nối tri thức.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-white/10 text-xs text-slate-400">
                    Điều chỉnh tham số và quan sát đồ thị theo thời gian thực
                  </div>
                </TiltCard3D>
              </motion.div>
            </div>
          </div>
        </section>

        {/* =================================================================
            SECTION 3: 3-STAGE SCROLL WORKFLOW
           ================================================================= */}
        <section
          id="quy-trinh"
          className="scroll-mt-20 py-20 lg:py-24 border-t border-white/10 bg-[#070d1b]/90"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45 }}
              className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14"
            >
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-blue-400 tracking-wide">
                  Quy trình khép kín
                </p>
                <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                  Từ tạo đề đến phân tích kết quả trong ba bước mạch lạc
                </h2>
              </div>
              <p className="text-sm text-slate-400 max-w-md leading-relaxed">
                Giảm thao tác lặp lại cho giáo viên, mang lại trải nghiệm làm bài ổn định và minh bạch điểm số cho học sinh.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  step: '01',
                  title: 'Khởi tạo đề & Phân loại chương',
                  desc: 'Chọn tạo đề chuẩn THPTQG 28 câu, đề ôn tập theo chương học hoặc tách trực tiếp từ file PDF/Word và giao cho từng lớp kèm hạn nộp rõ ràng.',
                },
                {
                  step: '02',
                  title: 'Tổ chức thi & Giám sát trực tuyến',
                  desc: 'Học sinh làm bài trong giao diện tối ưu công thức toán học, bài làm tự động lưu từng giây và tự động khóa ngay khi quá thời hạn quy định.',
                },
                {
                  step: '03',
                  title: 'Chấm tự động, Thống kê & Chữa đề',
                  desc: 'Hệ thống tổng hợp bảng xếp hạng, chi tiết đáp án từng câu, số lượt rời tab và hỗ trợ giáo viên chữa đề trực tiếp bằng bảng viết tay.',
                },
              ].map((item, idx) => (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  className="pt-6 border-t border-white/15"
                >
                  <div className="font-mono text-sm font-semibold text-blue-400 tabular-nums mb-3">
                    {item.step}
                  </div>
                  <h3 className="text-lg font-bold text-white tracking-tight">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                    {item.desc}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* =================================================================
            SECTION 4: ROLE ARCHITECTURE & SECURITY
           ================================================================= */}
        <section
          id="phan-quyen"
          className="scroll-mt-20 py-20 lg:py-28 border-t border-white/10"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45 }}
              className="max-w-2xl mb-14"
            >
              <p className="text-xs font-semibold text-blue-400 tracking-wide">
                Phân quyền đa vai trò
              </p>
              <h2 className="mt-2 text-2xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Không gian làm việc riêng biệt cho Học sinh, Giáo viên và Quản trị
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                Dữ liệu lớp học, bài làm và khóa đáp án được cách ly chặt chẽ ở tầng cơ sở dữ liệu theo đúng vai trò từng tài khoản.
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Student Role */}
              <TiltCard3D className="rounded-2xl bg-[#0d1424]/92 border border-white/12 p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 flex items-center justify-center">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-emerald-400">
                      Đăng ký tức thì
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">Học sinh</h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Tham gia lớp bằng mã mời, làm bài thi trực tuyến, luyện thí nghiệm vật lý và xem lại bài chữa sau khi hoàn thành.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>Xem chi tiết phương án đã chọn kèm công thức toán chuẩn</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>Chỉ mở xem bài chữa của những đề đã thực sự làm bài</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>Bảo mật quyền riêng tư, không thể truy cập bài học sinh khác</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => focusAuthPortal('register', 'student')}
                  className="mt-7 w-full py-2.5 px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Đăng ký tài khoản Học sinh</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </TiltCard3D>

              {/* Teacher Role */}
              <TiltCard3D className="rounded-2xl bg-[#0d1424]/92 border border-blue-500/35 p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-400/30 text-blue-400 flex items-center justify-center">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-amber-400">
                      Xét duyệt bảo mật
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">Giáo viên</h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Quản lý lớp học độc lập, biên soạn ngân hàng câu hỏi, tổ chức thi, giám sát trực tiếp và chữa đề bằng bút viết tay.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>Tạo đề chuẩn 10 điểm hoặc đề tùy chỉnh tự cân bằng hệ số</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>Thống kê lượt rời tab và đáp án chi tiết của từng học sinh</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>Cách ly dữ liệu tuyệt đối giữa các lớp giáo viên phụ trách</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => focusAuthPortal('register', 'teacher')}
                  className="mt-7 w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Đăng ký tài khoản Giáo viên</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </TiltCard3D>

              {/* Admin Role */}
              <TiltCard3D className="rounded-2xl bg-[#0d1424]/92 border border-white/12 p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-slate-400">
                      Kiểm soát hệ thống
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">Quản trị viên</h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Phê duyệt hồ sơ giáo viên, kiểm soát danh sách người dùng và bảo đảm tính toàn vẹn dữ liệu toàn trường học.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-xs text-slate-300">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>Phê duyệt hoặc thu hồi quyền giáo viên tập trung</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>Xác thực quyền quản trị từ nguồn dữ liệu chính thống</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>Theo dõi hạn mức lưu trữ tệp và lưu lượng xử lý đề</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => focusAuthPortal('login')}
                  className="mt-7 w-full py-2.5 px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Đăng nhập quản trị</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </TiltCard3D>
            </div>

            {/* Security Architecture Strip */}
            <div
              id="bao-mat"
              className="scroll-mt-24 mt-14 pt-10 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-6"
            >
              <div>
                <h4 className="text-sm font-bold text-white">
                  Bảo vệ khóa đáp án
                </h4>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  Đáp án chuẩn được lưu tách biệt và chỉ phục vụ chấm điểm hợp lệ; học sinh không thể đọc trước khóa đáp án khi chưa được phép.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  Toàn vẹn điểm số
                </h4>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  Quy tắc bảo mật cơ sở dữ liệu chặn hoàn toàn việc tự chỉnh sửa điểm số, trạng thái nộp bài hoặc dữ liệu lớp không thuộc quyền quản lý.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  Xác thực đa phương thức
                </h4>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  Hỗ trợ đăng nhập nhanh bằng tài khoản Google hoặc Email & Mật khẩu với quy trình đặt lại mật khẩu an toàn qua Firebase Auth.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            SECTION 5: FINAL CONVERSION BAND
           ================================================================= */}
        <section className="py-20 border-t border-white/10 bg-[#070d1b]/95">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              Sẵn sàng bắt đầu kỳ thi và lớp học trực tuyến của bạn?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
              Đăng nhập ngay hoặc tạo tài khoản mới chỉ trong vài giây để trải nghiệm đầy đủ công cụ soạn đề, chấm bài và phòng thí nghiệm số.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => focusAuthPortal('register', 'student')}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>Tạo tài khoản miễn phí</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => focusAuthPortal('login')}
                className="w-full sm:w-auto px-6 py-3 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-slate-100 text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>Quay lên đăng nhập</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-10 bg-[#050912] border-t border-white/10 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-bold text-white text-sm">SmartExam</span>
            <span aria-hidden="true">·</span>
            <span>Nền tảng khảo thí và quản lý học tập trực tuyến</span>
          </div>
          <div>
            Bảo mật đa vai trò với Firebase Auth, Firestore & Supabase Storage
          </div>
        </div>
      </footer>
    </div>
  );
};
