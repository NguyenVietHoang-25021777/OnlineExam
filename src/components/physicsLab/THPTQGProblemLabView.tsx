import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Cpu,
  Eye,
  FastForward,
  Flame,
  Gauge,
  GraduationCap,
  HelpCircle,
  Layers,
  Lightbulb,
  Magnet,
  Play,
  Pause,
  RotateCcw,
  Sliders,
  Sparkles,
  Target,
  TrendingUp,
  Waves,
  Wind,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  MathRenderer,
  enhanceMathTree,
} from '../common/MathRenderer';
import {
  PhysicsExperimentId,
  PhysicsGrade,
} from './physicsCatalog';
import {
  ACProblemModuleId,
  ChargedParticleModuleId,
  MechanicalOscillationModuleId,
  MechanicalWaveModuleId,
  SlidingRodFieldDirection,
  SlidingRodInductionInput,
  SlidingRodScenarioId,
  calculateSlidingRodInductionProblem,
  generateSlidingRodGuidedSolution,
  generateSlidingRodPracticeQuestions,
  generateSlidingRodProblemVariations,
  validateSlidingRodShortAnswer,
} from './physicsEngine';
import { ChargedParticleProblemLabWorkspaces } from './ChargedParticleProblemLabWorkspaces';
import { ACProblemLabWorkspaces } from './ACProblemLabWorkspaces';
import { MechanicalOscillationsProblemLabWorkspaces } from './MechanicalOscillationsProblemLabWorkspaces';
import { MechanicalWavesProblemLabWorkspace } from './MechanicalWavesProblemLabWorkspaces';

const AC_PROBLEM_MODULE_ID_SET = new Set<string>([
  'problem_g12_series_rlc_circuit',
  'problem_g12_electrical_resonance',
  'problem_g12_ac_power_power_factor',
  'problem_g12_transformer_power_transmission',
  'problem_g12_ac_generator',
]);

const MECHANICAL_OSCILLATION_MODULE_ID_SET = new Set<string>([
  'problem_g11_simple_harmonic_motion',
  'problem_g11_simple_pendulum',
  'problem_g11_damped_forced_oscillations',
  'problem_g11_mechanical_resonance',
]);

const MECHANICAL_WAVE_MODULE_ID_SET = new Set<string>([
  'problem_g11_mechanical_wave_propagation',
  'problem_g11_wave_interference',
  'problem_g11_standing_waves',
  'problem_g11_sound_waves_acoustic_resonance',
]);

// ============================================================================
// EXTENSIBLE THPTQG PROBLEM LAB REGISTRY (GRADES 10, 11, 12)
// ============================================================================

export type ProblemModuleStatus = 'implemented' | 'planned';

export type ProblemWorkspaceTabId =
  | 'simulation'
  | 'variations'
  | 'practice'
  | 'solutions';

export interface THPTQGProblemModuleMeta {
  id: string;
  code: string;
  grade: PhysicsGrade;
  categoryId: string;
  categoryTitleVi: string;
  categoryTitleEn: string;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  examFrequencyBadgeVi: string;
  status: ProblemModuleStatus;
  linkedCanonicalExperimentIds: string[];
  knttLessonRefsVi: string[];
}

export const THPTQG_PROBLEM_MODULES: readonly THPTQGProblemModuleMeta[] = [
  // --------------------------------------------------------------------------
  // GRADE 12 — IMPLEMENTED MODULE 01 + PLANNED EXPANSION MODULES
  // --------------------------------------------------------------------------
  {
    id: 'problem_g12_sliding_rod_induction',
    code: 'THPTQG-12.01',
    grade: 12,
    categoryId: 'g12_electromagnetic_induction',
    categoryTitleVi: 'Từ trường & Cảm ứng điện từ',
    categoryTitleEn: 'Magnetism & Electromagnetic Induction',
    titleVi: 'Thanh dẫn trượt trên hai thanh ray song song trong từ trường đều',
    titleEn: 'Sliding Conducting Rod on Parallel Rails in a Uniform Magnetic Field',
    summaryVi:
      'Khảo sát toàn diện bài toán tích hợp Cơ – Điện – Từ – Nhiệt trọng tâm đề thi Tốt nghiệp THPT: suất điện động cảm ứng |ε| = B·l·|v|, dòng điện cảm ứng I, lực từ hãm F_B = -(B²l²/R)v, phương trình động lực học trên ray ngang/nghiêng có ngoại lực & ma sát, vận tốc giới hạn v_terminal và định luật bảo toàn năng lượng – nhiệt lượng Joule.',
    examFrequencyBadgeVi: 'Trọng tâm Vận dụng & Vận dụng cao THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: [
      'exp_planned_g12_faraday_induction',
      'exp_g12_magnetic_force_current_balance',
    ],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chương III • Bài 15: Lực từ tác dụng lên dây dẫn mang dòng điện',
      'Vật lí 12 KNTT • Chương III • Bài 16: Từ thông và Hiện tượng cảm ứng điện từ',
      'Vật lí 12 KNTT • Chương III • Bài 17: Máy phát điện xoay chiều',
    ],
  },
  {
    id: 'problem_g11_charged_particle_uniform_electric_field',
    code: 'THPTQG-11.E1',
    grade: 11,
    categoryId: 'charged_particles_em_fields',
    categoryTitleVi: 'Hạt mang điện trong Điện trường và Từ trường',
    categoryTitleEn: 'Charged Particles in Electric & Magnetic Fields',
    titleVi: 'Chuyển động của hạt mang điện trong điện trường đều (Quỹ đạo Parabol)',
    titleEn: 'Charged Particle Motion in a Uniform Electric Field',
    summaryVi:
      'Khảo sát chuyển động của electron/ion giữa hai bản phẳng tích điện trái dấu E = U/d: tách chuyển động Ox – Oy, quỹ đạo Parabol, định lý động năng ΔK = W_E = qEΔy và chuyển động thẳng đều sau khi ra khỏi vùng tụ (x > L).',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Lớp 11 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: [
      'exp_g11_uniform_electric_field_deflection',
      'exp_charged_particle_electric_field',
    ],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương III • Bài 18: Điện trường đều',
      'Vật lí 11 KNTT • Chương III • Bài 19: Thế năng điện & Công của lực điện',
    ],
  },
  {
    id: 'problem_g12_velocity_selector',
    code: 'THPTQG-12.EB1',
    grade: 12,
    categoryId: 'charged_particles_em_fields',
    categoryTitleVi: 'Hạt mang điện trong Điện trường và Từ trường',
    categoryTitleEn: 'Charged Particles in Electric & Magnetic Fields',
    titleVi: 'Bộ chọn vận tốc — Trường điện từ vuông góc (Velocity Selector)',
    titleEn: 'Velocity Selector — Crossed Electric and Magnetic Fields',
    summaryVi:
      'Phân tích hợp lực Lorentz tổng quát F = q(E + v × B) trong vùng trường E ⊥ B: điều kiện cân bằng lực chọn lọc vận tốc v = E/B độc lập với khối lượng m và điện tích q, khảo sát lệch quỹ đạo khi v ≠ E/B.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Vận dụng cao THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: [
      'exp_lorentz_force_magnetic',
      'exp_g11_uniform_electric_field_deflection',
    ],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chương III • Bài 15: Lực từ & Lực Lorentz',
      'Vật lí 11 KNTT • Chương III • Bài 18: Điện trường đều',
    ],
  },
  {
    id: 'problem_g12_cyclotron_accelerator',
    code: 'THPTQG-12.EB2',
    grade: 12,
    categoryId: 'charged_particles_em_fields',
    categoryTitleVi: 'Hạt mang điện trong Điện trường và Từ trường',
    categoryTitleEn: 'Charged Particles in Electric & Magnetic Fields',
    titleVi: 'Máy gia tốc hạt Cyclotron (Gia tốc cộng hưởng & Quỹ đạo xoắn cực D)',
    titleEn: 'Cyclotron Particle Accelerator',
    summaryVi:
      'Mô phỏng nguyên lý gia tốc hạt trong hai cực chữ D (Dees): chu kỳ đồng bộ T = 2πm/(|q|B) độc lập với bán kính, độ tăng động năng ΔK = |q|U·cosφ tại mỗi lần vượt khe hẹp, bán kính r = mv/(|q|B) và giới hạn phi tương đối tính.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Đánh giá tư duy & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_lorentz_force_magnetic'],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chương III & Chuyên đề: Chuyển động của hạt mang điện trong từ trường',
    ],
  },
  {
    id: 'problem_g12_charged_particle_uniform_magnetic_field',
    code: 'THPTQG-12.B1',
    grade: 12,
    categoryId: 'charged_particles_em_fields',
    categoryTitleVi: 'Hạt mang điện trong Điện trường và Từ trường',
    categoryTitleEn: 'Charged Particles in Electric & Magnetic Fields',
    titleVi: 'Lực Lorentz & Chuyển động của hạt mang điện trong từ trường đều (2D & 3D Helix)',
    titleEn: 'Charged Particle Motion in a Uniform Magnetic Field — Lorentz Force',
    summaryVi:
      'Khảo sát toàn diện lực Lorentz |F_B| = |q|vB·sinα ở mọi góc bắn α = (v, B): quỹ đạo tròn đều (α = 90°), đường thẳng đều (α = 0°, 180°) và đường xoắn ốc 3D (0° < α < 90°) với bán kính r, chu kỳ T, bước xoắn p và bảo toàn động năng W_B = 0.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Trọng tâm Lớp 12',
    status: 'implemented',
    linkedCanonicalExperimentIds: [
      'exp_lorentz_force_magnetic',
      'exp_g12_magnetic_force_current_balance',
    ],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chương III • Bài 15: Lực từ tác dụng lên dây dẫn và hạt mang điện',
    ],
  },
  // --------------------------------------------------------------------------
  // GRADE 12 — FIVE AC CIRCUITS & ELECTROMAGNETIC APPLICATION MODULES
  // Group: MẠCH ĐIỆN XOAY CHIỀU VÀ ỨNG DỤNG ĐIỆN TỪ (AC CIRCUITS AND ELECTROMAGNETIC APPLICATIONS)
  // --------------------------------------------------------------------------
  {
    id: 'problem_g12_series_rlc_circuit',
    code: 'THPTQG-12.AC1',
    grade: 12,
    categoryId: 'ac_circuits_em_applications',
    categoryTitleVi: 'MẠCH ĐIỆN XOAY CHIỀU VÀ ỨNG DỤNG ĐIỆN TỪ',
    categoryTitleEn: 'AC CIRCUITS AND ELECTROMAGNETIC APPLICATIONS',
    titleVi: 'Mạch điện xoay chiều RLC mắc nối tiếp',
    titleEn: 'Series RLC AC Circuit',
    summaryVi:
      'Khảo sát đoạn mạch RLC mắc nối tiếp: cảm kháng X_L = ωL, dung kháng X_C = 1/(ωC), tổng trở Z = √(R² + (X_L - X_C)²), độ lệch pha tan φ = (X_L - X_C)/R, giản đồ vectơ quay Fresnel và đồ thị u(t), i(t) đồng bộ.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Trọng tâm Lớp 12 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_planned_g12_ac_rlc_circuit'],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chuyên đề 1: Dòng điện xoay chiều (Đặc trưng mạch RLC nối tiếp)',
    ],
  },
  {
    id: 'problem_g12_electrical_resonance',
    code: 'THPTQG-12.AC2',
    grade: 12,
    categoryId: 'ac_circuits_em_applications',
    categoryTitleVi: 'MẠCH ĐIỆN XOAY CHIỀU VÀ ỨNG DỤNG ĐIỆN TỪ',
    categoryTitleEn: 'AC CIRCUITS AND ELECTROMAGNETIC APPLICATIONS',
    titleVi: 'Hiện tượng cộng hưởng điện trong mạch RLC nối tiếp',
    titleEn: 'Electrical Resonance in a Series RLC Circuit',
    summaryVi:
      'Khảo sát điều kiện cộng hưởng X_L = X_C ⇔ f_0 = 1/(2π√(LC)): tổng trở cực tiểu Z_min = R, dòng cực đại I_max = U/R, u cùng pha i (φ = 0), hệ số phẩm chất Q và hiện tượng quá áp U_L = U_C = Q·U trên L, C.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Cực trị Cộng hưởng THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: [
      'exp_planned_g12_ac_rlc_circuit',
      'exp_g11_damped_forced_resonance',
    ],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chuyên đề 1: Cộng hưởng điện trong mạch RLC nối tiếp',
    ],
  },
  {
    id: 'problem_g12_ac_power_power_factor',
    code: 'THPTQG-12.AC3',
    grade: 12,
    categoryId: 'ac_circuits_em_applications',
    categoryTitleVi: 'MẠCH ĐIỆN XOAY CHIỀU VÀ ỨNG DỤNG ĐIỆN TỪ',
    categoryTitleEn: 'AC CIRCUITS AND ELECTROMAGNETIC APPLICATIONS',
    titleVi: 'Công suất điện xoay chiều và hệ số công suất',
    titleEn: 'AC Power, Power Triangle and Power Factor Correction',
    summaryVi:
      'Phân tích công suất tác dụng P = UI·cos φ, công suất phản kháng có dấu Q = UI·sin φ, công suất biểu kiến S = UI (S² = P² + Q²) và bài toán mắc tụ điện song song bù hệ số công suất C = P(tan φ_1 - tan φ_2)/(ωU²).',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Ứng dụng Kỹ thuật & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: [
      'exp_planned_g12_ac_rlc_circuit',
      'spec_12_1_ac_applications',
    ],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chuyên đề 1: Công suất dòng điện xoay chiều & Hệ số công suất cos φ',
    ],
  },
  {
    id: 'problem_g12_transformer_power_transmission',
    code: 'THPTQG-12.AC4',
    grade: 12,
    categoryId: 'ac_circuits_em_applications',
    categoryTitleVi: 'MẠCH ĐIỆN XOAY CHIỀU VÀ ỨNG DỤNG ĐIỆN TỪ',
    categoryTitleEn: 'AC CIRCUITS AND ELECTROMAGNETIC APPLICATIONS',
    titleVi: 'Máy biến áp và truyền tải điện năng',
    titleEn: 'Transformers and High-Voltage Electrical Power Transmission',
    summaryVi:
      'Mô hình máy biến áp lý tưởng & thực tế (U_2/U_1 = N_2/N_1, η = P_2/P_1) kết hợp bài toán truyền tải điện năng đi xa: dòng truyền tải I = P/(U·cos φ), công suất hao phí P_loss = I²R_line và giảm hao phí theo U².',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Chuyên đề 12.1 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['spec_12_1_ac_applications'],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chuyên đề 1 • Bài 2 & Bài 3: Máy biến áp & Truyền tải điện năng',
    ],
  },
  {
    id: 'problem_g12_ac_generator',
    code: 'THPTQG-12.AC5',
    grade: 12,
    categoryId: 'ac_circuits_em_applications',
    categoryTitleVi: 'MẠCH ĐIỆN XOAY CHIỀU VÀ ỨNG DỤNG ĐIỆN TỪ',
    categoryTitleEn: 'AC CIRCUITS AND ELECTROMAGNETIC APPLICATIONS',
    titleVi: 'Máy phát điện xoay chiều',
    titleEn: 'AC Generator — Rotating Coil in Uniform Magnetic Field',
    summaryVi:
      'Mô phỏng khung dây N vòng quay đều trong từ trường đều B: từ thông Φ(t) = NBA·cos(ωt + θ_0), suất điện động cảm ứng Faraday e(t) = -dΦ/dt = NBAω·sin(ωt + θ_0), quy đổi tốc độ quay rpm và kiểm chứng số.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Chương III Vật lí 12 KNTT',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_planned_g12_faraday_induction'],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chương III • Bài 16 & Bài 17: Từ thông & Máy phát điện xoay chiều',
    ],
  },
  {
    id: 'problem_g12_piston_gas_thermodynamics',
    code: 'THPTQG-12.03',
    grade: 12,
    categoryId: 'g12_thermal_ideal_gas',
    categoryTitleVi: 'Vật lý Nhiệt & Khí lý tưởng',
    categoryTitleEn: 'Thermal Physics & Ideal Gases',
    titleVi: 'Xilanh – Pittông thẳng đứng/nghiêng & Chu trình biến đổi trạng thái khí lý tưởng',
    titleEn: 'Cylinder-Piston Equilibrium & Multi-Stage Ideal Gas Cycles',
    summaryVi:
      'Kết hợp điều kiện cân bằng cơ học của pittông có khối lượng m với phương trình Clapeyron – Менделеев pV = nRT và nguyên lý I Nhiệt động lực học ΔU = A + Q.',
    examFrequencyBadgeVi: 'Quy hoạch Module 03 (Lớp 12)',
    status: 'planned',
    linkedCanonicalExperimentIds: [
      'exp_g12_first_law_thermodynamics',
      'exp_ideal_gas_equation_state',
    ],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chương I • Bài 2: Nội năng và Định luật I Nhiệt động lực học',
      'Vật lí 12 KNTT • Chương II • Bài 11: Phương trình trạng thái khí lí tưởng',
    ],
  },
  {
    id: 'problem_g12_radioactive_decay_dosimetry',
    code: 'THPTQG-12.04',
    grade: 12,
    categoryId: 'g12_nuclear_physics',
    categoryTitleVi: 'Vật lý Hạt nhân & Phóng xạ',
    categoryTitleEn: 'Nuclear Physics & Radioactivity',
    titleVi: 'Định luật phóng xạ, Định tuổi đồng vị & Năng lượng phản ứng phân hạch',
    titleEn: 'Radioactive Decay Kinetics, Isotope Dating & Fission Energy',
    summaryVi:
      'Bài toán tỉ số hạt nhân mẹ – con N_con/N_mẹ = 2^(t/T) - 1, độ phóng xạ H(t) và công suất lò phản ứng hạt nhân.',
    examFrequencyBadgeVi: 'Quy hoạch Module 04 (Lớp 12)',
    status: 'planned',
    linkedCanonicalExperimentIds: [
      'exp_planned_g12_radioactive_decay',
      'exp_g12_nuclear_fission_reactor',
    ],
    knttLessonRefsVi: [
      'Vật lí 12 KNTT • Chương IV • Bài 22: Phản ứng hạt nhân và năng lượng liên kết',
      'Vật lí 12 KNTT • Chương IV • Bài 23: Hiện tượng phóng xạ',
    ],
  },

  // --------------------------------------------------------------------------
  // GRADE 11 — FOUR MECHANICAL OSCILLATIONS MODULES + PLANNED EXPANSION MODULES
  // --------------------------------------------------------------------------
  {
    id: 'problem_g11_simple_harmonic_motion',
    code: 'THPTQG-11.OS1',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Dao động điều hòa và con lắc lò xo',
    titleEn: 'Simple Harmonic Motion and Spring Oscillators (Horizontal & Vertical)',
    summaryVi:
      'Khảo sát con lắc lò xo nằm ngang và thẳng đứng (độ giãn tĩnh Δl_0 = mg/k, gốc tọa độ tại VTCB): tần số góc ω = √(k/m), li độ x(t), vận tốc v(t), gia tốc a(t) = -ω²x, biến thiên động năng – thế năng – cơ năng W = ½kA², lực đàn hồi cực đại/cực tiểu, quãng đường S(t) và giản đồ không gian pha (x, v).',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Trọng tâm Lớp 11 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_planned_g11_harmonic_oscillations'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương I • Bài 1, Bài 2, Bài 3 & Bài 4: Dao động điều hòa, Động năng và Thế năng',
    ],
  },
  {
    id: 'problem_g11_simple_pendulum',
    code: 'THPTQG-11.OS2',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Con lắc đơn',
    titleEn: 'Simple Pendulum — Small-Angle Approximation & Exact Nonlinear Dynamics',
    summaryVi:
      'Mô phỏng con lắc đơn chiều dài l trong trọng trường g: chu kỳ góc nhỏ T = 2π√(l/g) độc lập khối lượng m, đối chiếu trực tiếp xấp xỉ góc nhỏ sin θ ≈ θ với nghiệm vi phân phi tuyến chính xác RK4 θ\'\' + (g/l)sin θ = 0, thế năng W_t = mgl(1 - cos θ), lực căng dây τ(θ) và đồ thị T(l), T(g).',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Trọng tâm Lớp 11 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_planned_g11_harmonic_oscillations'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương I • Bài 2 & Bài 3: Con lắc đơn và Năng lượng trong dao động điều hòa',
    ],
  },
  {
    id: 'problem_g11_damped_forced_oscillations',
    code: 'THPTQG-11.OS3',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Dao động tắt dần và dao động cưỡng bức',
    titleEn: 'Damped and Forced Mechanical Oscillations',
    summaryVi:
      'Giải phương trình vi phân tổng quát m·x\'\' + b·x\' + kx = F_0·cos(ω_d·t): phân loại 3 chế độ tắt dần theo b² so với 4mk (dưới tới hạn, tới hạn, quá tới hạn), phân biệt ω_0, ω_d^(natural) = √(ω_0² - β²) và ω_d, khảo sát giai đoạn chuyển tiếp và đáp ứng cưỡng bức ổn định A(ω_d).',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Vận dụng & Vận dụng cao',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_g11_damped_forced_resonance'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương I • Bài 6: Dao động tắt dần và Dao động cưỡng bức',
    ],
  },
  {
    id: 'problem_g11_mechanical_resonance',
    code: 'THPTQG-11.OS4',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Hiện tượng cộng hưởng cơ',
    titleEn: 'Mechanical Resonance & Frequency Response Curve',
    summaryVi:
      'Khảo sát chuyên sâu đường cong cộng hưởng cơ A(ω) = F_0 / √((k - mω²)² + (bω)²): xác định đỉnh cộng hưởng biên độ li độ thực ω_res = √(ω_0² - 2β²) khi ω_0² > 2β², trường hợp không có đỉnh dương khi ma sát lớn (ω_0² ≤ 2β²) và giới hạn không ma sát lý tưởng b → 0.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Cực trị Cộng hưởng cơ',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_g11_damped_forced_resonance'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương I • Bài 6: Hiện tượng cộng hưởng cơ học',
    ],
  },
  // --------------------------------------------------------------------------
  // GRADE 11 — FOUR MECHANICAL WAVES MODULES
  // --------------------------------------------------------------------------
  {
    id: 'problem_g11_mechanical_wave_propagation',
    code: 'THPTQG-11.MW1',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Sự truyền sóng cơ và phương trình sóng',
    titleEn: 'Mechanical Wave Propagation and Wave Equations',
    summaryVi:
      'Khảo sát phương trình sóng u(x,t) = A cos(ωt ∓ 2πx/λ + φ₀), tính tuần hoàn không gian (λ) và thời gian (T), độ lệch pha Δφ = 2π|x₂ - x₁|/λ và phân biệt tốc độ truyền sóng v = λf với vận tốc dao động phần tử v_u = ∂u/∂t.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Trọng tâm Lớp 11 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_wave_interference_diffraction'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương II • Bài 8 & Bài 9: Mô tả sóng, Sóng ngang và Sóng dọc',
    ],
  },
  {
    id: 'problem_g11_wave_interference',
    code: 'THPTQG-11.MW2',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Giao thoa sóng cơ',
    titleEn: 'Mechanical Wave Interference from Two Sources',
    summaryVi:
      'Khảo sát trường giao thoa hai nguồn kết hợp tổng quát (cùng pha, ngược pha, vuông pha, lệch pha bất kỳ hoặc khác biên độ A₁ ≠ A₂): hiệu đường đi Δd = d₂ - d₁, biên độ tổng hợp A_M = √(A₁² + A₂² + 2A₁A₂cos Δφ) và đếm số vân cực đại/cực tiểu trên đoạn S₁S₂.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Vận dụng & Vận dụng cao',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_wave_interference_diffraction'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương II • Bài 12: Giao thoa sóng',
    ],
  },
  {
    id: 'problem_g11_standing_waves',
    code: 'THPTQG-11.MW3',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Sóng dừng trên dây và trong cột khí',
    titleEn: 'Standing Waves on Strings and in Air Columns',
    summaryVi:
      'Mô phỏng sự chồng chất sóng tới và sóng phản xạ tạo sóng dừng với 3 điều kiện biên: dây hai đầu cố định (L = nλ/2, v = √(T/μ)), ống khí hai đầu hở (L = nλ/2) và ống một kín – một hở (L = (2n - 1)λ/4); cấu trúc nút – bụng và phổ tần số họa âm.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Trọng tâm Lớp 11 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_standing_waves_string'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương II • Bài 13: Sóng dừng',
    ],
  },
  {
    id: 'problem_g11_sound_waves_acoustic_resonance',
    code: 'THPTQG-11.MW4',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Sóng âm, cường độ âm và cộng hưởng âm',
    titleEn: 'Sound Waves, Sound Intensity (dB), and Acoustic Resonance',
    summaryVi:
      'Khảo sát tốc độ truyền âm theo môi trường (không khí v = 331 + 0,6T_C, nước, thép, chân không v = 0), dải hạ âm/âm nghe được/siêu âm, quy luật giảm cường độ âm I = P/(4πr²), thang đo decibel L = 10 log₁₀(I/I₀) và cộng hưởng cột khí.',
    examFrequencyBadgeVi: 'Module Đã kích hoạt • Trọng tâm Lớp 11 & THPTQG',
    status: 'implemented',
    linkedCanonicalExperimentIds: ['exp_planned_g11_sound_waves'],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương II • Bài 9 & Bài 13: Sóng âm và Cộng hưởng âm',
    ],
  },
  {
    id: 'problem_g11_spring_pendulum_collision',
    code: 'THPTQG-11.01',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Con lắc lò xo thẳng đứng – Va chạm & Lực đàn hồi / Lực hồi phục cực trị',
    titleEn: 'Vertical Spring Oscillator, Collisions & Restoring Force Extrema',
    summaryVi:
      'Bài toán tính thời gian lò xo nén – giãn trong một chu kỳ, va chạm mềm/đàn hồi kích thích dao động điều hòa và đồ thị động năng – thế năng.',
    examFrequencyBadgeVi: 'Quy hoạch Module 05 (Lớp 11)',
    status: 'planned',
    linkedCanonicalExperimentIds: [
      'exp_shm_mass_spring',
      'exp_g11_damped_forced_resonance',
    ],
    knttLessonRefsVi: ['Vật lí 11 KNTT • Chương I • Bài 3 & Bài 4: Động năng, Thế năng dao động'],
  },
  {
    id: 'problem_g11_two_source_wave_interference',
    code: 'THPTQG-11.02',
    grade: 11,
    categoryId: 'g11_oscillations_waves',
    categoryTitleVi: 'Dao động cơ & Sóng',
    categoryTitleEn: 'Mechanical Oscillations & Waves',
    titleVi: 'Giao thoa sóng mặt nước hai nguồn kết hợp & Sóng dừng trên dây',
    titleEn: 'Two-Source Surface Wave Interference & Standing Waves',
    summaryVi:
      'Xác định số điểm cực đại, cực tiểu giao thoa trên đoạn thẳng nối hai nguồn, đường trung trực và hình chữ nhật bao quanh.',
    examFrequencyBadgeVi: 'Quy hoạch Module 06 (Lớp 11)',
    status: 'planned',
    linkedCanonicalExperimentIds: [
      'exp_wave_interference_diffraction',
      'exp_standing_waves_string',
    ],
    knttLessonRefsVi: ['Vật lí 11 KNTT • Chương II • Bài 12 & Bài 13: Giao thoa sóng & Sóng dừng'],
  },
  {
    id: 'problem_g11_charged_particle_deflection',
    code: 'THPTQG-11.03',
    grade: 11,
    categoryId: 'g11_electricity_circuits',
    categoryTitleVi: 'Điện trường & Mạch điện một chiều',
    categoryTitleEn: 'Electric Fields & DC Circuits',
    titleVi: 'Chuyển động của hạt mang điện trong điện trường đều & Cực trị công suất nguồn điện',
    titleEn: 'Charged Particle Trajectory in Uniform E-Field & Maximum Power Transfer',
    summaryVi:
      'Bài toán ném ngang electron/ion giữa hai bản tụ phẳng và định lý truyền công suất cực đại trên biến trở R_x.',
    examFrequencyBadgeVi: 'Quy hoạch Module 07 (Lớp 11)',
    status: 'planned',
    linkedCanonicalExperimentIds: [
      'exp_charged_particle_electric_field',
      'exp_g11_emf_internal_resistance_practical',
    ],
    knttLessonRefsVi: [
      'Vật lí 11 KNTT • Chương III • Bài 19: Thế năng điện',
      'Vật lí 11 KNTT • Chương IV • Bài 24: Nguồn điện',
    ],
  },

  // --------------------------------------------------------------------------
  // GRADE 10 — PLANNED EXPANSION MODULES
  // --------------------------------------------------------------------------
  {
    id: 'problem_g10_inclined_plane_pulley_dynamics',
    code: 'THPTQG-10.01',
    grade: 10,
    categoryId: 'g10_mechanics_dynamics',
    categoryTitleVi: 'Động học, Động lực học & Năng lượng',
    categoryTitleEn: 'Kinematics, Dynamics & Mechanical Energy',
    titleVi: 'Hệ vật liên kết trên mặt phẳng nghiêng có ma sát & Định lý Động năng',
    titleEn: 'Coupled Masses on Inclined Plane with Friction & Work-Energy Theorem',
    summaryVi:
      'Phân tích lực căng dây, lực ma sát trượt/nghỉ và bài toán đứt dây nối giữa chừng trên mặt phẳng nghiêng.',
    examFrequencyBadgeVi: 'Quy hoạch Module 08 (Lớp 10)',
    status: 'planned',
    linkedCanonicalExperimentIds: [
      'exp_newtons_second_law',
      'exp_friction_inclined_plane',
    ],
    knttLessonRefsVi: ['Vật lí 10 KNTT • Chương III • Bài 15 & Bài 18: Định luật II Newton & Lực ma sát'],
  },
  {
    id: 'problem_g10_projectile_momentum_collision',
    code: 'THPTQG-10.02',
    grade: 10,
    categoryId: 'g10_mechanics_dynamics',
    categoryTitleVi: 'Động học, Động lực học & Năng lượng',
    categoryTitleEn: 'Kinematics, Dynamics & Mechanical Energy',
    titleVi: 'Chuyển động ném xiên kết hợp Bảo toàn động lượng & Va chạm hai vật',
    titleEn: 'Projectile Motion Combined with Momentum Conservation & Collisions',
    summaryVi:
      'Bài toán tầm bay xa cực đại, độ cao cực đại và viên đạn nổ/va chạm tại đỉnh parabol.',
    examFrequencyBadgeVi: 'Quy hoạch Module 09 (Lớp 10)',
    status: 'planned',
    linkedCanonicalExperimentIds: [
      'exp_projectile_motion',
      'exp_collisions_1d',
    ],
    knttLessonRefsVi: [
      'Vật lí 10 KNTT • Chương II • Bài 12: Chuyển động ném',
      'Vật lí 10 KNTT • Chương V • Bài 29 & Bài 30: Bảo toàn động lượng & Va chạm',
    ],
  },
] as const;

const SCENARIO_PRESETS: Record<
  SlidingRodScenarioId,
  {
    badgeVi: string;
    shortTitleVi: string;
    formulaSummaryLatex: string;
    descriptionVi: string;
    defaultParams: Required<
      Pick<
        SlidingRodInductionInput,
        | 'magneticFieldTesla'
        | 'fieldDirection'
        | 'rodLengthMeters'
        | 'rodMassKg'
        | 'totalResistanceOhms'
        | 'initialVelocityMps'
        | 'inclinationAngleDeg'
        | 'externalForceNewtons'
        | 'frictionCoefficientMu'
      >
    >;
  }
> = {
  scenario_a_horizontal_frictionless: {
    badgeVi: 'Kịch bản A',
    shortTitleVi: 'Ray ngang không ma sát (Hãm từ hàm mũ)',
    formulaSummaryLatex:
      'v(t) = v_0 e^{-t/\\tau},\\; \\tau = \\frac{mR}{B^2 l^2},\\; Q_{\\max} = \\frac{1}{2}m v_0^2',
    descriptionVi:
      'Thanh dẫn được truyền vận tốc ban đầu v_0 trên hai ray nằm ngang không ma sát (θ = 0°, F_ext = 0, μ = 0). Lực từ F_B ngược chiều vận tốc đóng vai trò lực hãm làm vận tốc giảm theo hàm mũ.',
    defaultParams: {
      magneticFieldTesla: 1.0,
      fieldDirection: 'into_screen',
      rodLengthMeters: 0.5,
      rodMassKg: 0.2,
      totalResistanceOhms: 1.0,
      initialVelocityMps: 5.0,
      inclinationAngleDeg: 0,
      externalForceNewtons: 0,
      frictionCoefficientMu: 0,
    },
  },
  scenario_b_inclined_frictionless: {
    badgeVi: 'Kịch bản B',
    shortTitleVi: 'Ray nghiêng góc θ không ma sát (Vận tốc giới hạn)',
    formulaSummaryLatex:
      'm\\frac{dv}{dt} = mg\\sin\\theta - \\frac{B^2 l^2}{R}v \\Rightarrow v_{\\text{terminal}} = \\frac{mg\\sin\\theta\\cdot R}{B^2 l^2}',
    descriptionVi:
      'Thanh trượt xuống mặt phẳng ray nghiêng góc θ dưới tác dụng của thành phần trọng lực mg·sinθ. Khi lực từ F_B tăng lên cân bằng với mg·sinθ, thanh đạt vận tốc giới hạn ổn định v_terminal.',
    defaultParams: {
      magneticFieldTesla: 0.8,
      fieldDirection: 'into_screen',
      rodLengthMeters: 0.5,
      rodMassKg: 0.2,
      totalResistanceOhms: 1.0,
      initialVelocityMps: 0,
      inclinationAngleDeg: 30,
      externalForceNewtons: 0,
      frictionCoefficientMu: 0,
    },
  },
  scenario_c_external_force: {
    badgeVi: 'Kịch bản C',
    shortTitleVi: 'Kéo thanh bằng ngoại lực không đổi F_ext',
    formulaSummaryLatex:
      'm\\frac{dv}{dt} = F_{\\text{ext}} - \\frac{B^2 l^2}{R}v \\Rightarrow v_{\\text{terminal}} = \\frac{F_{\\text{ext}} R}{B^2 l^2}',
    descriptionVi:
      'Tác dụng lực cơ học không đổi F_ext dọc theo ray nằm ngang. Cơ năng do ngoại lực thực hiện chuyển hóa thành động năng của thanh và điện năng (nhiệt lượng Joule) trên mạch kín.',
    defaultParams: {
      magneticFieldTesla: 0.8,
      fieldDirection: 'into_screen',
      rodLengthMeters: 0.5,
      rodMassKg: 0.2,
      totalResistanceOhms: 0.8,
      initialVelocityMps: 0,
      inclinationAngleDeg: 0,
      externalForceNewtons: 1.2,
      frictionCoefficientMu: 0,
    },
  },
  scenario_d_with_friction: {
    badgeVi: 'Kịch bản D',
    shortTitleVi: 'Chuyển động có ma sát trượt μ (Tổng quát Cơ – Điện – Từ)',
    formulaSummaryLatex:
      'm\\frac{dv}{dt} = mg\\sin\\theta + F_{\\text{ext}} - \\frac{B^2 l^2}{R}v - \\operatorname{sgn}(v)\\mu mg\\cos\\theta',
    descriptionVi:
      'Khảo sát tổng quát khi có cả trọng lực dọc dốc, ngoại lực F_ext, lực cản từ F_B và lực ma sát trượt F_ms luôn ngược chiều vận tốc tức thời (tự khóa đứng yên nếu lực kéo không vượt ngưỡng ma sát nghỉ).',
    defaultParams: {
      magneticFieldTesla: 0.8,
      fieldDirection: 'into_screen',
      rodLengthMeters: 0.5,
      rodMassKg: 0.2,
      totalResistanceOhms: 1.0,
      initialVelocityMps: 3.0,
      inclinationAngleDeg: 30,
      externalForceNewtons: 0.4,
      frictionCoefficientMu: 0.15,
    },
  },
};

interface THPTQGProblemLabViewProps {
  onOpenCanonicalExperiment?: (experimentId: string) => void;
}

export const THPTQGProblemLabView: React.FC<THPTQGProblemLabViewProps> = ({
  onOpenCanonicalExperiment,
}) => {
  // Grade filter & problem module selection
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<PhysicsGrade | 'all'>(12);
  const [selectedProblemId, setSelectedProblemId] = useState<string>(
    'problem_g12_sliding_rod_induction'
  );
  const [activeWorkspaceTab, setActiveWorkspaceTab] =
    useState<ProblemWorkspaceTabId>('simulation');

  // Simulation parameters state for Module 01
  const [scenarioId, setScenarioId] = useState<SlidingRodScenarioId>(
    'scenario_a_horizontal_frictionless'
  );
  const [magneticFieldTesla, setMagneticFieldTesla] = useState<number>(1.0);
  const [fieldDirection, setFieldDirection] =
    useState<SlidingRodFieldDirection>('into_screen');
  const [rodLengthMeters, setRodLengthMeters] = useState<number>(0.5);
  const [rodMassKg, setRodMassKg] = useState<number>(0.2);
  const [totalResistanceOhms, setTotalResistanceOhms] = useState<number>(1.0);
  const [initialVelocityMps, setInitialVelocityMps] = useState<number>(5.0);
  const [inclinationAngleDeg, setInclinationAngleDeg] = useState<number>(0);
  const [externalForceNewtons, setExternalForceNewtons] = useState<number>(0);
  const [frictionCoefficientMu, setFrictionCoefficientMu] = useState<number>(0);
  const [simulationDurationSeconds, setSimulationDurationSeconds] = useState<number>(5.0);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<0.25 | 0.5 | 1 | 2>(1);
  const [currentTimeSeconds, setCurrentTimeSeconds] = useState<number>(0);
  const [paramValidationWarning, setParamValidationWarning] = useState<string | null>(
    null
  );

  // Problem Variations state (Part 9)
  const [selectedVariationNumber, setSelectedVariationNumber] = useState<number>(1);

  // Practice Questions state (Part 10)
  const [practiceMode, setPracticeMode] = useState<'modeA' | 'modeB' | 'modeC'>('modeA');
  const [mcqSelections, setMcqSelections] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [tfSelections, setTfSelections] = useState<
    Record<string, Partial<Record<'a' | 'b' | 'c' | 'd', boolean>>>
  >({});
  const [shortAnswerInputs, setShortAnswerInputs] = useState<Record<string, string>>({});
  const [shortAnswerSubmitted, setShortAnswerSubmitted] = useState<Record<string, boolean>>({});

  // Guided Solution progressive reveal state (Part 11)
  const [revealedStepCount, setRevealedStepCount] = useState<number>(3);

  // Animation loop ref
  const animFrameRef = useRef<number | null>(null);
  const lastFrameTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      lastFrameTimestampRef.current = null;
      return;
    }

    const stepFrame = (timestamp: number) => {
      if (lastFrameTimestampRef.current === null) {
        lastFrameTimestampRef.current = timestamp;
      }
      const deltaSec = ((timestamp - lastFrameTimestampRef.current) / 1000) * playbackSpeed;
      lastFrameTimestampRef.current = timestamp;

      setCurrentTimeSeconds(prev => {
        const next = prev + deltaSec;
        if (next >= simulationDurationSeconds) {
          setIsPlaying(false);
          return simulationDurationSeconds;
        }
        return Number(next.toFixed(3));
      });

      animFrameRef.current = requestAnimationFrame(stepFrame);
    };

    animFrameRef.current = requestAnimationFrame(stepFrame);
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isPlaying, playbackSpeed, simulationDurationSeconds]);

  // Apply scenario preset
  const handleSelectScenario = (targetScenario: SlidingRodScenarioId) => {
    const preset = SCENARIO_PRESETS[targetScenario].defaultParams;
    setIsPlaying(false);
    setCurrentTimeSeconds(0);
    setScenarioId(targetScenario);
    setMagneticFieldTesla(preset.magneticFieldTesla);
    setFieldDirection(preset.fieldDirection);
    setRodLengthMeters(preset.rodLengthMeters);
    setRodMassKg(preset.rodMassKg);
    setTotalResistanceOhms(preset.totalResistanceOhms);
    setInitialVelocityMps(preset.initialVelocityMps);
    setInclinationAngleDeg(preset.inclinationAngleDeg);
    setExternalForceNewtons(preset.externalForceNewtons);
    setFrictionCoefficientMu(preset.frictionCoefficientMu);
    setParamValidationWarning(null);
  };

  // Load any preset input (from Problem Variations or Practice Questions) into the simulator
  const handleLoadPresetIntoSimulation = (preset: SlidingRodInductionInput) => {
    setIsPlaying(false);
    if (preset.scenarioId) setScenarioId(preset.scenarioId);
    if (preset.magneticFieldTesla !== undefined)
      setMagneticFieldTesla(preset.magneticFieldTesla);
    if (preset.fieldDirection !== undefined) setFieldDirection(preset.fieldDirection);
    if (preset.rodLengthMeters !== undefined) setRodLengthMeters(preset.rodLengthMeters);
    if (preset.rodMassKg !== undefined) setRodMassKg(preset.rodMassKg);
    if (preset.totalResistanceOhms !== undefined)
      setTotalResistanceOhms(preset.totalResistanceOhms);
    if (preset.initialVelocityMps !== undefined)
      setInitialVelocityMps(preset.initialVelocityMps);
    if (preset.inclinationAngleDeg !== undefined)
      setInclinationAngleDeg(preset.inclinationAngleDeg);
    if (preset.externalForceNewtons !== undefined)
      setExternalForceNewtons(preset.externalForceNewtons);
    if (preset.frictionCoefficientMu !== undefined)
      setFrictionCoefficientMu(preset.frictionCoefficientMu);
    if (preset.simulationDurationSeconds !== undefined)
      setSimulationDurationSeconds(preset.simulationDurationSeconds);
    setCurrentTimeSeconds(preset.evaluationTimeSeconds ?? 0);
    setActiveWorkspaceTab('simulation');
    setParamValidationWarning(null);
  };

  // Centralized solver output (ALL physics calculated in physicsEngine.ts)
  const simulationOutput = useMemo(() => {
    return calculateSlidingRodInductionProblem({
      scenarioId,
      magneticFieldTesla,
      fieldDirection,
      rodLengthMeters,
      rodMassKg,
      totalResistanceOhms,
      initialVelocityMps,
      inclinationAngleDeg,
      externalForceNewtons,
      frictionCoefficientMu,
      evaluationTimeSeconds: currentTimeSeconds,
      simulationDurationSeconds,
      timeStepSeconds: 0.02,
    });
  }, [
    scenarioId,
    magneticFieldTesla,
    fieldDirection,
    rodLengthMeters,
    rodMassKg,
    totalResistanceOhms,
    initialVelocityMps,
    inclinationAngleDeg,
    externalForceNewtons,
    frictionCoefficientMu,
    currentTimeSeconds,
    simulationDurationSeconds,
  ]);

  const problemVariations = useMemo(() => generateSlidingRodProblemVariations(), []);
  const practiceQuestions = useMemo(() => generateSlidingRodPracticeQuestions(), []);
  const guidedSolution = useMemo(
    () =>
      generateSlidingRodGuidedSolution(
        {
          scenarioId,
          magneticFieldTesla,
          fieldDirection,
          rodLengthMeters,
          rodMassKg,
          totalResistanceOhms,
          initialVelocityMps,
          inclinationAngleDeg,
          externalForceNewtons,
          frictionCoefficientMu,
          simulationDurationSeconds,
        },
        currentTimeSeconds
      ),
    [
      scenarioId,
      magneticFieldTesla,
      fieldDirection,
      rodLengthMeters,
      rodMassKg,
      totalResistanceOhms,
      initialVelocityMps,
      inclinationAngleDeg,
      externalForceNewtons,
      frictionCoefficientMu,
      simulationDurationSeconds,
      currentTimeSeconds,
    ]
  );

  const filteredModules = useMemo(() => {
    return THPTQG_PROBLEM_MODULES.filter(
      m => selectedGradeFilter === 'all' || m.grade === selectedGradeFilter
    );
  }, [selectedGradeFilter]);

  const activeVariation =
    problemVariations.find(v => v.variationNumber === selectedVariationNumber) ??
    problemVariations[0];

  const pt = simulationOutput.evaluatedState;

  // Compute normalized visual rod position in SVG (rail X from 170 to 670)
  const maxVisualDisplacement = useMemo(() => {
    let maxAbsX = 1.0;
    for (const item of simulationOutput.trajectory) {
      if (Math.abs(item.positionMeters) > maxAbsX) {
        maxAbsX = Math.abs(item.positionMeters);
      }
    }
    return Math.max(1.0, maxAbsX);
  }, [simulationOutput.trajectory]);

  const rodSvgX = useMemo(() => {
    const baseCenter = 340;
    const normalized = Math.max(-1, Math.min(1, pt.positionMeters / maxVisualDisplacement));
    return Math.round(baseCenter + normalized * 240);
  }, [pt.positionMeters, maxVisualDisplacement]);

  // Helper to scale force/velocity vectors cleanly in SVG pixels
  const clampVectorPx = (val: number, scale: number, maxPx = 95): number => {
    if (Math.abs(val) < 1e-4) return 0;
    const raw = val * scale;
    const sign = raw >= 0 ? 1 : -1;
    return sign * Math.max(22, Math.min(maxPx, Math.abs(raw)));
  };

  const velocityVecPx = clampVectorPx(pt.velocityMps, 12, 95);
  const magForceVecPx = clampVectorPx(pt.signedMagneticForceNewtons, 42, 95);
  const extForceVecPx = clampVectorPx(pt.externalForceNewtons, 42, 90);
  const gravForceVecPx = clampVectorPx(pt.gravityAlongRailsNewtons, 42, 90);
  const fricForceVecPx = clampVectorPx(pt.signedFrictionForceNewtons, 42, 85);

  return enhanceMathTree(
    <div className="space-y-6">
      {/* =====================================================================
          HEADER BANNER & GRADE / PROBLEM MODULE NAVIGATION (PART 3)
         ===================================================================== */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 border border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-bold">
              <Award className="w-4 h-4" />
              <span>
                PHÒNG LUYỆN BÀI TOÁN THỰC CHIẾN THPTQG • CẤU TRÚC ĐỀ THI MỚI (TRẮC NGHIỆM • ĐÚNG/SAI • TRẢ LỜI NGẮN)
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              THPTQG Problem Lab — Mô phỏng Giải toán Vật lý Tương tác (Lớp 10 • 11 • 12)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Không gian học thuật chuyên biệt kết hợp mô phỏng số RK4 chính xác, phân tích lực – năng lượng thời gian thực, 10 dạng bài biến thiên trọng tâm và hệ thống câu hỏi luyện thi chuẩn cấu trúc Kỳ thi Tốt nghiệp THPT.
            </p>
          </div>

          {/* Grade Selector Pills */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {([12, 11, 10, 'all'] as const).map(g => (
              <button
                key={String(g)}
                onClick={() => setSelectedGradeFilter(g)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedGradeFilter === g
                    ? 'bg-sky-500 text-white shadow-xs'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                }`}
              >
                {g === 'all' ? 'Tất cả Khối (10–12)' : `Bài toán Lớp ${g}`}
              </button>
            ))}
          </div>
        </div>

        {/* Module Cards Registry */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pt-2 border-t border-slate-800">
          {filteredModules.map(mod => {
            const isSelected = mod.id === selectedProblemId;
            const isImpl = mod.status === 'implemented';
            return (
              <button
                key={mod.id}
                onClick={() => {
                  if (isImpl) {
                    setSelectedProblemId(mod.id);
                  }
                }}
                className={`text-left rounded-xl p-4 border transition flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-slate-800/95 border-sky-400 ring-1 ring-sky-400/50 cursor-pointer'
                    : isImpl
                      ? 'bg-slate-800/60 border-slate-700 hover:border-sky-500/60 cursor-pointer'
                      : 'bg-slate-900/60 border-slate-800/90 opacity-75 cursor-default'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-950 text-sky-300 font-mono text-[11px] font-bold border border-slate-700">
                      {mod.code} • Lớp {mod.grade}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isImpl
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {isImpl ? 'Module Đã kích hoạt' : mod.examFrequencyBadgeVi}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-amber-300">
                    {mod.categoryTitleVi}
                  </div>
                  <h3 className="text-sm font-extrabold text-white leading-snug">
                    {mod.titleVi}
                  </h3>
                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {mod.summaryVi}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-700/60 flex items-center justify-between text-[11px] font-bold">
                  <span className={isImpl ? 'text-sky-300' : 'text-slate-400'}>
                    {isImpl
                      ? '4 Chế độ: Mô phỏng • Kịch bản • Luyện đề • Giải chi tiết'
                      : 'Đã đăng ký khung chương trình'}
                  </span>
                  {isImpl && <ChevronRight className="w-4 h-4 text-sky-400 shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {AC_PROBLEM_MODULE_ID_SET.has(selectedProblemId) ? (
        <ACProblemLabWorkspaces
          activeModuleId={selectedProblemId as ACProblemModuleId}
          onSelectModule={modId => setSelectedProblemId(modId)}
          onOpenCanonicalExperiment={
            onOpenCanonicalExperiment
              ? expId => onOpenCanonicalExperiment(expId as PhysicsExperimentId)
              : undefined
          }
        />
      ) : MECHANICAL_OSCILLATION_MODULE_ID_SET.has(selectedProblemId) ? (
        <MechanicalOscillationsProblemLabWorkspaces
          activeModuleId={selectedProblemId as MechanicalOscillationModuleId}
          onSelectModule={modId => setSelectedProblemId(modId)}
          onOpenCanonicalExperiment={
            onOpenCanonicalExperiment
              ? expId => onOpenCanonicalExperiment(expId as PhysicsExperimentId)
              : undefined
          }
        />
      ) : MECHANICAL_WAVE_MODULE_ID_SET.has(selectedProblemId) ? (
        <MechanicalWavesProblemLabWorkspace
          moduleId={selectedProblemId as MechanicalWaveModuleId}
          onBack={() => setSelectedProblemId('problem_g12_sliding_rod_induction')}
          onOpenCanonicalExperiment={
            onOpenCanonicalExperiment
              ? expId => onOpenCanonicalExperiment(expId as PhysicsExperimentId)
              : undefined
          }
        />
      ) : selectedProblemId !== 'problem_g12_sliding_rod_induction' ? (
        <ChargedParticleProblemLabWorkspaces
          activeModuleId={selectedProblemId as ChargedParticleModuleId}
          onSelectModule={modId => setSelectedProblemId(modId)}
          onOpenCanonicalExperiment={
            onOpenCanonicalExperiment
              ? expId => onOpenCanonicalExperiment(expId as PhysicsExperimentId)
              : undefined
          }
        />
      ) : (
      <>
      {/* =====================================================================
          ACTIVE PROBLEM MODULE 01 HEADER & 4 WORKSPACE TABS
         ===================================================================== */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white font-mono">
                ID: problem_g12_sliding_rod_induction
              </span>
              <span className="px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                Vật lí 12 KNTT • Chương III: Từ trường & Cảm ứng điện từ
              </span>
              <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                Bộ giải vi phân RK4 bậc 4 • Bảo toàn năng lượng khép kín
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Module 01: Bài toán Thanh dẫn MN trượt trên hai thanh ray song song trong từ trường đều
            </h2>
            <p className="text-xs text-slate-600">
              <MathRenderer content="Hệ phương trình chuẩn SI: $|\varepsilon| = B \cdot l \cdot |v|$, $I = \frac{|\varepsilon|}{R}$, $F_B = -\frac{B^2 l^2}{R}v$, $m\frac{dv}{dt} = mg\sin\theta + F_{\text{ext}} - \frac{B^2 l^2}{R}v - F_{\text{ms}}(v)$ và $P_{\text{Joule}} = I^2 R$." />
            </p>
          </div>

          {/* Cross-Links to Canonical Core Experiments (#31 & #43) */}
          {onOpenCanonicalExperiment && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() =>
                  onOpenCanonicalExperiment('exp_planned_g12_faraday_induction')
                }
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Magnet className="w-3.5 h-3.5 text-sky-600" />
                <span>Mở TN Cốt lõi #31 (Cảm ứng Faraday)</span>
              </button>
              <button
                onClick={() =>
                  onOpenCanonicalExperiment('exp_g12_magnetic_force_current_balance')
                }
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5 text-amber-600" />
                <span>Mở TN Cốt lõi #43 (Lực từ F = BIl·sinθ)</span>
              </button>
            </div>
          )}
        </div>

        {/* 4 Workspace Sub-View Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100">
          {[
            {
              id: 'simulation' as const,
              titleVi: '1. Mô phỏng Tương tác',
              subtitleVi: 'Interactive Simulation & 6 Đồ thị',
              icon: Sliders,
            },
            {
              id: 'variations' as const,
              titleVi: '2. 10 Dạng bài Biến thiên',
              subtitleVi: 'Problem Variations (Nạp thông số)',
              icon: Layers,
            },
            {
              id: 'practice' as const,
              titleVi: '3. Luyện tập Chuẩn THPTQG',
              subtitleVi: 'Trắc nghiệm • Đúng/Sai • Trả lời ngắn',
              icon: Target,
            },
            {
              id: 'solutions' as const,
              titleVi: '4. Hướng dẫn Giải từng bước',
              subtitleVi: '8 Bước giải chi tiết & Bẫy thường gặp',
              icon: BookOpen,
            },
          ].map(tab => {
            const Icon = tab.icon;
            const isAct = activeWorkspaceTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveWorkspaceTab(tab.id)}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-3 ${
                  isAct
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-white'
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    isAct ? 'bg-sky-500/20 text-sky-300' : 'bg-white text-sky-600 border border-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-extrabold">{tab.titleVi}</div>
                  <div
                    className={`text-[11px] ${
                      isAct ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {tab.subtitleVi}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          TAB 1: INTERACTIVE SIMULATION, LIVE READOUTS & 6 SYNCHRONIZED GRAPHS
         ===================================================================== */}
      {activeWorkspaceTab === 'simulation' && (
        <div className="space-y-6">
          {/* 4 Physical Scenarios Selector (Part 4.2) */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  4 Kịch bản Vật lý Trọng tâm (Physical Scenarios A • B • C • D)
                </h3>
                <p className="text-xs text-slate-500">
                  Chọn kịch bản chuẩn để nạp cấu hình tham số đặc trưng hoặc tự tinh chỉnh mọi thông số ở bảng điều khiển bên dưới.
                </p>
              </div>
              <span className="text-xs font-bold text-sky-700 bg-sky-50 border border-sky-200 px-3 py-1 rounded-lg">
                Đang chạy: {SCENARIO_PRESETS[scenarioId].badgeVi}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
              {(Object.keys(SCENARIO_PRESETS) as SlidingRodScenarioId[]).map(sKey => {
                const sc = SCENARIO_PRESETS[sKey];
                const isCurr = scenarioId === sKey;
                return (
                  <button
                    key={sKey}
                    onClick={() => handleSelectScenario(sKey)}
                    className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                      isCurr
                        ? 'bg-sky-950 text-white border-sky-700 shadow-xs'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-sky-400 hover:bg-white'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                            isCurr
                              ? 'bg-sky-500 text-white'
                              : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {sc.badgeVi}
                        </span>
                        {isCurr && (
                          <span className="text-[11px] font-bold text-emerald-300">
                            Đang kích hoạt
                          </span>
                        )}
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold">
                        {sc.shortTitleVi}
                      </div>
                      <p
                        className={`text-[11px] leading-relaxed ${
                          isCurr ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {sc.descriptionVi}
                      </p>
                    </div>
                    <div
                      className={`pt-2 border-t text-[11px] ${
                        isCurr
                          ? 'border-sky-800 text-sky-200'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      <MathRenderer content={`$${sc.formulaSummaryLatex}$`} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Simulation Grid: Apparatus Canvas (Left 7 cols) + Parameter Controls (Right 5 cols) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* LEFT 7 COLS: INTERACTIVE SVG APPARATUS & PLAYBACK CONTROLS (PART 6) */}
            <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Sơ đồ Thiết bị & Phân tích Vectơ Lực – Dòng cảm ứng Thời gian thực
                  </h3>
                  <p className="text-xs text-slate-500">
                    <MathRenderer
                      content={`Góc nghiêng ray $\\theta = ${simulationOutput.inclinationAngleDeg}^\\circ$ • Từ trường đều $\\vec{B}$ (${
                        fieldDirection === 'into_screen'
                          ? 'Hướng vào mặt phẳng ⊗'
                          : 'Hướng ra ngoài mặt phẳng ⊙'
                      }) • Chiều dương $+x$ sang phải (xuống dốc)`}
                    />
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white">
                    t = {pt.timeSeconds.toFixed(2)} s
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200">
                    x = {pt.positionMeters.toFixed(2)} m
                  </span>
                </div>
              </div>

              {/* Interactive SVG Apparatus Diagram */}
              <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden relative">
                <svg
                  viewBox="0 0 780 410"
                  className="w-full h-auto block select-none"
                  role="img"
                  aria-label="Mô phỏng thanh dẫn MN trượt trên hai thanh ray song song trong từ trường đều"
                >
                  <defs>
                    <marker
                      id="vec-vel"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
                    </marker>
                    <marker
                      id="vec-fb"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
                    </marker>
                    <marker
                      id="vec-fext"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#6366f1" />
                    </marker>
                    <marker
                      id="vec-fgrav"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
                    </marker>
                    <marker
                      id="vec-ffric"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#fb923c" />
                    </marker>
                    <marker
                      id="vec-curr"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
                    </marker>
                  </defs>

                  {/* Top status HUD inside SVG */}
                  <rect
                    x="16"
                    y="12"
                    width="748"
                    height="36"
                    rx="8"
                    fill="#0f172a"
                    stroke="#1e293b"
                  />
                  <text
                    x="28"
                    y="35"
                    fill="#e2e8f0"
                    fontSize="12"
                    fontWeight="bold"
                  >
                    {`B = ${simulationOutput.magneticFieldTesla.toFixed(2)} T (${fieldDirection === 'into_screen' ? '⊗ Vào' : '⊙ Ra'})  |  l = ${simulationOutput.rodLengthMeters.toFixed(2)} m  |  R = ${simulationOutput.totalResistanceOhms.toFixed(2)} Ω  |  θ = ${simulationOutput.inclinationAngleDeg.toFixed(0)}°`}
                  </text>
                  <text
                    x="750"
                    y="35"
                    fill="#38bdf8"
                    fontSize="12"
                    fontWeight="bold"
                    textAnchor="end"
                  >
                    {`|ε| = ${pt.inducedEmfMagnitudeVolts.toFixed(2)} V   •   I = ${pt.inducedCurrentMagnitudeAmps.toFixed(2)} A   •   P_Joule = ${pt.jouleHeatingPowerWatts.toFixed(2)} W`}
                  </text>

                  {/* Uniform Magnetic Field Grid (⊗ or ⊙) */}
                  {simulationOutput.magneticFieldTesla > 0 &&
                    [195, 275, 355, 435, 515, 595, 675].map(gx =>
                      [105, 165, 225, 285].map(gy => (
                        <g key={`b-${gx}-${gy}`} opacity="0.42">
                          <circle
                            cx={gx}
                            cy={gy}
                            r="10"
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="1.3"
                          />
                          {fieldDirection === 'into_screen' ? (
                            <>
                              <line
                                x1={gx - 5}
                                y1={gy - 5}
                                x2={gx + 5}
                                y2={gy + 5}
                                stroke="#38bdf8"
                                strokeWidth="1.5"
                              />
                              <line
                                x1={gx + 5}
                                y1={gy - 5}
                                x2={gx - 5}
                                y2={gy + 5}
                                stroke="#38bdf8"
                                strokeWidth="1.5"
                              />
                            </>
                          ) : (
                            <circle cx={gx} cy={gy} r="2.8" fill="#38bdf8" />
                          )}
                        </g>
                      ))
                    )}

                  {/* Shaded Swept Closed Loop Area between Resistor (x=120) and Rod (x=rodSvgX) */}
                  <rect
                    x={Math.min(120, rodSvgX)}
                    y="95"
                    width={Math.abs(rodSvgX - 120)}
                    height="200"
                    fill={
                      pt.inducedCurrentMagnitudeAmps > 0.01
                        ? 'rgba(56, 189, 248, 0.08)'
                        : 'rgba(148, 163, 184, 0.03)'
                    }
                  />

                  {/* Parallel Conducting Rails (Upper Rail M & Lower Rail N) */}
                  <line
                    x1="120"
                    y1="95"
                    x2="720"
                    y2="95"
                    stroke="#94a3b8"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <line
                    x1="120"
                    y1="295"
                    x2="720"
                    y2="295"
                    stroke="#94a3b8"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <text x="728" y="99" fill="#94a3b8" fontSize="12" fontWeight="bold">
                    +x
                  </text>
                  <text x="728" y="299" fill="#94a3b8" fontSize="12" fontWeight="bold">
                    +x
                  </text>

                  {/* Left Circuit Closure with Resistor R and Ammeter A */}
                  <line
                    x1="120"
                    y1="95"
                    x2="120"
                    y2="145"
                    stroke="#cbd5e1"
                    strokeWidth="4"
                  />
                  {/* Joule Heating Glow around Resistor R */}
                  {pt.jouleHeatingPowerWatts > 0.01 && (
                    <rect
                      x="96"
                      y="140"
                      width="48"
                      height="76"
                      rx="10"
                      fill="rgba(244, 63, 94, 0.28)"
                    />
                  )}
                  <rect
                    x="104"
                    y="145"
                    width="32"
                    height="66"
                    rx="4"
                    fill="#1e293b"
                    stroke="#f43f5e"
                    strokeWidth="2.5"
                  />
                  <text
                    x="120"
                    y="175"
                    fill="#fda4af"
                    fontSize="13"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    R
                  </text>
                  <text
                    x="120"
                    y="193"
                    fill="#fecdd3"
                    fontSize="10"
                    textAnchor="middle"
                  >
                    {`${simulationOutput.totalResistanceOhms.toFixed(1)}Ω`}
                  </text>

                  <line
                    x1="120"
                    y1="211"
                    x2="120"
                    y2="235"
                    stroke="#cbd5e1"
                    strokeWidth="4"
                  />
                  {/* Ammeter */}
                  <circle
                    cx="120"
                    cy="253"
                    r="16"
                    fill="#0f172a"
                    stroke="#38bdf8"
                    strokeWidth="2"
                  />
                  <text
                    x="120"
                    y="258"
                    fill="#38bdf8"
                    fontSize="12"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    A
                  </text>
                  <line
                    x1="120"
                    y1="269"
                    x2="120"
                    y2="295"
                    stroke="#cbd5e1"
                    strokeWidth="4"
                  />

                  {/* Induced Current Loop Sense Indicator (CCW / CW) */}
                  {pt.loopCurrentSense !== 'none' && (
                    <g>
                      <rect
                        x={Math.max(150, (120 + rodSvgX) / 2 - 75)}
                        y="178"
                        width="150"
                        height="34"
                        rx="8"
                        fill="rgba(15, 23, 42, 0.88)"
                        stroke="#0284c7"
                        strokeDasharray="4 2"
                      />
                      <text
                        x={Math.max(225, (120 + rodSvgX) / 2)}
                        y="199"
                        fill="#38bdf8"
                        fontSize="11"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {pt.loopCurrentSense === 'ccw'
                          ? '↺ Dòng I ngược KĐH (N → M)'
                          : '↻ Dòng I cùng KĐH (M → N)'}
                      </text>
                    </g>
                  )}

                  {/* Sliding Conducting Rod MN */}
                  <g>
                    {/* Rod Body */}
                    <rect
                      x={rodSvgX - 7}
                      y="82"
                      width="14"
                      height="226"
                      rx="6"
                      fill="#f8fafc"
                      stroke="#0ea5e9"
                      strokeWidth="3"
                    />
                    {/* Contact terminals M (top) and N (bottom) */}
                    <circle
                      cx={rodSvgX}
                      cy="95"
                      r="8"
                      fill="#0284c7"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <circle
                      cx={rodSvgX}
                      cy="295"
                      r="8"
                      fill="#0284c7"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x={rodSvgX}
                      y="72"
                      fill="#f8fafc"
                      fontSize="13"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {`M ${
                        pt.rodCurrentDirection === 'N_to_M'
                          ? '(+)'
                          : pt.rodCurrentDirection === 'M_to_N'
                            ? '(-)'
                            : ''
                      }`}
                    </text>
                    <text
                      x={rodSvgX}
                      y="324"
                      fill="#f8fafc"
                      fontSize="13"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {`N ${
                        pt.rodCurrentDirection === 'M_to_N'
                          ? '(+)'
                          : pt.rodCurrentDirection === 'N_to_M'
                            ? '(-)'
                            : ''
                      }`}
                    </text>

                    {/* Induced Current Arrow along Rod MN */}
                    {pt.rodCurrentDirection === 'N_to_M' && (
                      <line
                        x1={rodSvgX}
                        y1="255"
                        x2={rodSvgX}
                        y2="135"
                        stroke="#38bdf8"
                        strokeWidth="3.5"
                        markerEnd="url(#vec-curr)"
                      />
                    )}
                    {pt.rodCurrentDirection === 'M_to_N' && (
                      <line
                        x1={rodSvgX}
                        y1="135"
                        x2={rodSvgX}
                        y2="255"
                        stroke="#38bdf8"
                        strokeWidth="3.5"
                        markerEnd="url(#vec-curr)"
                      />
                    )}

                    {/* Velocity Vector v (Emerald) */}
                    {Math.abs(velocityVecPx) > 0 && (
                      <g>
                        <line
                          x1={rodSvgX}
                          y1="135"
                          x2={rodSvgX + velocityVecPx}
                          y2="135"
                          stroke="#10b981"
                          strokeWidth="3.5"
                          markerEnd="url(#vec-vel)"
                        />
                        <text
                          x={rodSvgX + velocityVecPx + (velocityVecPx > 0 ? 8 : -8)}
                          y="139"
                          fill="#34d399"
                          fontSize="11"
                          fontWeight="bold"
                          textAnchor={velocityVecPx > 0 ? 'start' : 'end'}
                        >
                          {`v = ${pt.velocityMps.toFixed(2)} m/s`}
                        </text>
                      </g>
                    )}

                    {/* Magnetic Force Vector F_B (Rose — Always opposes v) */}
                    {Math.abs(magForceVecPx) > 0 && (
                      <g>
                        <line
                          x1={rodSvgX}
                          y1="195"
                          x2={rodSvgX + magForceVecPx}
                          y2="195"
                          stroke="#f43f5e"
                          strokeWidth="3.5"
                          markerEnd="url(#vec-fb)"
                        />
                        <text
                          x={rodSvgX + magForceVecPx + (magForceVecPx > 0 ? 8 : -8)}
                          y="199"
                          fill="#fb7185"
                          fontSize="11"
                          fontWeight="bold"
                          textAnchor={magForceVecPx > 0 ? 'start' : 'end'}
                        >
                          {`F_B = ${pt.signedMagneticForceNewtons.toFixed(2)} N`}
                        </text>
                      </g>
                    )}

                    {/* Gravity Component Along Incline mg·sinθ (Amber) */}
                    {Math.abs(gravForceVecPx) > 0 && (
                      <g>
                        <line
                          x1={rodSvgX}
                          y1="165"
                          x2={rodSvgX + gravForceVecPx}
                          y2="165"
                          stroke="#f59e0b"
                          strokeWidth="3"
                          markerEnd="url(#vec-fgrav)"
                        />
                        <text
                          x={rodSvgX + gravForceVecPx + 8}
                          y="169"
                          fill="#fbbf24"
                          fontSize="11"
                          fontWeight="bold"
                        >
                          {`mg·sinθ = +${pt.gravityAlongRailsNewtons.toFixed(2)} N`}
                        </text>
                      </g>
                    )}

                    {/* External Force Vector F_ext (Indigo) */}
                    {Math.abs(extForceVecPx) > 0 && (
                      <g>
                        <line
                          x1={rodSvgX}
                          y1="225"
                          x2={rodSvgX + extForceVecPx}
                          y2="225"
                          stroke="#6366f1"
                          strokeWidth="3"
                          markerEnd="url(#vec-fext)"
                        />
                        <text
                          x={rodSvgX + extForceVecPx + (extForceVecPx > 0 ? 8 : -8)}
                          y="229"
                          fill="#818cf8"
                          fontSize="11"
                          fontWeight="bold"
                          textAnchor={extForceVecPx > 0 ? 'start' : 'end'}
                        >
                          {`F_ext = ${pt.externalForceNewtons.toFixed(2)} N`}
                        </text>
                      </g>
                    )}

                    {/* Friction Force Vector F_ms (Orange — Opposes motion) */}
                    {Math.abs(fricForceVecPx) > 0 && (
                      <g>
                        <line
                          x1={rodSvgX}
                          y1="255"
                          x2={rodSvgX + fricForceVecPx}
                          y2="255"
                          stroke="#fb923c"
                          strokeWidth="3"
                          markerEnd="url(#vec-ffric)"
                        />
                        <text
                          x={rodSvgX + fricForceVecPx + (fricForceVecPx > 0 ? 8 : -8)}
                          y="259"
                          fill="#fdba74"
                          fontSize="11"
                          fontWeight="bold"
                          textAnchor={fricForceVecPx > 0 ? 'start' : 'end'}
                        >
                          {`F_ms = ${pt.signedFrictionForceNewtons.toFixed(2)} N`}
                        </text>
                      </g>
                    )}
                  </g>

                  {/* Bottom Side-Profile Mini Incline Indicator & Vector Legend */}
                  <rect
                    x="16"
                    y="344"
                    width="748"
                    height="54"
                    rx="8"
                    fill="#0f172a"
                    stroke="#1e293b"
                  />
                  {/* Mini side-view incline diagram */}
                  <g transform="translate(28, 352)">
                    <line x1="0" y1="36" x2="72" y2="36" stroke="#64748b" strokeWidth="2" />
                    <line
                      x1="0"
                      y1={36 - Math.min(32, Math.tan(simulationOutput.inclinationAngleRad) * 55)}
                      x2="72"
                      y2="36"
                      stroke="#38bdf8"
                      strokeWidth="2.5"
                    />
                    <text x="82" y="18" fill="#cbd5e1" fontSize="11" fontWeight="bold">
                      {simulationOutput.inclinationAngleDeg > 0
                        ? `Mặt cắt nghiêng θ = ${simulationOutput.inclinationAngleDeg}° (+x hướng xuống dốc)`
                        : 'Mặt cắt nằm ngang θ = 0° (+x hướng sang phải)'}
                    </text>
                    <text x="82" y="34" fill="#94a3b8" fontSize="11">
                      {`Hợp lực F_net = ${pt.netForceNewtons.toFixed(3)} N  •  Gia tốc a = ${pt.accelerationMps2.toFixed(3)} m/s²  •  v_gh = ${
                        Number.isFinite(simulationOutput.terminalVelocityMps)
                          ? `${simulationOutput.terminalVelocityMps.toFixed(2)} m/s`
                          : '∞'
                      }`}
                    </text>
                  </g>
                </svg>
              </div>

              {/* Playback & Time Scrubber Controls (Part 6.2) */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        if (currentTimeSeconds >= simulationDurationSeconds) {
                          setCurrentTimeSeconds(0);
                        }
                        setIsPlaying(prev => !prev);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs ${
                        isPlaying
                          ? 'bg-amber-500 hover:bg-amber-600 text-white'
                          : 'bg-sky-600 hover:bg-sky-500 text-white'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Tạm dừng (Pause)</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>
                            {currentTimeSeconds > 0 &&
                            currentTimeSeconds < simulationDurationSeconds
                              ? 'Tiếp tục (Continue)'
                              : 'Bắt đầu (Start)'}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentTimeSeconds(prev =>
                          Math.min(
                            simulationDurationSeconds,
                            Number((prev + 0.05).toFixed(2))
                          )
                        );
                      }}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <FastForward className="w-3.5 h-3.5 text-sky-600" />
                      <span>Bước +0,05 s (Step)</span>
                    </button>

                    <button
                      onClick={() => {
                        setIsPlaying(false);
                        setCurrentTimeSeconds(0);
                      }}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                      <span>Đặt lại t = 0</span>
                    </button>
                  </div>

                  {/* Speed Control */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-500 mr-1">
                      Tốc độ:
                    </span>
                    {([0.25, 0.5, 1, 2] as const).map(spd => (
                      <button
                        key={spd}
                        onClick={() => setPlaybackSpeed(spd)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          playbackSpeed === spd
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                {/* Time Scrubber Slider */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>Thanh trượt thời gian khảo sát $t$:</span>
                    <span className="font-mono text-sky-700">
                      t = {currentTimeSeconds.toFixed(2)} s / {simulationDurationSeconds.toFixed(1)} s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={simulationDurationSeconds}
                    step={0.02}
                    value={currentTimeSeconds}
                    onChange={e => {
                      setIsPlaying(false);
                      setCurrentTimeSeconds(Number(e.target.value));
                    }}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* Right-Hand Rule & Lenz's Law Live Diagnostic Box */}
              <div className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200/80 space-y-1.5 text-xs text-slate-700">
                <div className="font-extrabold text-sky-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Phân tích Quy tắc bàn tay phải & Định luật Lenz tại t = {pt.timeSeconds.toFixed(2)} s:</span>
                </div>
                <p className="leading-relaxed">{simulationOutput.rightHandRuleExplanationVi}</p>
                <p className="leading-relaxed font-medium text-slate-800">
                  {simulationOutput.lenzLawExplanationVi}
                </p>
              </div>
            </div>

            {/* RIGHT 5 COLS: ADJUSTABLE PARAMETERS PANEL (PART 4.1) */}
            <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-600" />
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Bảng Điều khiển Tham số Hệ thống (SI)
                  </h3>
                </div>
                <button
                  onClick={() => handleSelectScenario(scenarioId)}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition cursor-pointer inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Mặc định kịch bản</span>
                </button>
              </div>

              {paramValidationWarning && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{paramValidationWarning}</span>
                </div>
              )}

              <div className="space-y-3.5">
                {/* 1. Magnetic Flux Density B & Orientation */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="1. Cảm ứng từ $B$ ($\text{T}$):" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setMagneticFieldTesla(0)}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                          magneticFieldTesla === 0
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                        title="Kiểm tra biên B = 0 T (Không có cảm ứng điện từ)"
                      >
                        Test B = 0 T
                      </button>
                      <span className="font-mono text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200">
                        {magneticFieldTesla.toFixed(2)} T
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={2.0}
                    step={0.05}
                    value={Math.max(0.05, magneticFieldTesla)}
                    onChange={e => setMagneticFieldTesla(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-slate-500">
                      <MathRenderer content="Chiều đường sức từ $\vec{B}$:" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setFieldDirection('into_screen')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          fieldDirection === 'into_screen'
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        ⊗ Hướng vào mặt phẳng
                      </button>
                      <button
                        onClick={() => setFieldDirection('out_of_screen')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          fieldDirection === 'out_of_screen'
                            ? 'bg-slate-900 text-white'
                            : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        ⊙ Hướng ra mặt phẳng
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2. Rod Length l */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="2. Chiều dài thanh dẫn $l$ ($0{,}1\text{–}1{,}0\ \text{m}$):" />
                    </span>
                    <span className="font-mono text-sky-700">
                      {rodLengthMeters.toFixed(2)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={rodLengthMeters}
                    onChange={e => setRodLengthMeters(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>

                {/* 3. Rod Mass m */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="3. Khối lượng thanh $m$ ($0{,}05\text{–}2{,}0\ \text{kg}$):" />
                    </span>
                    <span className="font-mono text-sky-700">{rodMassKg.toFixed(2)} kg</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={2.0}
                    step={0.05}
                    value={rodMassKg}
                    onChange={e => setRodMassKg(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>

                {/* 4. Total Circuit Resistance R */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="4. Tổng điện trở mạch $R$ ($0{,}1\text{–}20\ \Omega$):" />
                    </span>
                    <span className="font-mono text-sky-700">
                      {totalResistanceOhms.toFixed(2)} Ω
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={20.0}
                    step={0.1}
                    value={totalResistanceOhms}
                    onChange={e => {
                      const val = Number(e.target.value);
                      if (val <= 0) {
                        setParamValidationWarning(
                          'Điện trở toàn mạch R phải lớn hơn 0 Ω để tránh chia cho 0.'
                        );
                        return;
                      }
                      setParamValidationWarning(null);
                      setTotalResistanceOhms(val);
                    }}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>

                {/* 5. Initial Velocity v_0 */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="5. Vận tốc ban đầu $v_0$ ($-10\text{ đến }+10\ \text{m/s}$):" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setInitialVelocityMps(0)}
                        className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold cursor-pointer"
                      >
                        v_0 = 0
                      </button>
                      <button
                        onClick={() => setInitialVelocityMps(v => -v)}
                        className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold cursor-pointer"
                      >
                        Đảo chiều ±v_0
                      </button>
                      <span className="font-mono text-sky-700">
                        {initialVelocityMps.toFixed(1)} m/s
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={-10}
                    max={10}
                    step={0.5}
                    value={initialVelocityMps}
                    onChange={e => setInitialVelocityMps(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>

                {/* 6. Inclination Angle θ */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="6. Góc nghiêng mặt ray $\theta$ ($0^\circ\text{–}60^\circ$):" />
                    </span>
                    <span className="font-mono text-sky-700">
                      {inclinationAngleDeg.toFixed(0)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={inclinationAngleDeg}
                    onChange={e => setInclinationAngleDeg(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>

                {/* 7. External Force F_ext */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="7. Ngoại lực kéo $F_{\text{ext}}$ ($-20\text{ đến }+20\ \text{N}$):" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setExternalForceNewtons(0)}
                        className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold cursor-pointer"
                      >
                        F_ext = 0
                      </button>
                      <span className="font-mono text-sky-700">
                        {externalForceNewtons.toFixed(1)} N
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={-20}
                    max={20}
                    step={0.2}
                    value={externalForceNewtons}
                    onChange={e => setExternalForceNewtons(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>

                {/* 8. Friction Coefficient μ */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                    <span>
                      <MathRenderer content="8. Hệ số ma sát trượt $\mu$ ($0\text{–}0{,}50$):" />
                    </span>
                    <span className="font-mono text-sky-700">
                      {frictionCoefficientMu.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.5}
                    step={0.01}
                    value={frictionCoefficientMu}
                    onChange={e => setFrictionCoefficientMu(Number(e.target.value))}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* =================================================================
              LIVE RESULTS PANEL — ALL 9 REQUIRED QUANTITIES + ENERGY CLOSURE (PART 7)
             ================================================================= */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-sky-600" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  <MathRenderer
                    content={`Bảng Kết quả Đo lường Tức thời tại $t = ${pt.timeSeconds.toFixed(2)}\\,\\text{s}$ (9 Đại lượng Chuẩn SI & Bảo toàn Năng lượng)`}
                  />
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  <MathRenderer
                    content={`Hằng số thời gian $\\tau = \\frac{mR}{B^2 l^2} = ${
                      Number.isFinite(simulationOutput.characteristicTimeConstantTauSeconds)
                        ? `${simulationOutput.characteristicTimeConstantTauSeconds.toFixed(3)}\\,\\text{s}`
                        : '\\infty'
                    }$`}
                  />
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <MathRenderer
                    content={`Vận tốc giới hạn $v_{\\text{terminal}} = ${
                      Number.isFinite(simulationOutput.terminalVelocityMps)
                        ? `${simulationOutput.terminalVelocityMps.toFixed(3)}\\,\\text{m/s}`
                        : '\\infty'
                    }$`}
                  />
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* 1. Velocity */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500">
                  1. Vận tốc tức thời $v(t)$
                </div>
                <div className="text-lg font-extrabold text-slate-900 font-mono mt-0.5">
                  {pt.velocityMps.toFixed(3)} m/s
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  <MathRenderer content={`Vị trí $x(t) = ${pt.positionMeters.toFixed(3)}\\,\\text{m}$`} />
                </div>
              </div>

              {/* 2. Acceleration */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500">
                  2. Gia tốc tức thời $a(t)$
                </div>
                <div className="text-lg font-extrabold text-slate-900 font-mono mt-0.5">
                  {pt.accelerationMps2.toFixed(3)} m/s²
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  <MathRenderer content={`Hợp lực $F_{\\text{net}} = ${pt.netForceNewtons.toFixed(3)}\\,\\text{N}$`} />
                </div>
              </div>

              {/* 3. Induced EMF */}
              <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
                <div className="text-[11px] font-bold text-sky-800">
                  3. Suất điện động cảm ứng $|\varepsilon| = B l |v|$
                </div>
                <div className="text-lg font-extrabold text-sky-950 font-mono mt-0.5">
                  {pt.inducedEmfMagnitudeVolts.toFixed(3)} V
                </div>
                <div className="text-[11px] text-sky-700 mt-0.5">
                  <MathRenderer content={`Có dấu: $\\varepsilon = ${pt.signedInducedEmfVolts.toFixed(3)}\\,\\text{V}$`} />
                </div>
              </div>

              {/* 4. Induced Current */}
              <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
                <div className="text-[11px] font-bold text-sky-800">
                  <MathRenderer content="4. Cường độ dòng điện cảm ứng $I = \frac{|\varepsilon|}{R}$" />
                </div>
                <div className="text-lg font-extrabold text-sky-950 font-mono mt-0.5">
                  {pt.inducedCurrentMagnitudeAmps.toFixed(3)} A
                </div>
                <div className="text-[11px] text-sky-700 mt-0.5">
                  Chiều qua thanh: {pt.rodCurrentDirection === 'none' ? 'I = 0' : pt.rodCurrentDirection === 'N_to_M' ? 'N → M (Ngược KĐH)' : 'M → N (Cùng KĐH)'}
                </div>
              </div>

              {/* 5. Magnetic Force */}
              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
                <div className="text-[11px] font-bold text-rose-800">
                  <MathRenderer content="5. Lực từ hãm $F_B = -\frac{B^2 l^2}{R} v$" />
                </div>
                <div className="text-lg font-extrabold text-rose-950 font-mono mt-0.5">
                  {pt.signedMagneticForceNewtons.toFixed(3)} N
                </div>
                <div className="text-[11px] text-rose-700 mt-0.5">
                  <MathRenderer content={`Độ lớn $|F_B| = ${pt.magneticForceMagnitudeNewtons.toFixed(3)}\\,\\text{N}$`} />
                </div>
              </div>

              {/* 6. External Force & Gravity Component */}
              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                <div className="text-[11px] font-bold text-indigo-800">
                  <MathRenderer content="6. Ngoại lực $F_{\text{ext}}$ & Trọng lực $mg\sin\theta$" />
                </div>
                <div className="text-lg font-extrabold text-indigo-950 font-mono mt-0.5">
                  {pt.externalForceNewtons.toFixed(3)} N
                </div>
                <div className="text-[11px] text-indigo-700 mt-0.5">
                  <MathRenderer content={`Thành phần dốc $mg\\sin\\theta = ${pt.gravityAlongRailsNewtons.toFixed(3)}\\,\\text{N}$`} />
                </div>
              </div>

              {/* 7. Friction Force */}
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                <div className="text-[11px] font-bold text-amber-800">
                  <MathRenderer content="7. Lực ma sát $F_{\text{ms}}(v)$" />
                </div>
                <div className="text-lg font-extrabold text-amber-950 font-mono mt-0.5">
                  {pt.signedFrictionForceNewtons.toFixed(3)} N
                </div>
                <div className="text-[11px] text-amber-700 mt-0.5">
                  <MathRenderer content={`Ngưỡng $\\mu mg\\cos\\theta = ${simulationOutput.maxFrictionForceMagnitudeNewtons.toFixed(3)}\\,\\text{N}$`} />
                </div>
              </div>

              {/* 8. Joule Heating Power */}
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-800">
                  <MathRenderer content="8. Công suất tỏa nhiệt $P_{\text{Joule}} = I^2 R$" />
                </div>
                <div className="text-lg font-extrabold text-emerald-950 font-mono mt-0.5">
                  {pt.jouleHeatingPowerWatts.toFixed(3)} W
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  <MathRenderer content={`Công suất lực từ $|F_B \\cdot v| = ${pt.jouleHeatingPowerWatts.toFixed(3)}\\,\\text{W}$`} />
                </div>
              </div>

              {/* 9. Accumulated Joule Heat */}
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-800">
                  <MathRenderer content="9. Nhiệt lượng Joule tích lũy $Q_{\text{Joule}}(t)$" />
                </div>
                <div className="text-lg font-extrabold text-emerald-950 font-mono mt-0.5">
                  {pt.accumulatedJouleHeatJoules.toFixed(3)} J
                </div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  <MathRenderer content={`Nhiệt ma sát $Q_{\\text{ms}}(t) = ${pt.accumulatedFrictionHeatJoules.toFixed(3)}\\,\\text{J}$`} />
                </div>
              </div>
            </div>

            {/* Energy Conservation Verification Strip */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-extrabold text-emerald-400">
                  Kiểm chứng Định luật Bảo toàn & Chuyển hóa Năng lượng tại t = {pt.timeSeconds.toFixed(2)} s:
                </div>
                <div className="text-slate-300">
                  <MathRenderer
                    content={`Động năng $E_k(t) = ${pt.kineticEnergyJoules.toFixed(3)}\\,\\text{J}$ • Độ biến thiên thế năng $\\Delta E_p = ${pt.potentialEnergyChangeJoules.toFixed(3)}\\,\\text{J}$ • Công ngoại lực $W_{\\text{ext}} = ${pt.workByExternalForceJoules.toFixed(3)}\\,\\text{J}$`}
                  />
                </div>
              </div>
              <div className="font-mono font-bold px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-sky-300 shrink-0">
                Sai số khép kín năng lượng: |ΔE| = {Math.abs(pt.energyBalanceResidualJoules).toExponential(2)} J
              </div>
            </div>
          </div>

          {/* =================================================================
              6 SYNCHRONIZED REAL-TIME GRAPHS (PART 8)
             ================================================================= */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  6 Đồ thị Động lực học – Điện từ – Nhiệt lượng Đồng bộ Thời gian thực
                </h3>
                <p className="text-xs text-slate-500">
                  <MathRenderer
                    content={`Đường chuẩn thẳng đứng màu đỏ đánh dấu thời điểm khảo sát hiện tại $t = ${pt.timeSeconds.toFixed(2)}\\,\\text{s}$.`}
                  />
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {/* Graph 1: Velocity vs Time v(t) */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    <MathRenderer content="1. Đồ thị Vận tốc $v(t)$ ($\text{m/s}$)" />
                  </span>
                  <span className="font-mono text-emerald-700">
                    {pt.velocityMps.toFixed(2)} m/s
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simulationOutput.trajectory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="timeSeconds"
                        tick={{ fontSize: 10 }}
                        label={{ value: 't (s)', position: 'insideBottomRight', offset: -4, fontSize: 10 }}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        label={{ value: 'v (m/s)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [`${Number(val).toFixed(3)} m/s`, 'v(t)']}
                        labelFormatter={l => `t = ${Number(l).toFixed(2)} s`}
                      />
                      <ReferenceLine x={pt.timeSeconds} stroke="#ef4444" strokeDasharray="3 3" />
                      <Line
                        type="monotone"
                        dataKey="velocityMps"
                        stroke="#10b981"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 2: Acceleration vs Time a(t) */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    <MathRenderer content="2. Đồ thị Gia tốc $a(t)$ ($\text{m/s}^2$)" />
                  </span>
                  <span className="font-mono text-amber-700">
                    {pt.accelerationMps2.toFixed(2)} m/s²
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simulationOutput.trajectory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="timeSeconds"
                        tick={{ fontSize: 10 }}
                        label={{ value: 't (s)', position: 'insideBottomRight', offset: -4, fontSize: 10 }}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        label={{ value: 'a (m/s²)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [`${Number(val).toFixed(3)} m/s²`, 'a(t)']}
                        labelFormatter={l => `t = ${Number(l).toFixed(2)} s`}
                      />
                      <ReferenceLine x={pt.timeSeconds} stroke="#ef4444" strokeDasharray="3 3" />
                      <Line
                        type="monotone"
                        dataKey="accelerationMps2"
                        stroke="#f59e0b"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 3: Induced Current vs Time I(t) */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    <MathRenderer content="3. Dòng điện cảm ứng $I(t)$ ($\text{A}$)" />
                  </span>
                  <span className="font-mono text-sky-700">
                    {pt.inducedCurrentMagnitudeAmps.toFixed(2)} A
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simulationOutput.trajectory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="timeSeconds"
                        tick={{ fontSize: 10 }}
                        label={{ value: 't (s)', position: 'insideBottomRight', offset: -4, fontSize: 10 }}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        label={{ value: 'I (A)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [`${Number(val).toFixed(3)} A`, 'I(t)']}
                        labelFormatter={l => `t = ${Number(l).toFixed(2)} s`}
                      />
                      <ReferenceLine x={pt.timeSeconds} stroke="#ef4444" strokeDasharray="3 3" />
                      <Line
                        type="monotone"
                        dataKey="inducedCurrentMagnitudeAmps"
                        stroke="#0284c7"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 4: Induced EMF vs Time |ε(t)| */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    <MathRenderer content="4. Suất điện động $|\varepsilon(t)|$ ($\text{V}$)" />
                  </span>
                  <span className="font-mono text-indigo-700">
                    {pt.inducedEmfMagnitudeVolts.toFixed(2)} V
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simulationOutput.trajectory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="timeSeconds"
                        tick={{ fontSize: 10 }}
                        label={{ value: 't (s)', position: 'insideBottomRight', offset: -4, fontSize: 10 }}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        label={{ value: '|ε| (V)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [`${Number(val).toFixed(3)} V`, '|ε(t)|']}
                        labelFormatter={l => `t = ${Number(l).toFixed(2)} s`}
                      />
                      <ReferenceLine x={pt.timeSeconds} stroke="#ef4444" strokeDasharray="3 3" />
                      <Line
                        type="monotone"
                        dataKey="inducedEmfMagnitudeVolts"
                        stroke="#6366f1"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 5: Magnetic Force vs Time F_B(t) */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    <MathRenderer content="5. Lực từ hãm $F_B(t)$ ($\text{N}$)" />
                  </span>
                  <span className="font-mono text-rose-700">
                    {pt.signedMagneticForceNewtons.toFixed(2)} N
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simulationOutput.trajectory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="timeSeconds"
                        tick={{ fontSize: 10 }}
                        label={{ value: 't (s)', position: 'insideBottomRight', offset: -4, fontSize: 10 }}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        label={{ value: 'F_B (N)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [`${Number(val).toFixed(3)} N`, 'F_B(t)']}
                        labelFormatter={l => `t = ${Number(l).toFixed(2)} s`}
                      />
                      <ReferenceLine x={pt.timeSeconds} stroke="#ef4444" strokeDasharray="3 3" />
                      <Line
                        type="monotone"
                        dataKey="signedMagneticForceNewtons"
                        stroke="#f43f5e"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 6: Joule Heating Power vs Time P_Joule(t) */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>
                    <MathRenderer content="6. Công suất nhiệt $P_{\text{Joule}}(t)$ ($\text{W}$)" />
                  </span>
                  <span className="font-mono text-purple-700">
                    {pt.jouleHeatingPowerWatts.toFixed(2)} W
                  </span>
                </div>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simulationOutput.trajectory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        dataKey="timeSeconds"
                        tick={{ fontSize: 10 }}
                        label={{ value: 't (s)', position: 'insideBottomRight', offset: -4, fontSize: 10 }}
                      />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        label={{ value: 'P (W)', angle: -90, position: 'insideLeft', fontSize: 10 }}
                      />
                      <Tooltip
                        formatter={(val: unknown) => [`${Number(val).toFixed(3)} W`, 'P_Joule(t)']}
                        labelFormatter={l => `t = ${Number(l).toFixed(2)} s`}
                      />
                      <ReferenceLine x={pt.timeSeconds} stroke="#ef4444" strokeDasharray="3 3" />
                      <Line
                        type="monotone"
                        dataKey="jouleHeatingPowerWatts"
                        stroke="#9333ea"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: 10 EXAM PROBLEM VARIATIONS (PART 9)
         ===================================================================== */}
      {activeWorkspaceTab === 'variations' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Hệ thống 10 Dạng bài Toán Biến thiên Trọng tâm (THPTQG Exam Variations)
                </h3>
                <p className="text-xs text-slate-600">
                  Mọi đáp số dưới đây được tính toán trực tiếp từ bộ giải vật lý `calculateSlidingRodInductionProblem`. Nhấn &ldquo;Nạp thông số vào Mô phỏng&rdquo; để kiểm chứng trực quan trên bàn thí nghiệm.
                </p>
              </div>
            </div>

            {/* 10 Variation Selector Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {problemVariations.map(v => {
                const isSel = v.variationNumber === selectedVariationNumber;
                return (
                  <button
                    key={v.id}
                    onClick={() => setSelectedVariationNumber(v.variationNumber)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      isSel
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <div className="text-[11px] font-mono font-bold opacity-80">
                      Dạng #{v.variationNumber}/10
                    </div>
                    <div className="text-xs font-extrabold line-clamp-1 mt-0.5">
                      {v.titleVi.replace(/^Dạng \d+:\s*/, '')}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Selected Variation Spotlight Card */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded bg-sky-600 text-white text-xs font-bold">
                      Dạng bài {activeVariation.variationNumber}/10
                    </span>
                    <span className="px-2.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                      {activeVariation.categoryBadgeVi}
                    </span>
                  </div>
                  <h4 className="text-base sm:text-lg font-extrabold text-slate-900">
                    {activeVariation.titleVi}
                  </h4>
                </div>

                <button
                  onClick={() =>
                    handleLoadPresetIntoSimulation(activeVariation.presetInput)
                  }
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold transition cursor-pointer inline-flex items-center gap-2 shrink-0 shadow-xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Nạp thông số vào Mô phỏng tương tác</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Đề bài chuẩn THPTQG:
                </div>
                <p className="text-sm text-slate-800 leading-relaxed font-medium">
                  {activeVariation.problemStatementVi}
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  {activeVariation.givenParametersSummaryVi.map((paramText, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold"
                    >
                      {paramText}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-sky-800">
                    Công thức vật lý & Thay số chuẩn SI:
                  </div>
                  <div className="text-sm text-slate-900 py-1">
                    <MathRenderer content={`$$${activeVariation.formulaLatex}$$`} block />
                  </div>
                  <div className="text-xs text-slate-700 border-t border-slate-100 pt-2">
                    <MathRenderer content={`$$${activeVariation.substitutionLatex}$$`} block />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col justify-between space-y-3">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-emerald-800">
                      Kết quả chính xác từ Bộ giải (Solver Verified):
                    </div>
                    <div className="text-xl font-extrabold text-emerald-950 font-mono">
                      {activeVariation.formattedAnswerVi}
                    </div>
                  </div>
                  <div className="text-xs text-slate-700 leading-relaxed border-t border-emerald-200/70 pt-2">
                    <span className="font-bold text-emerald-900">Bản chất vật lý: </span>
                    {activeVariation.physicalExplanationVi}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: THPTQG EXAM PRACTICE MODES A, B, C (PART 10)
         ===================================================================== */}
      {activeWorkspaceTab === 'practice' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Phòng Luyện Đề Chuẩn Cấu Trúc Thi Tốt Nghiệp THPT (3 Định dạng Đề thi)
                </h3>
                <p className="text-xs text-slate-600">
                  Luyện tập đầy đủ 3 phần trong đề thi Vật lí THPTQG: Phần I (Trắc nghiệm 4 phương án), Phần II (Trắc nghiệm Đúng/Sai 4 mệnh đề độc lập), Phần III (Trả lời ngắn điền số).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {[
                  {
                    id: 'modeA' as const,
                    label: 'Phần I: Trắc nghiệm 4 lựa chọn (Mode A)',
                  },
                  {
                    id: 'modeB' as const,
                    label: 'Phần II: Đúng / Sai 4 mệnh đề (Mode B)',
                  },
                  {
                    id: 'modeC' as const,
                    label: 'Phần III: Trả lời ngắn tính toán (Mode C)',
                  },
                ].map(m => (
                  <button
                    key={m.id}
                    onClick={() => setPracticeMode(m.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      practiceMode === m.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* MODE A: MULTIPLE CHOICE (4 OPTIONS) */}
            {practiceMode === 'modeA' && (
              <div className="space-y-4">
                {practiceQuestions.modeA.map(q => {
                  const chosen = mcqSelections[q.id];
                  const isCorrect = chosen === q.correctOptionId;
                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-xs mr-2">
                            Câu {q.questionNumber}
                          </span>
                          <MathRenderer content={q.promptVi} />
                        </div>
                        <button
                          onClick={() =>
                            handleLoadPresetIntoSimulation(q.linkedPresetInput)
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-slate-200 text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Mô phỏng câu này
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {q.options.map(opt => {
                          const isOptSelected = chosen === opt.id;
                          const isOptRight = opt.id === q.correctOptionId;
                          let cls =
                            'bg-white text-slate-800 border-slate-200 hover:border-sky-400';
                          if (chosen) {
                            if (isOptRight) {
                              cls =
                                'bg-emerald-50 text-emerald-900 border-emerald-400 font-bold';
                            } else if (isOptSelected) {
                              cls = 'bg-rose-50 text-rose-900 border-rose-400';
                            }
                          }
                          return (
                            <button
                              key={opt.id}
                              onClick={() =>
                                setMcqSelections(prev => ({
                                  ...prev,
                                  [q.id]: opt.id,
                                }))
                              }
                              className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer flex items-center gap-2.5 ${cls}`}
                            >
                              <span className="w-6 h-6 rounded-full bg-slate-100 border border-slate-300 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                                {opt.id}
                              </span>
                              <span>
                                <MathRenderer content={opt.textVi} />
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {chosen && (
                        <div
                          className={`p-3 rounded-xl border text-xs space-y-1 ${
                            isCorrect
                              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                              : 'bg-rose-50/90 border-rose-200 text-rose-950'
                          }`}
                        >
                          <div className="font-extrabold flex items-center gap-1.5">
                            {isCorrect ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>Chính xác! Đáp án đúng là {q.correctOptionId}.</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4 text-rose-600" />
                                <span>
                                  Chưa chính xác. Đáp án đúng là {q.correctOptionId}.
                                </span>
                              </>
                            )}
                          </div>
                          <div>
                            <MathRenderer content={q.explanationVi} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* MODE B: TRUE / FALSE (4 INDEPENDENT STATEMENTS PER QUESTION) */}
            {practiceMode === 'modeB' && (
              <div className="space-y-5">
                {practiceQuestions.modeB.map(q => {
                  const userMap = tfSelections[q.id] ?? {};
                  return (
                    <div
                      key={q.id}
                      className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-3">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                          <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white font-mono text-xs mr-2">
                            Câu Đúng/Sai #{q.questionNumber}
                          </span>
                          <MathRenderer content={q.stemVi} />
                        </div>
                        <button
                          onClick={() =>
                            handleLoadPresetIntoSimulation(q.linkedPresetInput)
                          }
                          className="px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-slate-200 text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Nạp vào Mô phỏng
                        </button>
                      </div>

                      <div className="space-y-3">
                        {q.statements.map(st => {
                          const userVal = userMap[st.statementId];
                          const hasAnswered = userVal !== undefined;
                          const isStmtCorrect = hasAnswered && userVal === st.isTrue;

                          return (
                            <div
                              key={st.statementId}
                              className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2"
                            >
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                <div className="text-xs text-slate-800 leading-relaxed">
                                  <span className="font-mono font-extrabold text-slate-900 mr-1.5">
                                    {st.statementId})
                                  </span>
                                  <MathRenderer content={st.textVi} />
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    onClick={() =>
                                      setTfSelections(prev => ({
                                        ...prev,
                                        [q.id]: {
                                          ...(prev[q.id] ?? {}),
                                          [st.statementId]: true,
                                        },
                                      }))
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                                      userVal === true
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50'
                                    }`}
                                  >
                                    Đúng
                                  </button>
                                  <button
                                    onClick={() =>
                                      setTfSelections(prev => ({
                                        ...prev,
                                        [q.id]: {
                                          ...(prev[q.id] ?? {}),
                                          [st.statementId]: false,
                                        },
                                      }))
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                                      userVal === false
                                        ? 'bg-rose-600 text-white border-rose-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-rose-50'
                                    }`}
                                  >
                                    Sai
                                  </button>
                                </div>
                              </div>

                              {hasAnswered && (
                                <div
                                  className={`p-2.5 rounded-lg text-xs border ${
                                    isStmtCorrect
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                      : 'bg-rose-50 border-rose-200 text-rose-950'
                                  }`}
                                >
                                  <span className="font-extrabold mr-1.5">
                                    {isStmtCorrect
                                      ? '✓ Chính xác!'
                                      : `✗ Chưa đúng (Đáp án chuẩn: ${st.isTrue ? 'Đúng' : 'Sai'}):`}
                                  </span>
                                  <MathRenderer content={st.explanationVi} />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* MODE C: SHORT NUMERICAL ANSWER */}
            {practiceMode === 'modeC' && (
              <div className="space-y-4">
                {practiceQuestions.modeC.map(q => {
                  const rawInput = shortAnswerInputs[q.id] ?? '';
                  const isSubmitted = shortAnswerSubmitted[q.id] ?? false;
                  const validation = validateSlidingRodShortAnswer(
                    rawInput,
                    q.expectedValue,
                    q.tolerance
                  );

                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-xs mr-2">
                            Câu trả lời ngắn #{q.questionNumber}
                          </span>
                          <MathRenderer content={q.promptVi} />
                        </div>
                        <button
                          onClick={() =>
                            handleLoadPresetIntoSimulation(q.linkedPresetInput)
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-slate-200 text-[11px] font-bold shrink-0 cursor-pointer"
                        >
                          Mô phỏng câu này
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="text"
                          value={rawInput}
                          onChange={e => {
                            setShortAnswerInputs(prev => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }));
                            setShortAnswerSubmitted(prev => ({
                              ...prev,
                              [q.id]: false,
                            }));
                          }}
                          placeholder={`Nhập số (VD: ${q.expectedValue.toFixed(2)} hoặc ký hiệu khoa học)...`}
                          className="w-64 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-sky-500"
                        />
                        <span className="text-xs font-mono font-bold text-slate-600 bg-slate-200/80 px-2.5 py-2 rounded-xl">
                          Đơn vị: {q.unit} (Dung sai ±{q.tolerance})
                        </span>
                        <button
                          onClick={() =>
                            setShortAnswerSubmitted(prev => ({
                              ...prev,
                              [q.id]: true,
                            }))
                          }
                          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold transition cursor-pointer"
                        >
                          Kiểm tra đáp số
                        </button>
                      </div>

                      {isSubmitted && (
                        <div
                          className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                            validation.isCorrect
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                              : 'bg-rose-50 border-rose-200 text-rose-950'
                          }`}
                        >
                          <div className="font-extrabold">
                            {!validation.isValidNumber
                              ? 'Vui lòng nhập một giá trị số hợp lệ (hỗ trợ dấu chấm, dấu phẩy hoặc ký hiệu 1.2e-2).'
                              : validation.isCorrect
                                ? `✓ Chính xác! Bạn đã nhập ${validation.parsedValue} ${q.unit} (Đáp số chuẩn: ${q.expectedValue.toFixed(2)} ${q.unit}).`
                                : `✗ Chưa chính xác. Bạn đã nhập ${validation.parsedValue} ${q.unit} (Đáp số chuẩn: ${q.expectedValue.toFixed(2)} ${q.unit}).`}
                          </div>
                          <div>
                            <MathRenderer content={q.explanationVi} />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: 8-STEP GUIDED PROBLEM-SOLVING WORKFLOW & COMMON MISTAKES (PART 11)
         ===================================================================== */}
      {activeWorkspaceTab === 'solutions' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  <MathRenderer
                    content={`Quy trình Giải bài toán 8 Bước Chuẩn Phương pháp luận Vật lý (Tại $t = ${guidedSolution.evaluatedTimeSeconds.toFixed(2)}\\,\\text{s}$)`}
                  />
                </h3>
                <p className="text-xs text-slate-600">
                  Lời giải tự động đồng bộ 100% với bộ thông số hiện tại trong tab Mô phỏng tương tác. Mở dần từng bước để tự rèn luyện tư duy trước khi xem kết quả cuối cùng.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() =>
                    setRevealedStepCount(c =>
                      Math.min(guidedSolution.steps.length, c + 1)
                    )
                  }
                  disabled={revealedStepCount >= guidedSolution.steps.length}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold transition cursor-pointer"
                >
                  Mở bước tiếp theo ({revealedStepCount}/{guidedSolution.steps.length})
                </button>
                <button
                  onClick={() => setRevealedStepCount(guidedSolution.steps.length)}
                  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                >
                  Hiển thị đủ 8 bước
                </button>
                <button
                  onClick={() => setRevealedStepCount(1)}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  Thu gọn về Bước 1
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {guidedSolution.steps.slice(0, revealedStepCount).map(st => (
                <div
                  key={st.stepNumber}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                    {st.titleVi}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {st.contentVi}
                  </p>
                  {st.formulaLatex && (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs">
                      <MathRenderer content={`$$${st.formulaLatex}$$`} block />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Common Mistakes Panel */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Các Sai lầm & Bẫy Tư duy Thường gặp trong Phòng thi THPTQG
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {guidedSolution.commonMistakes.map(cm => (
                <div
                  key={cm.id}
                  className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 space-y-2"
                >
                  <div className="text-xs sm:text-sm font-extrabold text-amber-950">
                    ⚠️ {cm.mistakeTitleVi}
                  </div>
                  <div className="text-xs text-rose-900 leading-relaxed">
                    <span className="font-bold">Nguyên nhân sai: </span>
                    {cm.whyWrongVi}
                  </div>
                  <div className="text-xs text-emerald-900 leading-relaxed pt-1 border-t border-amber-200/70">
                    <span className="font-bold">Nguyên tắc chuẩn: </span>
                    {cm.correctPrincipleVi}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
