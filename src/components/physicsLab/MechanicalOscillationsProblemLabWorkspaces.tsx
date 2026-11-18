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
  FastForward,
  Gauge,
  HelpCircle,
  Layers,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Target,
  TrendingUp,
  Waves,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MathRenderer, enhanceMathTree } from '../common/MathRenderer';
import {
  DampedForcedExcitationMode,
  MechanicalOscillationModuleId,
  SHMInitialConditionMode,
  SpringOrientationMode,
  generateMechanicalOscillationGuidedSolution,
  generateMechanicalOscillationPracticeQuestions,
  solveProblemDampedForcedOscillations,
  solveProblemMechanicalResonance,
  solveProblemSimpleHarmonicMotion,
  solveProblemSimplePendulum,
  validateMechanicalOscillationShortAnswer,
} from './physicsEngine';

export interface MechanicalOscillationsProblemLabWorkspacesProps {
  activeModuleId: MechanicalOscillationModuleId;
  onSelectModule: (moduleId: MechanicalOscillationModuleId) => void;
  onOpenCanonicalExperiment?: (experimentId: string) => void;
}

type WorkspaceTabId = 'simulation' | 'variations' | 'practice' | 'solutions';

const clampValue = (val: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, val));

const MECHANICAL_OSCILLATION_MODULES_META: readonly {
  id: MechanicalOscillationModuleId;
  code: string;
  shortTitleVi: string;
  fullTitleVi: string;
  formulaBadgeLatex: string;
  canonicalExpId: string;
  canonicalExpTitleVi: string;
}[] = [
  {
    id: 'problem_g11_simple_harmonic_motion',
    code: 'THPTQG-11.OS1',
    shortTitleVi: '01. Dao động điều hòa & Con lắc lò xo',
    fullTitleVi: 'Dao động điều hòa và con lắc lò xo (Ngang & Thẳng đứng)',
    formulaBadgeLatex:
      '\\omega = \\sqrt{\\frac{k}{m}},\\quad x = A\\cos(\\omega t + \\varphi),\\quad W = \\frac{1}{2}kA^2',
    canonicalExpId: 'exp_planned_g11_harmonic_oscillations',
    canonicalExpTitleVi: 'TN Cốt lõi #27: Dao động điều hòa',
  },
  {
    id: 'problem_g11_simple_pendulum',
    code: 'THPTQG-11.OS2',
    shortTitleVi: '02. Con lắc đơn (Góc nhỏ & Phi tuyến)',
    fullTitleVi: 'Con lắc đơn — Xấp xỉ góc nhỏ & Động lực học phi tuyến chính xác',
    formulaBadgeLatex:
      'T_0 = 2\\pi\\sqrt{\\frac{l}{g}},\\quad \\ddot{\\theta} + \\frac{g}{l}\\sin\\theta = 0,\\quad W_t = mgl(1 - \\cos\\theta)',
    canonicalExpId: 'exp_planned_g11_harmonic_oscillations',
    canonicalExpTitleVi: 'TN Cốt lõi #27: Con lắc đơn',
  },
  {
    id: 'problem_g11_damped_forced_oscillations',
    code: 'THPTQG-11.OS3',
    shortTitleVi: '03. Dao động tắt dần & Cưỡng bức',
    fullTitleVi: 'Dao động tắt dần và dao động cưỡng bức',
    formulaBadgeLatex:
      'm\\ddot{x} + b\\dot{x} + kx = F_0\\cos(\\omega_d t),\\quad \\omega_d^{(\\text{natural})} = \\sqrt{\\omega_0^2 - \\beta^2}',
    canonicalExpId: 'exp_g11_damped_forced_resonance',
    canonicalExpTitleVi: 'TN Cốt lõi #39: Tắt dần & Cưỡng bức',
  },
  {
    id: 'problem_g11_mechanical_resonance',
    code: 'THPTQG-11.OS4',
    shortTitleVi: '04. Hiện tượng cộng hưởng cơ',
    fullTitleVi: 'Hiện tượng cộng hưởng cơ học & Đường cong đáp ứng biên độ',
    formulaBadgeLatex:
      'A(\\omega) = \\frac{F_0}{\\sqrt{(k - m\\omega^2)^2 + (b\\omega)^2}},\\quad \\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2}',
    canonicalExpId: 'exp_g11_damped_forced_resonance',
    canonicalExpTitleVi: 'TN Cốt lõi #39: Cộng hưởng cơ',
  },
] as const;

interface MechanicalOscillationVariationPreset {
  id: string;
  badgeVi: string;
  titleVi: string;
  descriptionVi: string;
  formulaLatex: string;
  applyPreset: () => void;
}

export const MechanicalOscillationsProblemLabWorkspaces: React.FC<
  MechanicalOscillationsProblemLabWorkspacesProps
> = ({ activeModuleId, onSelectModule, onOpenCanonicalExperiment }) => {
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('simulation');

  // ==========================================================================
  // MODULE 1 STATE: SIMPLE HARMONIC MOTION (problem_g11_simple_harmonic_motion)
  // ==========================================================================
  const [shmOrientation, setShmOrientation] =
    useState<SpringOrientationMode>('vertical');
  const [shmInputMode, setShmInputMode] =
    useState<SHMInitialConditionMode>('amplitude_phase');
  const [shmMassKg, setShmMassKg] = useState<number>(0.4);
  const [shmStiffnessNPerM, setShmStiffnessNPerM] = useState<number>(100);
  const [shmAmplitudeCm, setShmAmplitudeCm] = useState<number>(6.0);
  const [shmInitialPhaseDeg, setShmInitialPhaseDeg] = useState<number>(0);
  const [shmInitialDispCm, setShmInitialDispCm] = useState<number>(3.0);
  const [shmInitialVelCmPerS, setShmInitialVelCmPerS] = useState<number>(60.0);
  const [shmGravityMps2, setShmGravityMps2] = useState<number>(10.0);
  const [shmTimeSec, setShmTimeSec] = useState<number>(0);
  const [shmPlaying, setShmPlaying] = useState<boolean>(false);

  // ==========================================================================
  // MODULE 2 STATE: SIMPLE PENDULUM (problem_g11_simple_pendulum)
  // ==========================================================================
  const [pendLengthM, setPendLengthM] = useState<number>(1.0);
  const [pendMassKg, setPendMassKg] = useState<number>(0.2);
  const [pendGravityMps2, setPendGravityMps2] = useState<number>(9.8);
  const [pendInitialAngleDeg, setPendInitialAngleDeg] = useState<number>(8.0);
  const [pendInitialOmegaRadPerS, setPendInitialOmegaRadPerS] =
    useState<number>(0);
  const [pendShowSmallAngleOverlay, setPendShowSmallAngleOverlay] =
    useState<boolean>(true);
  const [pendTimeSec, setPendTimeSec] = useState<number>(0);
  const [pendPlaying, setPendPlaying] = useState<boolean>(false);

  // ==========================================================================
  // MODULE 3 STATE: DAMPED & FORCED OSCILLATIONS (problem_g11_damped_forced_oscillations)
  // ==========================================================================
  const [dfExcitationMode, setDfExcitationMode] =
    useState<DampedForcedExcitationMode>('free_damped');
  const [dfMassKg, setDfMassKg] = useState<number>(1.0);
  const [dfStiffnessNPerM, setDfStiffnessNPerM] = useState<number>(100);
  const [dfDampingCoeff, setDfDampingCoeff] = useState<number>(4.0);
  const [dfInitialDispCm, setDfInitialDispCm] = useState<number>(8.0);
  const [dfInitialVelCmPerS, setDfInitialVelCmPerS] = useState<number>(0);
  const [dfDrivingForceN, setDfDrivingForceN] = useState<number>(10.0);
  const [dfDrivingOmegaRadPerS, setDfDrivingOmegaRadPerS] =
    useState<number>(8.0);
  const [dfTimeSec, setDfTimeSec] = useState<number>(0);
  const [dfPlaying, setDfPlaying] = useState<boolean>(false);

  // ==========================================================================
  // MODULE 4 STATE: MECHANICAL RESONANCE (problem_g11_mechanical_resonance)
  // ==========================================================================
  const [resMassKg, setResMassKg] = useState<number>(1.0);
  const [resStiffnessNPerM, setResStiffnessNPerM] = useState<number>(100);
  const [resDampingCoeff, setResDampingCoeff] = useState<number>(4.0);
  const [resDrivingForceN, setResDrivingForceN] = useState<number>(10.0);
  const [resDrivingOmegaRadPerS, setResDrivingOmegaRadPerS] =
    useState<number>(9.59);
  const [resSweepPlaying, setResSweepPlaying] = useState<boolean>(false);
  const [resAnimTimeSec, setResAnimTimeSec] = useState<number>(0);
  const [resOscillatorPlaying, setResOscillatorPlaying] =
    useState<boolean>(false);

  // ==========================================================================
  // PRACTICE & GUIDED SOLUTION STATE
  // ==========================================================================
  const [selectedMcAnswers, setSelectedMcAnswers] = useState<
    Record<string, 'A' | 'B' | 'C' | 'D'>
  >({});
  const [selectedTfAnswers, setSelectedTfAnswers] = useState<
    Record<string, Partial<Record<'a' | 'b' | 'c' | 'd', boolean>>>
  >({});
  const [shortAnswerInputs, setShortAnswerInputs] = useState<
    Record<string, string>
  >({});
  const [shortAnswerSubmitted, setShortAnswerSubmitted] = useState<
    Record<string, boolean>
  >({});
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
    5: true,
    6: true,
    7: true,
    8: true,
  });

  // Reset transient playback & tab state cleanly when switching modules
  useEffect(() => {
    setActiveTab('simulation');
    setShmPlaying(false);
    setPendPlaying(false);
    setDfPlaying(false);
    setResSweepPlaying(false);
    setResOscillatorPlaying(false);
    setExpandedSteps({
      1: true,
      2: true,
      3: true,
      4: true,
      5: true,
      6: true,
      7: true,
      8: true,
    });
  }, [activeModuleId]);

  // ==========================================================================
  // SYNCHRONIZED SOLVER OUTPUTS
  // ==========================================================================
  const shmOutput = useMemo(
    () =>
      solveProblemSimpleHarmonicMotion({
        orientation: shmOrientation,
        inputMode: shmInputMode,
        massKg: shmMassKg,
        springConstantNPerM: shmStiffnessNPerM,
        amplitudeCm: shmAmplitudeCm,
        initialPhaseDeg: shmInitialPhaseDeg,
        initialDisplacementCm: shmInitialDispCm,
        initialVelocityCmPerS: shmInitialVelCmPerS,
        gravityMps2: shmGravityMps2,
        evaluatedTimeSec: shmTimeSec,
      }),
    [
      shmOrientation,
      shmInputMode,
      shmMassKg,
      shmStiffnessNPerM,
      shmAmplitudeCm,
      shmInitialPhaseDeg,
      shmInitialDispCm,
      shmInitialVelCmPerS,
      shmGravityMps2,
      shmTimeSec,
    ]
  );

  const pendulumOutput = useMemo(
    () =>
      solveProblemSimplePendulum({
        lengthMeters: pendLengthM,
        massKg: pendMassKg,
        gravityMps2: pendGravityMps2,
        initialAngleDeg: pendInitialAngleDeg,
        initialAngularVelocityRadPerS: pendInitialOmegaRadPerS,
        evaluatedTimeSec: pendTimeSec,
      }),
    [
      pendLengthM,
      pendMassKg,
      pendGravityMps2,
      pendInitialAngleDeg,
      pendInitialOmegaRadPerS,
      pendTimeSec,
    ]
  );

  const dampedForcedOutput = useMemo(
    () =>
      solveProblemDampedForcedOscillations({
        excitationMode: dfExcitationMode,
        massKg: dfMassKg,
        springConstantNPerM: dfStiffnessNPerM,
        dampingCoeffNsPerM: dfDampingCoeff,
        initialDisplacementCm: dfInitialDispCm,
        initialVelocityCmPerS: dfInitialVelCmPerS,
        drivingForceAmplitudeN: dfDrivingForceN,
        drivingAngularFrequencyRadPerS: dfDrivingOmegaRadPerS,
        evaluatedTimeSec: dfTimeSec,
      }),
    [
      dfExcitationMode,
      dfMassKg,
      dfStiffnessNPerM,
      dfDampingCoeff,
      dfInitialDispCm,
      dfInitialVelCmPerS,
      dfDrivingForceN,
      dfDrivingOmegaRadPerS,
      dfTimeSec,
    ]
  );

  const resonanceOutput = useMemo(
    () =>
      solveProblemMechanicalResonance({
        massKg: resMassKg,
        springConstantNPerM: resStiffnessNPerM,
        dampingCoeffNsPerM: resDampingCoeff,
        drivingForceAmplitudeN: resDrivingForceN,
        drivingAngularFrequencyRadPerS: resDrivingOmegaRadPerS,
        evaluatedTimeSec: resAnimTimeSec,
      }),
    [
      resMassKg,
      resStiffnessNPerM,
      resDampingCoeff,
      resDrivingForceN,
      resDrivingOmegaRadPerS,
      resAnimTimeSec,
    ]
  );

  const practiceQuestionSet = useMemo(
    () => generateMechanicalOscillationPracticeQuestions(activeModuleId),
    [activeModuleId]
  );

  const guidedSolution = useMemo(
    () =>
      generateMechanicalOscillationGuidedSolution(activeModuleId, {
        shmOutput,
        pendulumOutput,
        dampedForcedOutput,
        resonanceOutput,
      }),
    [
      activeModuleId,
      shmOutput,
      pendulumOutput,
      dampedForcedOutput,
      resonanceOutput,
    ]
  );

  // ==========================================================================
  // ANIMATION LOOPS (requestAnimationFrame with proper cleanup)
  // ==========================================================================
  const animFrameRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);

  useEffect(() => {
    const isAnyPlaying =
      (activeModuleId === 'problem_g11_simple_harmonic_motion' && shmPlaying) ||
      (activeModuleId === 'problem_g11_simple_pendulum' && pendPlaying) ||
      (activeModuleId === 'problem_g11_damped_forced_oscillations' &&
        dfPlaying) ||
      (activeModuleId === 'problem_g11_mechanical_resonance' &&
        (resSweepPlaying || resOscillatorPlaying));

    if (!isAnyPlaying) {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      lastTimestampRef.current = null;
      return;
    }

    const maxShmT = Number((2 * shmOutput.periodSeconds).toFixed(3));
    const maxPendT = Number(
      (2 * pendulumOutput.exactNonlinearPeriodSeconds).toFixed(3)
    );
    const maxDfT =
      dampedForcedOutput.trajectory[dampedForcedOutput.trajectory.length - 1]
        ?.timeSec ?? 6;
    const maxResOmega = Number(
      (2.1 * resonanceOutput.naturalAngularFrequencyRadPerS).toFixed(2)
    );
    const minResOmega = Number(
      (0.1 * resonanceOutput.naturalAngularFrequencyRadPerS).toFixed(2)
    );

    const step = (timestamp: number) => {
      if (lastTimestampRef.current === null) {
        lastTimestampRef.current = timestamp;
      }
      const dtSec = Math.min(0.05, (timestamp - lastTimestampRef.current) / 1000);
      lastTimestampRef.current = timestamp;

      if (
        activeModuleId === 'problem_g11_simple_harmonic_motion' &&
        shmPlaying
      ) {
        setShmTimeSec(prev => {
          const next = prev + dtSec * 0.65;
          return next > maxShmT ? 0 : Number(next.toFixed(4));
        });
      } else if (
        activeModuleId === 'problem_g11_simple_pendulum' &&
        pendPlaying
      ) {
        setPendTimeSec(prev => {
          const next = prev + dtSec * 0.8;
          return next > maxPendT ? 0 : Number(next.toFixed(4));
        });
      } else if (
        activeModuleId === 'problem_g11_damped_forced_oscillations' &&
        dfPlaying
      ) {
        setDfTimeSec(prev => {
          const next = prev + dtSec * 0.85;
          return next > maxDfT ? 0 : Number(next.toFixed(3));
        });
      } else if (activeModuleId === 'problem_g11_mechanical_resonance') {
        if (resSweepPlaying) {
          setResDrivingOmegaRadPerS(prev => {
            const next =
              prev +
              dtSec * 0.35 * resonanceOutput.naturalAngularFrequencyRadPerS;
            return next > maxResOmega
              ? minResOmega
              : Number(next.toFixed(2));
          });
        }
        if (resOscillatorPlaying) {
          setResAnimTimeSec(prev => Number(((prev + dtSec) % 20).toFixed(3)));
        }
      }

      animFrameRef.current = requestAnimationFrame(step);
    };

    animFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      lastTimestampRef.current = null;
    };
  }, [
    activeModuleId,
    shmPlaying,
    pendPlaying,
    dfPlaying,
    resSweepPlaying,
    resOscillatorPlaying,
    shmOutput.periodSeconds,
    pendulumOutput.exactNonlinearPeriodSeconds,
    dampedForcedOutput.trajectory,
    resonanceOutput.naturalAngularFrequencyRadPerS,
  ]);

  // ==========================================================================
  // 16 MODULE-SPECIFIC VARIATION PRESETS (4 PER MODULE)
  // ==========================================================================
  const moduleVariations: MechanicalOscillationVariationPreset[] = useMemo(() => {
    if (activeModuleId === 'problem_g11_simple_harmonic_motion') {
      return [
        {
          id: 'var_shm_1_horizontal_standard',
          badgeVi: 'Biến thể 01 • Con lắc lò xo nằm ngang chuẩn',
          titleVi:
            'Con lắc lò xo nằm ngang không ma sát: Kéo vật ra biên dương rồi thả nhẹ',
          descriptionVi:
            'Thiết lập m = 0,4 kg, k = 40 N/m (ω = 10 rad/s), A = 8 cm, φ = 0°. Khảo sát sự lệch pha giữa x(t), v(t), a(t) và sự bảo toàn cơ năng W = 0,128 J.',
          formulaLatex:
            '\\omega = \\sqrt{\\frac{k}{m}} = 10\\,\\text{rad/s},\\quad x = 8\\cos(10t)\\,\\text{(cm)},\\quad F_{\\text{đh}} = F_{\\text{kv}} = -kx',
          applyPreset: () => {
            setShmPlaying(false);
            setShmOrientation('horizontal');
            setShmInputMode('amplitude_phase');
            setShmMassKg(0.4);
            setShmStiffnessNPerM(40);
            setShmAmplitudeCm(8.0);
            setShmInitialPhaseDeg(0);
            setShmTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_shm_2_vertical_compression',
          badgeVi: 'Biến thể 02 • Lò xo thẳng đứng có nén – giãn (A > Δl_0)',
          titleVi:
            'Con lắc lò xo treo thẳng đứng có A = 6 cm > Δl_0 = 4 cm (F_đh,min = 0 N)',
          descriptionVi:
            'Thiết lập m = 0,4 kg, k = 100 N/m, g = 10 m/s² => Δl_0 = 4 cm, biên độ A = 6 cm > Δl_0. Trong mỗi chu kỳ lò xo bị nén trong khoảng thời gian t_nén = T/3 và giãn trong 2T/3.',
          formulaLatex:
            '\\Delta l_0 = \\frac{mg}{k} = 4\\,\\text{cm} < A = 6\\,\\text{cm} \\implies F_{\\text{đh,max}} = 10\\,\\text{N},\\quad F_{\\text{đh,min}} = 0\\,\\text{N}',
          applyPreset: () => {
            setShmPlaying(false);
            setShmOrientation('vertical');
            setShmInputMode('amplitude_phase');
            setShmMassKg(0.4);
            setShmStiffnessNPerM(100);
            setShmGravityMps2(10.0);
            setShmAmplitudeCm(6.0);
            setShmInitialPhaseDeg(0);
            setShmTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_shm_3_vertical_always_stretched',
          badgeVi: 'Biến thể 03 • Lò xo thẳng đứng luôn giãn (A < Δl_0)',
          titleVi:
            'Con lắc lò xo thẳng đứng biên độ nhỏ A = 2,5 cm < Δl_0 = 4 cm',
          descriptionVi:
            'Khi A < Δl_0, lò xo luôn ở trạng thái giãn trong suốt quá trình dao động (t_nén = 0). Độ lớn lực đàn hồi cực tiểu khác 0: F_đh,min = k(Δl_0 - A) = 1,5 N.',
          formulaLatex:
            'A = 2{,}5\\,\\text{cm} < \\Delta l_0 = 4\\,\\text{cm} \\implies F_{\\text{đh,min}} = k(\\Delta l_0 - A) = 1{,}5\\,\\text{N}',
          applyPreset: () => {
            setShmPlaying(false);
            setShmOrientation('vertical');
            setShmInputMode('amplitude_phase');
            setShmMassKg(0.4);
            setShmStiffnessNPerM(100);
            setShmGravityMps2(10.0);
            setShmAmplitudeCm(2.5);
            setShmInitialPhaseDeg(0);
            setShmTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_shm_4_initial_state_x0_v0',
          badgeVi: 'Biến thể 04 • Bài toán điều kiện đầu (x_0, v_0)',
          titleVi:
            'Kích thích dao động bằng cách kéo tới x_0 = 3 cm rồi truyền vận tốc v_0 = 80 cm/s',
          descriptionVi:
            'Chuyển sang chế độ nhập (x_0, v_0) với m = 0,2 kg, k = 80 N/m (ω = 20 rad/s). Hệ tự động giải hệ thức độc lập thời gian A = √(x_0² + (v_0/ω)²) = 5 cm và φ ≈ -53,13°.',
          formulaLatex:
            'A = \\sqrt{x_0^2 + \\left(\\frac{v_0}{\\omega}\\right)^2} = \\sqrt{3^2 + 4^2} = 5\\,\\text{cm},\\quad \\varphi = -\\arccos(0{,}6)',
          applyPreset: () => {
            setShmPlaying(false);
            setShmOrientation('horizontal');
            setShmInputMode('initial_state');
            setShmMassKg(0.2);
            setShmStiffnessNPerM(80);
            setShmInitialDispCm(3.0);
            setShmInitialVelCmPerS(80.0);
            setShmTimeSec(0);
            setActiveTab('simulation');
          },
        },
      ];
    }

    if (activeModuleId === 'problem_g11_simple_pendulum') {
      return [
        {
          id: 'var_pend_1_small_angle_standard',
          badgeVi: 'Biến thể 01 • Dao động điều hòa góc nhỏ (θ_0 ≤ 10°)',
          titleVi:
            'Con lắc đơn chuẩn l = 1,0 m, g = 9,8 m/s², biên độ góc nhỏ θ_0 = 8°',
          descriptionVi:
            'Trong miền góc nhỏ θ_0 = 8° ≤ 10°, xấp xỉ sin θ ≈ θ cho nghiệm trùng khít với nghiệm phi tuyến RK4 (sai số chu kỳ chỉ +0,12%).',
          formulaLatex:
            'T_0 = 2\\pi\\sqrt{\\frac{l}{g}} \\approx 2{,}0071\\,\\text{s},\\quad \\frac{T_{\\text{exact}} - T_0}{T_0} \\approx 0{,}12\\%',
          applyPreset: () => {
            setPendPlaying(false);
            setPendLengthM(1.0);
            setPendMassKg(0.2);
            setPendGravityMps2(9.8);
            setPendInitialAngleDeg(8.0);
            setPendInitialOmegaRadPerS(0);
            setPendShowSmallAngleOverlay(true);
            setPendTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_pend_2_large_angle_nonlinear',
          badgeVi: 'Biến thể 02 • Dao động phi tuyến góc lớn (θ_0 = 60°)',
          titleVi:
            'Khảo sát sự lệch pha và giãn chu kỳ ở góc lệch lớn θ_0 = 60° (l = 1,0 m, g = 10 m/s²)',
          descriptionVi:
            'Khi θ_0 = 60°, sin θ < θ làm chu kỳ thực tế T_exact tăng +7,32% so với T_0. Đồ thị hiển thị rõ sự trễ pha lũy tiến của nghiệm phi tuyến RK4 so với nghiệm góc nhỏ.',
          formulaLatex:
            '\\theta_0 = 60^\\circ \\implies T_{\\text{exact}} \\approx 1{,}0732\\,T_0,\\quad W = mgl(1 - \\cos 60^\\circ) = 0{,}5mgl',
          applyPreset: () => {
            setPendPlaying(false);
            setPendLengthM(1.0);
            setPendMassKg(0.5);
            setPendGravityMps2(10.0);
            setPendInitialAngleDeg(60.0);
            setPendInitialOmegaRadPerS(0);
            setPendShowSmallAngleOverlay(true);
            setPendTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_pend_3_seconds_pendulum',
          badgeVi: 'Biến thể 03 • Con lắc đồng hồ điểm giây (T_0 = 2,000 s)',
          titleVi:
            'Con lắc đồng hồ quả lắc có chu kỳ đúng T_0 = 2,000 s (l ≈ 0,993 m tại g = 9,8 m/s²)',
          descriptionVi:
            'Mỗi nửa chu kỳ T_0/2 = 1,000 s con lắc quét từ biên này sang biên kia để điểm đúng 1 giây trên đồng hồ cơ học.',
          formulaLatex:
            'T_0 = 2{,}000\\,\\text{s} \\implies l = \\frac{g T_0^2}{4\\pi^2} \\approx 0{,}993\\,\\text{m}',
          applyPreset: () => {
            setPendPlaying(false);
            setPendLengthM(0.993);
            setPendMassKg(0.3);
            setPendGravityMps2(9.8);
            setPendInitialAngleDeg(6.0);
            setPendInitialOmegaRadPerS(0);
            setPendShowSmallAngleOverlay(true);
            setPendTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_pend_4_lunar_gravity',
          badgeVi: 'Biến thể 04 • Con lắc đơn trên Mặt Trăng (g = 1,62 m/s²)',
          titleVi:
            'Đưa con lắc đơn l = 1,0 m lên bề mặt Mặt Trăng (g_MT = 1,62 m/s²)',
          descriptionVi:
            'Gia tốc trọng trường giảm 6 lần làm chu kỳ dao động tăng lên √(9,8/1,62) ≈ 2,46 lần (T_0 ≈ 4,936 s) và cơ năng tại cùng góc lệch giảm 6 lần.',
          formulaLatex:
            'g_{\\text{MT}} = 1{,}62\\,\\text{m/s}^2 \\implies T_0 = 2\\pi\\sqrt{\\frac{1{,}0}{1{,}62}} \\approx 4{,}936\\,\\text{s}',
          applyPreset: () => {
            setPendPlaying(false);
            setPendLengthM(1.0);
            setPendMassKg(0.2);
            setPendGravityMps2(1.62);
            setPendInitialAngleDeg(10.0);
            setPendInitialOmegaRadPerS(0);
            setPendShowSmallAngleOverlay(true);
            setPendTimeSec(0);
            setActiveTab('simulation');
          },
        },
      ];
    }

    if (activeModuleId === 'problem_g11_damped_forced_oscillations') {
      return [
        {
          id: 'var_df_1_underdamped_free',
          badgeVi: 'Biến thể 01 • Tắt dần dưới tới hạn (b² < 4mk)',
          titleVi:
            'Dao động tắt dần tự do dưới tới hạn (m = 1 kg, k = 100 N/m, b = 3 N·s/m)',
          descriptionVi:
            'Khi b = 3 N·s/m < b_crit = 20 N·s/m, vật dao động quanh VTCB với tần số góc riêng tắt dần ω_d^(natural) = √(100 - 2,25) ≈ 9,887 rad/s và đường bao biên độ suy giảm theo hàm mũ A_0·e^(-1,5t).',
          formulaLatex:
            'b^2 = 9 < 4mk = 400 \\implies x(t) = A_0 e^{-\\beta t}\\cos(\\omega_d^{(\\text{natural})} t + \\varphi)',
          applyPreset: () => {
            setDfPlaying(false);
            setDfExcitationMode('free_damped');
            setDfMassKg(1.0);
            setDfStiffnessNPerM(100);
            setDfDampingCoeff(3.0);
            setDfInitialDispCm(8.0);
            setDfInitialVelCmPerS(0);
            setDfTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_df_2_critically_damped',
          badgeVi: 'Biến thể 02 • Chế độ cản tới hạn (b² = 4mk)',
          titleVi:
            'Trở về vị trí cân bằng nhanh nhất không qua lại (b = b_crit = 20 N·s/m)',
          descriptionVi:
            'Thiết lập b = 2√(mk) = 20 N·s/m (ζ = 1). Đây là nguyên lý tối ưu của cơ cấu đóng cửa thủy lực tự động và giảm xóc ô tô: vật trở về VTCB nhanh nhất mà không vọt lố dao động.',
          formulaLatex:
            'b = b_{\\text{crit}} = 2\\sqrt{mk} = 20\\,\\text{N}\\cdot\\text{s/m} \\implies x(t) = (c_1 + c_2 t)e^{-\\omega_0 t}',
          applyPreset: () => {
            setDfPlaying(false);
            setDfExcitationMode('free_damped');
            setDfMassKg(1.0);
            setDfStiffnessNPerM(100);
            setDfDampingCoeff(20.0);
            setDfInitialDispCm(8.0);
            setDfInitialVelCmPerS(0);
            setDfTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_df_3_overdamped',
          badgeVi: 'Biến thể 03 • Chế độ quá tới hạn (b² > 4mk)',
          titleVi:
            'Lực cản nhớt rất lớn (b = 32 N·s/m > b_crit = 20 N·s/m): Suy giảm đơn điệu chậm',
          descriptionVi:
            'Khi b² = 1024 > 4mk = 400 (ζ = 1,6 > 1), hệ không dao động mà bò chậm về vị trí cân bằng theo tổng hai nghiệm thực âm r_1, r_2.',
          formulaLatex:
            'b^2 > 4mk \\implies x(t) = c_1 e^{(-\\beta + \\gamma)t} + c_2 e^{(-\\beta - \\gamma)t}',
          applyPreset: () => {
            setDfPlaying(false);
            setDfExcitationMode('free_damped');
            setDfMassKg(1.0);
            setDfStiffnessNPerM(100);
            setDfDampingCoeff(32.0);
            setDfInitialDispCm(8.0);
            setDfInitialVelCmPerS(0);
            setDfTimeSec(0);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_df_4_forced_transient_to_steady',
          badgeVi: 'Biến thể 04 • Dao động cưỡng bức: Chuyển tiếp → Ổn định',
          titleVi:
            'Kích thích ngoại lực tuần hoàn F(t) = 12·cos(7t) (N) trên hệ có cản b = 3 N·s/m',
          descriptionVi:
            'Quan sát sự chồng chập giữa nghiệm chuyển tiếp x_transient(t) (tần số ω_d^(natural), tắt dần theo e^(-βt)) và nghiệm cưỡng bức ổn định x_steady(t) (tần số ngoại lực ω_d = 7 rad/s).',
          formulaLatex:
            'x(t) = x_{\\text{transient}}(t) + A(\\omega_d)\\cos(\\omega_d t - \\varphi)',
          applyPreset: () => {
            setDfPlaying(false);
            setDfExcitationMode('forced_driven');
            setDfMassKg(1.0);
            setDfStiffnessNPerM(100);
            setDfDampingCoeff(3.0);
            setDfInitialDispCm(8.0);
            setDfInitialVelCmPerS(0);
            setDfDrivingForceN(12.0);
            setDfDrivingOmegaRadPerS(7.0);
            setDfTimeSec(0);
            setActiveTab('simulation');
          },
        },
      ];
    }

    // Default / Module 4: problem_g11_mechanical_resonance
    return [
      {
        id: 'var_res_1_sharp_peak_low_damping',
        badgeVi: 'Biến thể 01 • Cộng hưởng nhọn khi ma sát nhỏ (b = 2 N·s/m)',
        titleVi:
          'Đỉnh cộng hưởng cao và nhọn khi lực cản nhỏ (ω_res ≈ 9,90 rad/s ≈ ω_0 = 10 rad/s)',
        descriptionVi:
          'Với m = 1 kg, k = 100 N/m, b = 2 N·s/m (β = 1 s⁻¹), đỉnh cộng hưởng xảy ra tại ω_res = √98 ≈ 9,899 rad/s với biên độ cực đại A_max = 50,25 cm (gấp 5 lần độ lệch tĩnh F_0/k = 10 cm).',
        formulaLatex:
          '\\omega_{\\text{res}} = \\sqrt{\\omega_0^2 - 2\\beta^2} = \\sqrt{98} \\approx 9{,}899\\,\\text{rad/s},\\quad A_{\\max} \\approx 50{,}25\\,\\text{cm}',
        applyPreset: () => {
          setResSweepPlaying(false);
          setResMassKg(1.0);
          setResStiffnessNPerM(100);
          setResDampingCoeff(2.0);
          setResDrivingForceN(10.0);
          setResDrivingOmegaRadPerS(Number(Math.sqrt(98).toFixed(2)));
          setActiveTab('simulation');
        },
      },
      {
        id: 'var_res_2_shifted_peak_medium_damping',
        badgeVi: 'Biến thể 02 • Độ dịch tần số đỉnh ω_res < ω_0 (b = 6 N·s/m)',
        titleVi:
          'Phân biệt đỉnh cộng hưởng biên độ ω_res = √82 ≈ 9,055 rad/s với tần số riêng ω_0 = 10 rad/s',
        descriptionVi:
          'Khi lực cản trung bình b = 6 N·s/m (β = 3 s⁻¹), đỉnh cực đại của biên độ li độ dịch rõ rệt sang ω_res = √(100 - 18) ≈ 9,055 rad/s < ω_0 = 10 rad/s.',
        formulaLatex:
          '\\beta = 3\\,\\text{s}^{-1} \\implies \\omega_{\\text{res}} = \\sqrt{100 - 18} \\approx 9{,}055\\,\\text{rad/s} < \\omega_0 = 10\\,\\text{rad/s}',
        applyPreset: () => {
          setResSweepPlaying(false);
          setResMassKg(1.0);
          setResStiffnessNPerM(100);
          setResDampingCoeff(6.0);
          setResDrivingForceN(10.0);
          setResDrivingOmegaRadPerS(Number(Math.sqrt(82).toFixed(2)));
          setActiveTab('simulation');
        },
      },
      {
        id: 'var_res_3_no_positive_peak_heavy_damping',
        badgeVi: 'Biến thể 03 • Không có đỉnh cộng hưởng dương (ω_0² ≤ 2β²)',
        titleVi:
          'Ma sát cản vượt ngưỡng b ≥ √(2mk) ≈ 14,14 N·s/m: Đáp ứng giảm đơn điệu từ ω = 0',
        descriptionVi:
          'Thiết lập b = 16 N·s/m (β = 8 s⁻¹ => 2β² = 128 > ω_0² = 100). Đường cong A(ω) không còn cực đại ở tần số dương; giá trị lớn nhất nằm tại biên tĩnh ω → 0 với A(0) = F_0/k = 10 cm.',
        formulaLatex:
          '\\omega_0^2 = 100 \\le 2\\beta^2 = 128 \\implies \\text{Không có đỉnh cộng hưởng dương},\\ A_{\\sup} = A(0) = \\frac{F_0}{k}',
        applyPreset: () => {
          setResSweepPlaying(false);
          setResMassKg(1.0);
          setResStiffnessNPerM(100);
          setResDampingCoeff(16.0);
          setResDrivingForceN(10.0);
          setResDrivingOmegaRadPerS(2.0);
          setActiveTab('simulation');
        },
      },
      {
        id: 'var_res_4_ideal_undamped_limit',
        badgeVi: 'Biến thể 04 • Giới hạn lý tưởng không ma sát (b = 0)',
        titleVi:
          'Trường hợp toán học suy biến b = 0, ω_d = ω_0: Biên độ tăng tuyến tính ra vô cùng',
        descriptionVi:
          'Khảo sát giới hạn b = 0 tại ω_d = ω_0 = 10 rad/s. Giải thích vì sao một hệ hoàn toàn không có lực cản bị kích thích đúng tần số riêng không có biên độ dừng hữu hạn mà tăng tuyến tính theo thời gian.',
        formulaLatex:
          'b = 0,\\ \\omega_d = \\omega_0 \\implies x_p(t) = \\frac{F_0}{2m\\omega_0}t\\sin(\\omega_0 t) \\to \\infty',
        applyPreset: () => {
          setResSweepPlaying(false);
          setResMassKg(1.0);
          setResStiffnessNPerM(100);
          setResDampingCoeff(0);
          setResDrivingForceN(10.0);
          setResDrivingOmegaRadPerS(10.0);
          setActiveTab('simulation');
        },
      },
    ];
  }, [activeModuleId]);

  const activeMeta =
    MECHANICAL_OSCILLATION_MODULES_META.find(m => m.id === activeModuleId) ??
    MECHANICAL_OSCILLATION_MODULES_META[0];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* =====================================================================
          CLUSTER SUB-NAVIGATION BAR & MODULE HEADER
         ===================================================================== */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mr-1">
            Chuyên đề Dao động cơ Lớp 11:
          </span>
          {MECHANICAL_OSCILLATION_MODULES_META.map(mod => {
            const isCurrent = mod.id === activeModuleId;
            return (
              <button
                key={mod.id}
                onClick={() => onSelectModule(mod.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isCurrent
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 border border-slate-200'
                }`}
              >
                {mod.shortTitleVi}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white font-mono">
                ID: {activeMeta.id}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                {activeMeta.code} • Vật lí 11 KNTT Chương I: Dao động
              </span>
              <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                Dạng bài luyện tập theo cấu trúc THPTQG
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {activeMeta.fullTitleVi}
            </h2>
            <div className="text-xs text-slate-600">
              <MathRenderer content={`Hệ phương trình trọng tâm: $${activeMeta.formulaBadgeLatex}$`} />
            </div>
          </div>

          {onOpenCanonicalExperiment && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() =>
                  onOpenCanonicalExperiment(activeMeta.canonicalExpId)
                }
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Waves className="w-3.5 h-3.5 text-indigo-600" />
                <span>Mở {activeMeta.canonicalExpTitleVi}</span>
              </button>
            </div>
          )}
        </div>

        {/* 4 Consistent Workspace Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          {(
            [
              {
                id: 'simulation',
                labelVi: 'Tab 1 — Mô phỏng và thí nghiệm',
                subVi: 'Đồ thị • Pha • Năng lượng • Hoạt cảnh',
                icon: Sliders,
              },
              {
                id: 'variations',
                labelVi: 'Tab 2 — Biến thể bài toán',
                subVi: '4 kịch bản thực chiến chuyên sâu',
                icon: Layers,
              },
              {
                id: 'practice',
                labelVi: 'Tab 3 — Luyện tập THPTQG',
                subVi: '8 câu hỏi Mode A • Mode B • Mode C',
                icon: Target,
              },
              {
                id: 'solutions',
                labelVi: 'Tab 4 — Lời giải từng bước',
                subVi: '8 bước giải chuẩn SI & Bẫy sai lầm',
                icon: BookOpen,
              },
            ] as const
          ).map(tab => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                  isSelected
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50/80 hover:bg-slate-100 text-slate-800 border-slate-200'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isSelected ? 'text-amber-300' : 'text-indigo-600'
                  }`}
                />
                <div>
                  <div className="text-xs font-extrabold leading-tight">
                    {tab.labelVi}
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      isSelected ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  >
                    {tab.subVi}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          TAB 1: INTERACTIVE SIMULATION & EXPERIMENT WORKSPACE
         ===================================================================== */}
      {activeTab === 'simulation' && (
        <>
          {/* -----------------------------------------------------------------
              MODULE 1: SIMPLE HARMONIC MOTION (problem_g11_simple_harmonic_motion)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g11_simple_harmonic_motion' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left Column: Parameter Controls */}
              <div className="xl:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-indigo-600" />
                      <span>Thông số Con lắc lò xo (SI)</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                      {shmOrientation === 'vertical'
                        ? 'Lò xo thẳng đứng'
                        : 'Lò xo nằm ngang'}
                    </span>
                  </div>

                  {/* Orientation Toggle: Horizontal vs Vertical */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Cấu hình đặt con lắc lò xo:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setShmOrientation('horizontal')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          shmOrientation === 'horizontal'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Lò xo nằm ngang (Δl₀ = 0)
                      </button>
                      <button
                        onClick={() => setShmOrientation('vertical')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          shmOrientation === 'vertical'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Lò xo thẳng đứng (Δl₀ = mg/k)
                      </button>
                    </div>
                  </div>

                  {/* Initial Condition Input Mode */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Cách nhập điều kiện dao động:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setShmInputMode('amplitude_phase')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          shmInputMode === 'amplitude_phase'
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Theo Biên độ A & Pha φ
                      </button>
                      <button
                        onClick={() => setShmInputMode('initial_state')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          shmInputMode === 'initial_state'
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Theo Li độ x₀ & Vận tốc v₀
                      </button>
                    </div>
                  </div>

                  {/* Mass m */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Khối lượng vật <MathRenderer content="$m$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {shmMassKg.toFixed(2)} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={2.0}
                      step={0.05}
                      value={shmMassKg}
                      onChange={e => setShmMassKg(parseFloat(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Spring stiffness k */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Độ cứng lò xo <MathRenderer content="$k$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {shmStiffnessNPerM.toFixed(0)} N/m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={5}
                      value={shmStiffnessNPerM}
                      onChange={e =>
                        setShmStiffnessNPerM(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {shmInputMode === 'amplitude_phase' ? (
                    <>
                      {/* Amplitude A */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700">
                            Biên độ dao động <MathRenderer content="$A$" />:
                          </span>
                          <span className="text-indigo-700 font-mono">
                            {shmAmplitudeCm.toFixed(1)} cm
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1.0}
                          max={12.0}
                          step={0.5}
                          value={shmAmplitudeCm}
                          onChange={e =>
                            setShmAmplitudeCm(parseFloat(e.target.value))
                          }
                          className="w-full accent-indigo-600 cursor-pointer"
                        />
                      </div>

                      {/* Initial Phase phi */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700">
                            Pha ban đầu <MathRenderer content="$\varphi$" />:
                          </span>
                          <span className="text-indigo-700 font-mono">
                            {shmInitialPhaseDeg.toFixed(0)}° (
                            {shmOutput.initialPhaseRad.toFixed(2)} rad)
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          step={15}
                          value={shmInitialPhaseDeg}
                          onChange={e =>
                            setShmInitialPhaseDeg(parseFloat(e.target.value))
                          }
                          className="w-full accent-indigo-600 cursor-pointer"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Initial Displacement x0 */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700">
                            Li độ ban đầu <MathRenderer content="$x_0$" />:
                          </span>
                          <span className="text-sky-700 font-mono">
                            {shmInitialDispCm.toFixed(1)} cm
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-10.0}
                          max={10.0}
                          step={0.5}
                          value={shmInitialDispCm}
                          onChange={e =>
                            setShmInitialDispCm(parseFloat(e.target.value))
                          }
                          className="w-full accent-sky-600 cursor-pointer"
                        />
                      </div>

                      {/* Initial Velocity v0 */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700">
                            Vận tốc ban đầu <MathRenderer content="$v_0$" />:
                          </span>
                          <span className="text-sky-700 font-mono">
                            {shmInitialVelCmPerS.toFixed(0)} cm/s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-150}
                          max={150}
                          step={5}
                          value={shmInitialVelCmPerS}
                          onChange={e =>
                            setShmInitialVelCmPerS(parseFloat(e.target.value))
                          }
                          className="w-full accent-sky-600 cursor-pointer"
                        />
                      </div>
                    </>
                  )}

                  {shmOrientation === 'vertical' && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-700">
                          Gia tốc trọng trường <MathRenderer content="$g$" />:
                        </span>
                        <span className="text-indigo-700 font-mono">
                          {shmGravityMps2.toFixed(2)} m/s²
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1.6}
                        max={20.0}
                        step={0.1}
                        value={shmGravityMps2}
                        onChange={e =>
                          setShmGravityMps2(parseFloat(e.target.value))
                        }
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                  )}

                  {/* Time Slider & Playback Controls */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Thời điểm khảo sát <MathRenderer content="$t$" />:
                      </span>
                      <span className="text-emerald-700 font-mono">
                        {shmTimeSec.toFixed(3)} s /{' '}
                        {(2 * shmOutput.periodSeconds).toFixed(3)} s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Number((2 * shmOutput.periodSeconds).toFixed(3))}
                      step={0.005}
                      value={shmTimeSec}
                      onChange={e => {
                        setShmPlaying(false);
                        setShmTimeSec(parseFloat(e.target.value));
                      }}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => setShmPlaying(p => !p)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          shmPlaying
                            ? 'bg-amber-500 text-white'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        {shmPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Tạm dừng</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Chạy mô phỏng</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setShmPlaying(false);
                          const stepDt = shmOutput.periodSeconds / 12;
                          const maxT = 2 * shmOutput.periodSeconds;
                          setShmTimeSec(prev =>
                            Number(((prev + stepDt) % maxT).toFixed(4))
                          );
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước +T/12</span>
                      </button>
                      <button
                        onClick={() => {
                          setShmPlaying(false);
                          setShmTimeSec(0);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Đặt lại t = 0</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Vertical Spring Equilibrium & Coordinate Disclosure Card */}
                <div className="bg-amber-50/90 rounded-2xl p-4 border border-amber-200 space-y-2">
                  <div className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      Quy ước hệ tọa độ & Vị trí cân bằng con lắc lò xo
                    </span>
                  </div>
                  <div className="text-xs text-amber-900 leading-relaxed">
                    <MathRenderer
                      content={
                        shmOrientation === 'vertical'
                          ? `Gốc tọa độ $O$ đặt tại **vị trí cân bằng tĩnh** nơi lò xo đã giãn $\\Delta l_0 = \\frac{mg}{k} = ${shmOutput.staticEquilibriumExtensionCm.toFixed(2)}\\,\\text{cm}$, chiều dương $+Ox$ hướng thẳng đứng xuống dưới. Vì tại $O$ trọng lực $mg$ đã cân bằng với $k\\Delta l_0$, hợp lực kéo về là $F_{\\text{kv}} = -kx$ (KHÔNG cộng thêm $g$ vào phương trình $a = -\\omega^2 x$). Độ biến dạng tổng của lò xo là $\\Delta l(t) = \\Delta l_0 + x(t) = ${shmOutput.instantaneousSpringDeformationCm.toFixed(2)}\\,\\text{cm}$.`
                          : `Gốc tọa độ $O$ đặt tại vị trí lò xo không biến dạng ($\\Delta l_0 = 0$), trục $+Ox$ nằm ngang hướng sang phải. Lực đàn hồi trùng với lực kéo về: $F_{\\text{đh}} = F_{\\text{kv}} = -kx$.`
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Live Animation SVG, Derived Metrics & Graphs */}
              <div className="xl:col-span-8 space-y-5">
                {/* Live Oscillator SVG Diagram */}
                <div className="bg-slate-950 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-indigo-300 uppercase tracking-wider">
                      Mô phỏng vật lý thời gian thực •{' '}
                      {shmOrientation === 'vertical'
                        ? 'Con lắc lò xo treo thẳng đứng (+Ox hướng xuống)'
                        : 'Con lắc lò xo nằm ngang (+Ox hướng sang phải)'}
                    </div>
                    <div className="text-xs font-mono text-emerald-300">
                      t = {shmOutput.evaluatedTimeSec.toFixed(3)} s • x ={' '}
                      {shmOutput.displacementCm.toFixed(2)} cm • v ={' '}
                      {shmOutput.velocityCmPerS.toFixed(1)} cm/s
                    </div>
                  </div>

                  {shmOrientation === 'horizontal' ? (
                    /* Horizontal Spring SVG */
                    (() => {
                      const eqX = 340;
                      const pxPerCm = 13;
                      const ampPx = Math.min(165, shmOutput.amplitudeCm * pxPerCm);
                      const dispPx = clampValue(
                        shmOutput.displacementCm * pxPerCm,
                        -170,
                        170
                      );
                      const massCenterX = eqX + dispPx;
                      const wallX = 70;
                      const springEnd = massCenterX - 28;
                      const coils = 12;
                      const stepX = (springEnd - wallX) / coils;
                      const coilPoints: string[] = [`${wallX},115`];
                      for (let i = 1; i < coils; i++) {
                        const cx = wallX + i * stepX;
                        const cy = i % 2 === 1 ? 97 : 133;
                        coilPoints.push(`${cx.toFixed(1)},${cy}`);
                      }
                      coilPoints.push(`${springEnd.toFixed(1)},115`);

                      return (
                        <svg
                          viewBox="0 0 640 215"
                          className="w-full h-auto bg-slate-900/90 rounded-xl border border-slate-800"
                        >
                          {/* Floor & Wall */}
                          <line
                            x1={50}
                            y1={147}
                            x2={595}
                            y2={147}
                            stroke="#475569"
                            strokeWidth={2}
                          />
                          <rect
                            x={54}
                            y={70}
                            width={16}
                            height={77}
                            fill="#334155"
                          />
                          {/* Equilibrium O and Turning points -A, +A */}
                          <line
                            x1={eqX}
                            y1={55}
                            x2={eqX}
                            y2={175}
                            stroke="#38bdf8"
                            strokeDasharray="4 4"
                            strokeWidth={1.5}
                          />
                          <text
                            x={eqX}
                            y={46}
                            textAnchor="middle"
                            fill="#38bdf8"
                            fontSize={11}
                            fontWeight="bold"
                          >
                            VTCB O (x = 0)
                          </text>
                          <line
                            x1={eqX - ampPx}
                            y1={65}
                            x2={eqX - ampPx}
                            y2={165}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                            strokeWidth={1.2}
                          />
                          <text
                            x={eqX - ampPx}
                            y={182}
                            textAnchor="middle"
                            fill="#fbbf24"
                            fontSize={10}
                            fontWeight="bold"
                          >
                            -A (-{shmOutput.amplitudeCm.toFixed(1)} cm)
                          </text>
                          <line
                            x1={eqX + ampPx}
                            y1={65}
                            x2={eqX + ampPx}
                            y2={165}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                            strokeWidth={1.2}
                          />
                          <text
                            x={eqX + ampPx}
                            y={182}
                            textAnchor="middle"
                            fill="#fbbf24"
                            fontSize={10}
                            fontWeight="bold"
                          >
                            +A (+{shmOutput.amplitudeCm.toFixed(1)} cm)
                          </text>

                          {/* Spring Polyline */}
                          <polyline
                            points={coilPoints.join(' ')}
                            fill="none"
                            stroke="#94a3b8"
                            strokeWidth={3}
                            strokeLinejoin="round"
                          />

                          {/* Mass Block */}
                          <rect
                            x={massCenterX - 28}
                            y={85}
                            width={56}
                            height={60}
                            rx={8}
                            fill="#4f46e5"
                            stroke="#818cf8"
                            strokeWidth={2}
                          />
                          <text
                            x={massCenterX}
                            y={119}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize={12}
                            fontWeight="bold"
                          >
                            m
                          </text>

                          {/* Velocity vector v & Restoring force vector F_kv */}
                          {Math.abs(shmOutput.velocityCmPerS) > 1 && (
                            <g>
                              <line
                                x1={massCenterX}
                                y1={74}
                                x2={
                                  massCenterX +
                                  clampValue(shmOutput.velocityCmPerS * 0.6, -75, 75)
                                }
                                y2={74}
                                stroke="#10b981"
                                strokeWidth={3}
                              />
                              <text
                                x={
                                  massCenterX +
                                  clampValue(shmOutput.velocityCmPerS * 0.3, -45, 45)
                                }
                                y={67}
                                textAnchor="middle"
                                fill="#34d399"
                                fontSize={10}
                                fontWeight="bold"
                              >
                                v = {shmOutput.velocityCmPerS.toFixed(0)} cm/s
                              </text>
                            </g>
                          )}
                          {Math.abs(shmOutput.restoringForceN) > 0.05 && (
                            <g>
                              <line
                                x1={massCenterX}
                                y1={156}
                                x2={
                                  massCenterX +
                                  clampValue(shmOutput.restoringForceN * 8, -75, 75)
                                }
                                y2={156}
                                stroke="#f43f5e"
                                strokeWidth={3}
                              />
                              <text
                                x={
                                  massCenterX +
                                  clampValue(shmOutput.restoringForceN * 4, -45, 45)
                                }
                                y={170}
                                textAnchor="middle"
                                fill="#fb7185"
                                fontSize={10}
                                fontWeight="bold"
                              >
                                F_kv = {shmOutput.restoringForceN.toFixed(2)} N
                              </text>
                            </g>
                          )}
                        </svg>
                      );
                    })()
                  ) : (
                    /* Vertical Spring SVG */
                    (() => {
                      const ceilingY = 26;
                      const naturalY = 82; // unstretched position \Delta l = 0
                      const pxPerCm = 6.2;
                      const eqY =
                        naturalY +
                        clampValue(
                          shmOutput.staticEquilibriumExtensionCm * pxPerCm,
                          18,
                          70
                        );
                      const dispPx = clampValue(
                        shmOutput.displacementCm * pxPerCm,
                        -65,
                        65
                      );
                      const ampPx = clampValue(
                        shmOutput.amplitudeCm * pxPerCm,
                        6,
                        65
                      );
                      const massCenterY = eqY + dispPx;
                      const springEndY = massCenterY - 22;
                      const coils = 11;
                      const stepY = (springEndY - ceilingY) / coils;
                      const coilPts: string[] = [`210,${ceilingY}`];
                      for (let i = 1; i < coils; i++) {
                        const cy = ceilingY + i * stepY;
                        const cx = i % 2 === 1 ? 192 : 228;
                        coilPts.push(`${cx},${cy.toFixed(1)}`);
                      }
                      coilPts.push(`210,${springEndY.toFixed(1)}`);

                      const isCompressed =
                        shmOutput.instantaneousSpringDeformationCm < 0;

                      return (
                        <svg
                          viewBox="0 0 640 245"
                          className="w-full h-auto bg-slate-900/90 rounded-xl border border-slate-800"
                        >
                          {/* Ceiling */}
                          <rect
                            x={140}
                            y={14}
                            width={140}
                            height={12}
                            fill="#334155"
                          />
                          {/* Unstretched level (\Delta l = 0) */}
                          <line
                            x1={95}
                            y1={naturalY}
                            x2={335}
                            y2={naturalY}
                            stroke="#a855f7"
                            strokeDasharray="4 4"
                            strokeWidth={1.3}
                          />
                          <text
                            x={345}
                            y={naturalY + 4}
                            fill="#c084fc"
                            fontSize={10}
                            fontWeight="bold"
                          >
                            Chiều dài tự nhiên l₀ (Δl = 0, x = -Δl₀ = -
                            {shmOutput.staticEquilibriumExtensionCm.toFixed(1)} cm)
                          </text>

                          {/* Static Equilibrium O (x = 0) */}
                          <line
                            x1={95}
                            y1={eqY}
                            x2={335}
                            y2={eqY}
                            stroke="#38bdf8"
                            strokeDasharray="5 3"
                            strokeWidth={1.6}
                          />
                          <text
                            x={345}
                            y={eqY + 4}
                            fill="#38bdf8"
                            fontSize={11}
                            fontWeight="bold"
                          >
                            VTCB O (x = 0, Δl₀ = mg/k ={' '}
                            {shmOutput.staticEquilibriumExtensionCm.toFixed(2)} cm)
                          </text>

                          {/* Upper & Lower Turning Points -A, +A */}
                          <line
                            x1={140}
                            y1={eqY - ampPx}
                            x2={280}
                            y2={eqY - ampPx}
                            stroke="#f59e0b"
                            strokeDasharray="2 3"
                            strokeWidth={1.2}
                          />
                          <text
                            x={132}
                            y={eqY - ampPx + 4}
                            textAnchor="end"
                            fill="#fbbf24"
                            fontSize={10}
                            fontWeight="bold"
                          >
                            Biên trên x = -A
                          </text>

                          <line
                            x1={140}
                            y1={eqY + ampPx}
                            x2={280}
                            y2={eqY + ampPx}
                            stroke="#f59e0b"
                            strokeDasharray="2 3"
                            strokeWidth={1.2}
                          />
                          <text
                            x={132}
                            y={eqY + ampPx + 4}
                            textAnchor="end"
                            fill="#fbbf24"
                            fontSize={10}
                            fontWeight="bold"
                          >
                            Biên dưới x = +A
                          </text>

                          {/* +Ox downward axis arrow */}
                          <line
                            x1={65}
                            y1={40}
                            x2={65}
                            y2={215}
                            stroke="#64748b"
                            strokeWidth={1.5}
                          />
                          <text
                            x={52}
                            y={222}
                            fill="#94a3b8"
                            fontSize={11}
                            fontWeight="bold"
                          >
                            +Ox ↓
                          </text>

                          {/* Vertical Spring */}
                          <polyline
                            points={coilPts.join(' ')}
                            fill="none"
                            stroke={isCompressed ? '#f43f5e' : '#38bdf8'}
                            strokeWidth={3}
                            strokeLinejoin="round"
                          />

                          {/* Hanging Mass Block */}
                          <rect
                            x={182}
                            y={massCenterY - 22}
                            width={56}
                            height={44}
                            rx={8}
                            fill="#4f46e5"
                            stroke="#818cf8"
                            strokeWidth={2}
                          />
                          <text
                            x={210}
                            y={massCenterY + 4}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize={12}
                            fontWeight="bold"
                          >
                            m
                          </text>

                          {/* Status readout box on right side of SVG */}
                          <rect
                            x={345}
                            y={145}
                            width={275}
                            height={84}
                            rx={8}
                            fill="#0f172a"
                            stroke="#1e293b"
                          />
                          <text
                            x={357}
                            y={165}
                            fill="#e2e8f0"
                            fontSize={11}
                            fontWeight="bold"
                          >
                            Trạng thái lò xo:{' '}
                            {isCompressed ? 'ĐANG NÉN (Δl < 0)' : 'ĐANG GIÃN (Δl ≥ 0)'}
                          </text>
                          <text x={357} y={184} fill="#94a3b8" fontSize={10.5}>
                            • Độ biến dạng Δl = Δl₀ + x ={' '}
                            {shmOutput.instantaneousSpringDeformationCm.toFixed(2)} cm
                          </text>
                          <text x={357} y={201} fill="#94a3b8" fontSize={10.5}>
                            • Lực đàn hồi |F_đh| = k|Δl| ={' '}
                            {shmOutput.instantaneousElasticForceMagnitudeN.toFixed(2)} N
                          </text>
                          <text x={357} y={218} fill="#94a3b8" fontSize={10.5}>
                            • Lực kéo về F_kv = -kx ={' '}
                            {shmOutput.restoringForceN.toFixed(2)} N
                          </text>
                        </svg>
                      );
                    })()
                  )}
                </div>

                {/* Key Derived Quantities & Distinction between A, x(t), and S(t) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-slate-500">
                      Tần số góc • Chu kỳ • Tần số
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1 font-mono">
                      ω = {shmOutput.angularFrequencyRadPerSec.toFixed(2)} rad/s
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5 font-mono">
                      T = {shmOutput.periodSeconds.toFixed(3)} s • f ={' '}
                      {shmOutput.frequencyHz.toFixed(2)} Hz
                    </div>
                  </div>

                  <div className="bg-indigo-50/70 rounded-xl p-3.5 border border-indigo-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-indigo-800">
                      Biên độ A vs Li độ tức thời x(t)
                    </div>
                    <div className="text-sm font-extrabold text-indigo-950 mt-1 font-mono">
                      A = {shmOutput.amplitudeCm.toFixed(2)} cm
                    </div>
                    <div className="text-[11px] text-indigo-700 mt-0.5 font-mono">
                      x(t) = {shmOutput.displacementCm.toFixed(2)} cm (có dấu)
                    </div>
                  </div>

                  <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-emerald-800">
                      Tổng quãng đường đi được S(t)
                    </div>
                    <div className="text-sm font-extrabold text-emerald-950 mt-1 font-mono">
                      S(t) = {shmOutput.totalDistanceTraveledCm.toFixed(2)} cm
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5 font-mono">
                      1 chu kỳ: 4A = {shmOutput.distancePerPeriodCm.toFixed(1)} cm
                    </div>
                  </div>

                  <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-amber-800">
                      Cơ năng W = W_d + W_t
                    </div>
                    <div className="text-sm font-extrabold text-amber-950 mt-1 font-mono">
                      W = {shmOutput.totalMechanicalEnergyJ.toFixed(4)} J
                    </div>
                    <div className="text-[11px] text-amber-700 mt-0.5 font-mono">
                      W_d = {shmOutput.kineticEnergyJ.toFixed(3)} J • W_t ={' '}
                      {shmOutput.potentialEnergyJ.toFixed(3)} J
                    </div>
                  </div>
                </div>

                {/* Vertical Spring Force Extrema & Compression/Extension Times */}
                {shmOrientation === 'vertical' && (
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 font-bold block">
                        Độ giãn tĩnh Δl₀ = mg/k:
                      </span>
                      <span className="font-mono font-extrabold text-slate-900">
                        {shmOutput.staticEquilibriumExtensionCm.toFixed(2)} cm
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-bold block">
                        Lực đàn hồi cực đại F_đh,max:
                      </span>
                      <span className="font-mono font-extrabold text-rose-700">
                        {shmOutput.maxElasticForceN.toFixed(2)} N
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-bold block">
                        Lực đàn hồi cực tiểu F_đh,min:
                      </span>
                      <span className="font-mono font-extrabold text-sky-700">
                        {shmOutput.minElasticForceN.toFixed(2)} N
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-bold block">
                        Thời gian nén / giãn trong 1T:
                      </span>
                      <span className="font-mono font-extrabold text-indigo-700">
                        {shmOutput.compressionTimePerPeriodSec.toFixed(3)} s /{' '}
                        {shmOutput.extensionTimePerPeriodSec.toFixed(3)} s
                      </span>
                    </div>
                  </div>
                )}

                {/* Graphs Grid: Kinematics x(t), v(t), a(t) + Energy + Phase Space */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Graph 1: x(t) and v(t) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Đồ thị Li độ x(t) [cm] và Vận tốc v(t)/ω [cm] (v sớm pha π/2 so với x)
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={shmOutput.waveformSamples}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="timeSec"
                            tick={{ fontSize: 10 }}
                            label={{
                              value: 't (s)',
                              position: 'insideBottomRight',
                              offset: -4,
                              fontSize: 10,
                            }}
                          />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <ReferenceLine
                            x={Number(shmOutput.evaluatedTimeSec.toFixed(4))}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="displacementCm"
                            name="Li độ x(t) [cm]"
                            stroke="#4f46e5"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="velocityCmPerS"
                            name="Vận tốc v(t) [cm/s]"
                            stroke="#10b981"
                            strokeWidth={1.8}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 2: Acceleration a(t) [m/s^2] */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Đồ thị Gia tốc a(t) = -ω²x(t) [m/s²] (Ngược pha với li độ x)
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={shmOutput.waveformSamples}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="timeSec"
                            tick={{ fontSize: 10 }}
                            label={{
                              value: 't (s)',
                              position: 'insideBottomRight',
                              offset: -4,
                              fontSize: 10,
                            }}
                          />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <ReferenceLine
                            x={Number(shmOutput.evaluatedTimeSec.toFixed(4))}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="accelerationMps2"
                            name="Gia tốc a(t) [m/s²]"
                            stroke="#e11d48"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 3: Mechanical Energy Transformation W_d(t), W_t(t), W */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Đồ thị Động năng W_d(t), Thế năng W_t(t) và Cơ năng W [J] (f&apos; = 2f ={' '}
                      {shmOutput.energyFrequencyHz.toFixed(2)} Hz)
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={shmOutput.waveformSamples}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="timeSec" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <ReferenceLine
                            x={Number(shmOutput.evaluatedTimeSec.toFixed(4))}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="kineticEnergyJ"
                            name="Động năng W_d [J]"
                            stroke="#10b981"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="potentialEnergyJ"
                            name="Thế năng W_t [J]"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="totalMechanicalEnergyJ"
                            name="Cơ năng W = W_d + W_t [J]"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            strokeDasharray="5 3"
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 4: Phase-Space Ellipse (x, v) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Giản đồ Không gian pha (x, v): Hệ thức độc lập (x/A)² + (v/v_max)² = 1
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={shmOutput.phaseSpaceCurve}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="displacementCm"
                            type="number"
                            domain={['auto', 'auto']}
                            tick={{ fontSize: 10 }}
                            label={{
                              value: 'x (cm)',
                              position: 'insideBottomRight',
                              offset: -4,
                              fontSize: 10,
                            }}
                          />
                          <YAxis
                            dataKey="velocityCmPerS"
                            type="number"
                            domain={['auto', 'auto']}
                            tick={{ fontSize: 10 }}
                            label={{
                              value: 'v (cm/s)',
                              angle: -90,
                              position: 'insideLeft',
                              fontSize: 10,
                            }}
                          />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="velocityCmPerS"
                            name="Quỹ đạo pha (x, v)"
                            stroke="#8b5cf6"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <ReferenceDot
                            x={Number(shmOutput.displacementCm.toFixed(4))}
                            y={Number(shmOutput.velocityCmPerS.toFixed(4))}
                            r={6}
                            fill="#ef4444"
                            stroke="#ffffff"
                            strokeWidth={2}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* -----------------------------------------------------------------
              MODULE 2: SIMPLE PENDULUM (problem_g11_simple_pendulum)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g11_simple_pendulum' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left Column: Controls */}
              <div className="xl:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-indigo-600" />
                      <span>Thông số Con lắc đơn (SI)</span>
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        pendulumOutput.isSmallAngleApproximationValid
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {pendulumOutput.isSmallAngleApproximationValid
                        ? 'Góc nhỏ (θ₀ ≤ 10°)'
                        : 'Góc lớn phi tuyến (θ₀ > 10°)'}
                    </span>
                  </div>

                  {/* Length l */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Chiều dài dây treo <MathRenderer content="$l$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {pendLengthM.toFixed(2)} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.5}
                      step={0.05}
                      value={pendLengthM}
                      onChange={e => setPendLengthM(parseFloat(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Bob Mass m (with disclosure that T_0 is independent of m) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Khối lượng quả nặng <MathRenderer content="$m$" /> (T độc lập với m):
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {pendMassKg.toFixed(2)} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={2.0}
                      step={0.05}
                      value={pendMassKg}
                      onChange={e => setPendMassKg(parseFloat(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Gravity g + Planetary Presets */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Gia tốc trọng trường <MathRenderer content="$g$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {pendGravityMps2.toFixed(2)} m/s²
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.6}
                      max={25.0}
                      step={0.01}
                      value={pendGravityMps2}
                      onChange={e =>
                        setPendGravityMps2(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[
                        { label: 'Trái Đất (9,8)', g: 9.8 },
                        { label: 'Lấy g = 10', g: 10.0 },
                        { label: 'Mặt Trăng (1,62)', g: 1.62 },
                        { label: 'Sao Hỏa (3,71)', g: 3.71 },
                        { label: 'Sao Mộc (24,79)', g: 24.79 },
                      ].map(p => (
                        <button
                          key={p.label}
                          onClick={() => setPendGravityMps2(p.g)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                            Math.abs(pendGravityMps2 - p.g) < 0.02
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Initial Angle theta_0 */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Biên độ góc ban đầu <MathRenderer content="$\theta_0$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {pendInitialAngleDeg.toFixed(1)}° (
                        {pendulumOutput.initialAngleRad.toFixed(3)} rad)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2.0}
                      max={80.0}
                      step={1.0}
                      value={pendInitialAngleDeg}
                      onChange={e =>
                        setPendInitialAngleDeg(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[5, 8, 10, 30, 60, 75].map(deg => (
                        <button
                          key={deg}
                          onClick={() => setPendInitialAngleDeg(deg)}
                          className={`px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
                            Math.abs(pendInitialAngleDeg - deg) < 0.2
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          θ₀ = {deg}°
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Comparison Overlay Toggle */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      So sánh Xấp xỉ góc nhỏ vs Phi tuyến RK4:
                    </span>
                    <button
                      onClick={() => setPendShowSmallAngleOverlay(v => !v)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                        pendShowSmallAngleOverlay
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {pendShowSmallAngleOverlay ? 'Đang bật so sánh' : 'Chỉ hiện RK4'}
                    </button>
                  </div>

                  {/* Time & Playback */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Thời gian <MathRenderer content="$t$" />:
                      </span>
                      <span className="text-emerald-700 font-mono">
                        {pendTimeSec.toFixed(3)} s /{' '}
                        {(2 * pendulumOutput.exactNonlinearPeriodSeconds).toFixed(
                          3
                        )}{' '}
                        s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Number(
                        (2 * pendulumOutput.exactNonlinearPeriodSeconds).toFixed(
                          3
                        )
                      )}
                      step={0.01}
                      value={pendTimeSec}
                      onChange={e => {
                        setPendPlaying(false);
                        setPendTimeSec(parseFloat(e.target.value));
                      }}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => setPendPlaying(p => !p)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          pendPlaying
                            ? 'bg-amber-500 text-white'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        {pendPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Tạm dừng</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Chạy mô phỏng</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setPendPlaying(false);
                          const stepDt =
                            pendulumOutput.exactNonlinearPeriodSeconds / 12;
                          const maxT =
                            2 * pendulumOutput.exactNonlinearPeriodSeconds;
                          setPendTimeSec(prev =>
                            Number(((prev + stepDt) % maxT).toFixed(4))
                          );
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước +T/12</span>
                      </button>
                      <button
                        onClick={() => {
                          setPendPlaying(false);
                          setPendTimeSec(0);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Đặt lại t = 0</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Small-angle approximation validity disclosure */}
                <div
                  className={`rounded-2xl p-4 border space-y-1.5 text-xs ${
                    pendulumOutput.isSmallAngleApproximationValid
                      ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50/95 border-amber-300 text-amber-950'
                  }`}
                >
                  <div className="font-extrabold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Điều kiện hiệu lực của xấp xỉ góc nhỏ sin θ ≈ θ</span>
                  </div>
                  <p className="leading-relaxed">
                    {pendulumOutput.smallAngleValidityDisclosureVi}
                  </p>
                  <p className="text-[11px] opacity-90">
                    Sai số bảo toàn cơ năng tương đối của bộ tích phân RK4:{' '}
                    <span className="font-mono font-bold">
                      {pendulumOutput.maxRelativeEnergyDrift.toExponential(2)}
                    </span>{' '}
                    (bảo toàn cơ năng lý tưởng).
                  </p>
                </div>
              </div>

              {/* Right Column: Pendulum Animation SVG, Metrics & Graphs */}
              <div className="xl:col-span-8 space-y-5">
                <div className="bg-slate-950 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-indigo-300 uppercase tracking-wider">
                      Mô phỏng Con lắc đơn • So sánh Nghiệm Phi tuyến RK4 vs Xấp xỉ góc nhỏ
                    </div>
                    <div className="text-xs font-mono text-emerald-300">
                      θ_exact = {pendulumOutput.angleExactDeg.toFixed(2)}° •
                      θ_small = {pendulumOutput.angleSmallDeg.toFixed(2)}° • τ ={' '}
                      {pendulumOutput.stringTensionExactN.toFixed(2)} N
                    </div>
                  </div>

                  {(() => {
                    const pivotX = 320;
                    const pivotY = 30;
                    const rodPx = clampValue(95 + pendLengthM * 38, 110, 175);
                    const thExact = pendulumOutput.angleExactRad;
                    const thSmall = pendulumOutput.angleSmallRad;
                    const thMax = pendulumOutput.angularAmplitudeExactRad;

                    const bobExactX = pivotX + rodPx * Math.sin(thExact);
                    const bobExactY = pivotY + rodPx * Math.cos(thExact);

                    const bobSmallX = pivotX + rodPx * Math.sin(thSmall);
                    const bobSmallY = pivotY + rodPx * Math.cos(thSmall);

                    const leftTurnX = pivotX - rodPx * Math.sin(thMax);
                    const leftTurnY = pivotY + rodPx * Math.cos(thMax);
                    const rightTurnX = pivotX + rodPx * Math.sin(thMax);
                    const rightTurnY = pivotY + rodPx * Math.cos(thMax);

                    return (
                      <svg
                        viewBox="0 0 640 245"
                        className="w-full h-auto bg-slate-900/90 rounded-xl border border-slate-800"
                      >
                        {/* Ceiling Pivot */}
                        <rect
                          x={250}
                          y={16}
                          width={140}
                          height={14}
                          fill="#334155"
                        />
                        {/* Vertical Equilibrium Line (theta = 0) */}
                        <line
                          x1={pivotX}
                          y1={pivotY}
                          x2={pivotX}
                          y2={228}
                          stroke="#38bdf8"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                        />
                        <text
                          x={pivotX}
                          y={238}
                          textAnchor="middle"
                          fill="#38bdf8"
                          fontSize={10.5}
                          fontWeight="bold"
                        >
                          VTCB (θ = 0°, W_t = 0)
                        </text>

                        {/* Turning points -theta_max and +theta_max */}
                        <line
                          x1={pivotX}
                          y1={pivotY}
                          x2={leftTurnX}
                          y2={leftTurnY}
                          stroke="#f59e0b"
                          strokeDasharray="3 3"
                          strokeWidth={1.1}
                        />
                        <circle
                          cx={leftTurnX}
                          cy={leftTurnY}
                          r={5}
                          fill="none"
                          stroke="#fbbf24"
                          strokeDasharray="2 2"
                        />
                        <text
                          x={leftTurnX - 8}
                          y={leftTurnY + 4}
                          textAnchor="end"
                          fill="#fbbf24"
                          fontSize={10}
                          fontWeight="bold"
                        >
                          -θ_max (-{pendulumOutput.angularAmplitudeExactDeg.toFixed(1)}°)
                        </text>

                        <line
                          x1={pivotX}
                          y1={pivotY}
                          x2={rightTurnX}
                          y2={rightTurnY}
                          stroke="#f59e0b"
                          strokeDasharray="3 3"
                          strokeWidth={1.1}
                        />
                        <circle
                          cx={rightTurnX}
                          cy={rightTurnY}
                          r={5}
                          fill="none"
                          stroke="#fbbf24"
                          strokeDasharray="2 2"
                        />
                        <text
                          x={rightTurnX + 8}
                          y={rightTurnY + 4}
                          textAnchor="start"
                          fill="#fbbf24"
                          fontSize={10}
                          fontWeight="bold"
                        >
                          +θ_max (+{pendulumOutput.angularAmplitudeExactDeg.toFixed(1)}°)
                        </text>

                        {/* Ghosted Small-Angle Approximation Pendulum */}
                        {pendShowSmallAngleOverlay && (
                          <g opacity={0.55}>
                            <line
                              x1={pivotX}
                              y1={pivotY}
                              x2={bobSmallX}
                              y2={bobSmallY}
                              stroke="#10b981"
                              strokeDasharray="4 2"
                              strokeWidth={2}
                            />
                            <circle
                              cx={bobSmallX}
                              cy={bobSmallY}
                              r={13}
                              fill="none"
                              stroke="#10b981"
                              strokeWidth={2}
                            />
                          </g>
                        )}

                        {/* Exact Nonlinear RK4 Pendulum String & Bob */}
                        <line
                          x1={pivotX}
                          y1={pivotY}
                          x2={bobExactX}
                          y2={bobExactY}
                          stroke="#e2e8f0"
                          strokeWidth={2.5}
                        />
                        <circle
                          cx={bobExactX}
                          cy={bobExactY}
                          r={15}
                          fill="#4f46e5"
                          stroke="#818cf8"
                          strokeWidth={2.5}
                        />
                        <text
                          x={bobExactX}
                          y={bobExactY + 4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize={10}
                          fontWeight="bold"
                        >
                          m
                        </text>

                        {/* Legend Box */}
                        <rect
                          x={14}
                          y={36}
                          width={215}
                          height={64}
                          rx={8}
                          fill="#0f172a"
                          stroke="#1e293b"
                        />
                        <text
                          x={24}
                          y={54}
                          fill="#818cf8"
                          fontSize={10.5}
                          fontWeight="bold"
                        >
                          ● Quả cầu đặc: Nghiệm phi tuyến RK4
                        </text>
                        <text
                          x={24}
                          y={72}
                          fill="#34d399"
                          fontSize={10.5}
                          fontWeight="bold"
                        >
                          ◯ Vòng nét đứt: Xấp xỉ góc nhỏ sin θ ≈ θ
                        </text>
                        <text x={24} y={89} fill="#94a3b8" fontSize={10}>
                          T₀ = {pendulumOutput.smallAnglePeriodSeconds.toFixed(4)} s •
                          T_exact ={' '}
                          {pendulumOutput.exactNonlinearPeriodSeconds.toFixed(4)} s
                        </text>
                      </svg>
                    );
                  })()}
                </div>

                {/* Derived Metric Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-slate-500">
                      Chu kỳ góc nhỏ T₀ = 2π√(l/g)
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1 font-mono">
                      T₀ = {pendulumOutput.smallAnglePeriodSeconds.toFixed(4)} s
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5 font-mono">
                      f₀ = {pendulumOutput.smallAngleFrequencyHz.toFixed(3)} Hz
                      (Độc lập m)
                    </div>
                  </div>

                  <div className="bg-indigo-50/70 rounded-xl p-3.5 border border-indigo-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-indigo-800">
                      Chu kỳ phi tuyến chính xác T_exact
                    </div>
                    <div className="text-sm font-extrabold text-indigo-950 mt-1 font-mono">
                      {pendulumOutput.exactNonlinearPeriodSeconds.toFixed(4)} s
                    </div>
                    <div className="text-[11px] text-indigo-700 mt-0.5 font-mono">
                      Lệch +{pendulumOutput.periodRelativeDifferencePercent.toFixed(3)}%
                      so với T₀
                    </div>
                  </div>

                  <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-emerald-800">
                      Cơ năng W = mgl(1 - cos θ_max)
                    </div>
                    <div className="text-sm font-extrabold text-emerald-950 mt-1 font-mono">
                      W = {pendulumOutput.totalMechanicalEnergyExactJ.toFixed(4)}{' '}
                      J
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5 font-mono">
                      v_max = {pendulumOutput.maxLinearSpeedExactMps.toFixed(3)}{' '}
                      m/s
                    </div>
                  </div>

                  <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-amber-800">
                      Lực căng dây τ(θ) [N]
                    </div>
                    <div className="text-sm font-extrabold text-amber-950 mt-1 font-mono">
                      τ_max = {pendulumOutput.maxStringTensionExactN.toFixed(2)}{' '}
                      N
                    </div>
                    <div className="text-[11px] text-amber-700 mt-0.5 font-mono">
                      τ_min = {pendulumOutput.minStringTensionExactN.toFixed(2)}{' '}
                      N
                    </div>
                  </div>
                </div>

                {/* 4 Graphs: Angle Comparison, Energy Conservation, T(l), T(g) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Graph 1: Exact vs Small-Angle theta(t) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Đồ thị Li độ góc θ_exact(t) [RK4] vs θ_small(t) [Xấp xỉ góc nhỏ] (°)
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={pendulumOutput.timeSeries}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="timeSec" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <ReferenceLine
                            x={Number(pendulumOutput.evaluatedTimeSec.toFixed(4))}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="angleExactDeg"
                            name="θ_exact(t) [Phi tuyến RK4] (°)"
                            stroke="#4f46e5"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          {pendShowSmallAngleOverlay && (
                            <Line
                              type="monotone"
                              dataKey="angleSmallDeg"
                              name="θ_small(t) [Góc nhỏ] (°)"
                              stroke="#10b981"
                              strokeWidth={1.8}
                              strokeDasharray="5 3"
                              dot={false}
                              isAnimationActive={false}
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 2: Energy Conservation W_t, W_d, W */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Đồ thị Thế năng W_t = mgl(1 - cos θ), Động năng W_d và Cơ năng W [J]
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={pendulumOutput.timeSeries}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="timeSec" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="potentialEnergyExactJ"
                            name="Thế năng W_t [J]"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="kineticEnergyExactJ"
                            name="Động năng W_d [J]"
                            stroke="#10b981"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="totalMechanicalEnergyExactJ"
                            name="Cơ năng toàn phần W [J]"
                            stroke="#f59e0b"
                            strokeWidth={2}
                            strokeDasharray="4 3"
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 3: Period vs Length T(l) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Đồ thị Chu kỳ T theo Chiều dài dây l [m] (T ∝ √l)
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={pendulumOutput.periodVsLengthCurve}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="parameterValue"
                            tick={{ fontSize: 10 }}
                            label={{
                              value: 'l (m)',
                              position: 'insideBottomRight',
                              offset: -4,
                              fontSize: 10,
                            }}
                          />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <ReferenceLine
                            x={pendLengthM}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="smallAnglePeriodSec"
                            name="T₀ = 2π√(l/g) [s]"
                            stroke="#10b981"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="exactNonlinearPeriodSec"
                            name="T_exact(l, θ₀) [s]"
                            stroke="#4f46e5"
                            strokeWidth={2}
                            strokeDasharray="4 2"
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 4: Period vs Gravity T(g) */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      Đồ thị Chu kỳ T theo Gia tốc trọng trường g [m/s²] (T ∝ 1/√g)
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={pendulumOutput.periodVsGravityCurve}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="parameterValue"
                            tick={{ fontSize: 10 }}
                            label={{
                              value: 'g (m/s²)',
                              position: 'insideBottomRight',
                              offset: -4,
                              fontSize: 10,
                            }}
                          />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="smallAnglePeriodSec"
                            name="T₀ = 2π√(l/g) [s]"
                            stroke="#e11d48"
                            strokeWidth={2}
                            dot={{ r: 3 }}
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

          {/* -----------------------------------------------------------------
              MODULE 3: DAMPED AND FORCED OSCILLATIONS
              (problem_g11_damped_forced_oscillations)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g11_damped_forced_oscillations' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left Column: Controls */}
              <div className="xl:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-indigo-600" />
                      <span>Thông số Tắt dần & Cưỡng bức</span>
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                      {dampedForcedOutput.dampingRegime === 'underdamped'
                        ? 'b² < 4mk (Dưới tới hạn)'
                        : dampedForcedOutput.dampingRegime ===
                            'critically_damped'
                          ? 'b² = 4mk (Tới hạn)'
                          : dampedForcedOutput.dampingRegime === 'overdamped'
                            ? 'b² > 4mk (Quá tới hạn)'
                            : 'b = 0 (Không cản)'}
                    </span>
                  </div>

                  {/* Mode Selector: Free Damped vs Forced Driven */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 block">
                      Chế độ khảo sát:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setDfExcitationMode('free_damped')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          dfExcitationMode === 'free_damped'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Tắt dần tự do (F₀ = 0)
                      </button>
                      <button
                        onClick={() => setDfExcitationMode('forced_driven')}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          dfExcitationMode === 'forced_driven'
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        Dao động cưỡng bức (F₀ &gt; 0)
                      </button>
                    </div>
                  </div>

                  {/* Mass m */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Khối lượng <MathRenderer content="$m$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {dfMassKg.toFixed(2)} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={4.0}
                      step={0.1}
                      value={dfMassKg}
                      onChange={e => setDfMassKg(parseFloat(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Stiffness k */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Độ cứng lò xo <MathRenderer content="$k$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {dfStiffnessNPerM.toFixed(0)} N/m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={250}
                      step={5}
                      value={dfStiffnessNPerM}
                      onChange={e =>
                        setDfStiffnessNPerM(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Damping coefficient b + Quick Regime Buttons */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Hệ số cản nhớt <MathRenderer content="$b$" /> (b_crit ={' '}
                        {dampedForcedOutput.criticalDampingCoeffNsPerM.toFixed(1)}):
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {dfDampingCoeff.toFixed(1)} N·s/m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      step={0.5}
                      value={dfDampingCoeff}
                      onChange={e =>
                        setDfDampingCoeff(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        onClick={() =>
                          setDfDampingCoeff(
                            Number(
                              (
                                0.15 *
                                dampedForcedOutput.criticalDampingCoeffNsPerM
                              ).toFixed(1)
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                      >
                        Dưới tới hạn (b² &lt; 4mk)
                      </button>
                      <button
                        onClick={() =>
                          setDfDampingCoeff(
                            Number(
                              dampedForcedOutput.criticalDampingCoeffNsPerM.toFixed(
                                2
                              )
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                      >
                        Đúng tới hạn (b² = 4mk)
                      </button>
                      <button
                        onClick={() =>
                          setDfDampingCoeff(
                            Number(
                              (
                                1.6 *
                                dampedForcedOutput.criticalDampingCoeffNsPerM
                              ).toFixed(1)
                            )
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                      >
                        Quá tới hạn (b² &gt; 4mk)
                      </button>
                      <button
                        onClick={() => setDfDampingCoeff(0)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                      >
                        Giới hạn không cản (b = 0)
                      </button>
                    </div>
                  </div>

                  {/* Initial Displacement x0 */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Li độ ban đầu <MathRenderer content="$x_0$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {dfInitialDispCm.toFixed(1)} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={0.5}
                      value={dfInitialDispCm}
                      onChange={e =>
                        setDfInitialDispCm(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Driving Force F0 & Driving Frequency omega_d */}
                  {dfExcitationMode === 'forced_driven' && (
                    <div className="pt-2 border-t border-slate-100 space-y-3">
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700">
                            Biên độ ngoại lực <MathRenderer content="$F_0$" />:
                          </span>
                          <span className="text-rose-700 font-mono">
                            {dfDrivingForceN.toFixed(1)} N
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={25}
                          step={0.5}
                          value={dfDrivingForceN}
                          onChange={e =>
                            setDfDrivingForceN(parseFloat(e.target.value))
                          }
                          className="w-full accent-rose-600 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-bold">
                          <span className="text-slate-700">
                            Tần số góc ngoại lực{' '}
                            <MathRenderer content="$\omega_d$" />:
                          </span>
                          <span className="text-rose-700 font-mono">
                            {dfDrivingOmegaRadPerS.toFixed(2)} rad/s (
                            {dampedForcedOutput.drivingFrequencyHz.toFixed(2)} Hz)
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1.0}
                          max={22.0}
                          step={0.1}
                          value={dfDrivingOmegaRadPerS}
                          onChange={e =>
                            setDfDrivingOmegaRadPerS(parseFloat(e.target.value))
                          }
                          className="w-full accent-rose-600 cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  {/* Playback Controls */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Thời gian <MathRenderer content="$t$" />:
                      </span>
                      <span className="text-emerald-700 font-mono">
                        {dfTimeSec.toFixed(2)} s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={
                        dampedForcedOutput.trajectory[
                          dampedForcedOutput.trajectory.length - 1
                        ]?.timeSec ?? 5
                      }
                      step={0.02}
                      value={dfTimeSec}
                      onChange={e => {
                        setDfPlaying(false);
                        setDfTimeSec(parseFloat(e.target.value));
                      }}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => setDfPlaying(p => !p)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          dfPlaying
                            ? 'bg-amber-500 text-white'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        {dfPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Tạm dừng</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Chạy mô phỏng</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setDfPlaying(false);
                          setDfTimeSec(prev =>
                            Number(((prev + 0.15) % 5).toFixed(2))
                          );
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước +0,15 s</span>
                      </button>
                      <button
                        onClick={() => {
                          setDfPlaying(false);
                          setDfTimeSec(0);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Đặt lại t = 0</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Clear Distinction Between the 3 Frequencies Card */}
                <div className="bg-slate-900 text-white rounded-2xl p-4 border border-slate-800 space-y-2.5 text-xs">
                  <div className="font-extrabold text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      Phân biệt rõ 3 tần số góc đặc trưng của hệ
                    </span>
                  </div>
                  <div className="space-y-1.5 text-slate-200">
                    <div>
                      1. <strong>Tần số góc riêng không cản</strong>:{' '}
                      <MathRenderer
                        content={`$\\omega_0 = \\sqrt{\\frac{k}{m}} = ${dampedForcedOutput.naturalAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s}$`}
                      />
                    </div>
                    <div>
                      2. <strong>Tần số góc riêng tắt dần tự do</strong>:{' '}
                      <MathRenderer
                        content={
                          dampedForcedOutput.dampedNaturalAngularFrequencyRadPerS >
                          0
                            ? `$\\omega_d^{(\\text{natural})} = \\sqrt{\\omega_0^2 - \\beta^2} = ${dampedForcedOutput.dampedNaturalAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s}$`
                            : 'Không dao động ($b^2 \\ge 4mk$)'
                        }
                      />
                    </div>
                    <div>
                      3. <strong>Tần số góc ngoại lực cưỡng bức</strong>:{' '}
                      <MathRenderer
                        content={`$\\omega_d = ${dampedForcedOutput.drivingAngularFrequencyRadPerS.toFixed(3)}\\,\\text{rad/s}$ (quyết định tần số dao động ổn định)`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Mass-Spring-Damper-Driver SVG + Graphs */}
              <div className="xl:col-span-8 space-y-5">
                {/* Animated Mass-Spring-Damper with External Force */}
                <div className="bg-slate-950 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-indigo-300 uppercase tracking-wider">
                      Hệ Vật – Lò xo – Giảm chấn nhớt (b) – Ngoại lực tuần hoàn F(t) = F₀ cos(ω_d t)
                    </div>
                    <div className="text-xs font-mono text-emerald-300">
                      x(t) = {dampedForcedOutput.currentDisplacementCm.toFixed(2)}{' '}
                      cm • F(t) ={' '}
                      {dampedForcedOutput.currentDrivingForceN.toFixed(2)} N
                    </div>
                  </div>

                  {(() => {
                    const eqX = 340;
                    const dispPx = clampValue(
                      dampedForcedOutput.currentDisplacementCm * 8,
                      -160,
                      160
                    );
                    const massX = eqX + dispPx;
                    const wallX = 75;
                    const springEnd = massX - 30;
                    const coils = 10;
                    const stepX = (springEnd - wallX) / coils;
                    const pts: string[] = [`${wallX},88`];
                    for (let i = 1; i < coils; i++) {
                      pts.push(
                        `${(wallX + i * stepX).toFixed(1)},${
                          i % 2 === 1 ? 74 : 102
                        }`
                      );
                    }
                    pts.push(`${springEnd.toFixed(1)},88`);

                    const forcePx =
                      dfExcitationMode === 'forced_driven'
                        ? clampValue(
                            dampedForcedOutput.currentDrivingForceN * 5.5,
                            -95,
                            95
                          )
                        : 0;

                    return (
                      <svg
                        viewBox="0 0 640 205"
                        className="w-full h-auto bg-slate-900/90 rounded-xl border border-slate-800"
                      >
                        {/* Wall and Floor */}
                        <line
                          x1={55}
                          y1={155}
                          x2={590}
                          y2={155}
                          stroke="#475569"
                          strokeWidth={2}
                        />
                        <rect
                          x={58}
                          y={55}
                          width={17}
                          height={100}
                          fill="#334155"
                        />

                        {/* Equilibrium Line O */}
                        <line
                          x1={eqX}
                          y1={42}
                          x2={eqX}
                          y2={175}
                          stroke="#38bdf8"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                        />
                        <text
                          x={eqX}
                          y={34}
                          textAnchor="middle"
                          fill="#38bdf8"
                          fontSize={10.5}
                          fontWeight="bold"
                        >
                          VTCB O (x = 0)
                        </text>

                        {/* Upper Spring (k) */}
                        <polyline
                          points={pts.join(' ')}
                          fill="none"
                          stroke="#94a3b8"
                          strokeWidth={2.8}
                          strokeLinejoin="round"
                        />

                        {/* Lower Dashpot Damper (b) */}
                        <line
                          x1={wallX}
                          y1={130}
                          x2={wallX + 85}
                          y2={130}
                          stroke="#f59e0b"
                          strokeWidth={2.5}
                        />
                        <rect
                          x={wallX + 85}
                          y={118}
                          width={55}
                          height={24}
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth={2}
                        />
                        <line
                          x1={massX - 30}
                          y1={130}
                          x2={wallX + 112 + clampValue(dispPx * 0.15, -18, 18)}
                          y2={130}
                          stroke="#fbbf24"
                          strokeWidth={2.5}
                        />
                        <line
                          x1={wallX + 112 + clampValue(dispPx * 0.15, -18, 18)}
                          y1={121}
                          x2={wallX + 112 + clampValue(dispPx * 0.15, -18, 18)}
                          y2={139}
                          stroke="#fbbf24"
                          strokeWidth={3}
                        />
                        <text
                          x={wallX + 112}
                          y={112}
                          textAnchor="middle"
                          fill="#fbbf24"
                          fontSize={10}
                          fontWeight="bold"
                        >
                          Giảm chấn b = {dfDampingCoeff.toFixed(1)} N·s/m
                        </text>

                        {/* Mass Block */}
                        <rect
                          x={massX - 30}
                          y={70}
                          width={60}
                          height={83}
                          rx={8}
                          fill="#4f46e5"
                          stroke="#818cf8"
                          strokeWidth={2}
                        />
                        <text
                          x={massX}
                          y={115}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize={12}
                          fontWeight="bold"
                        >
                          m
                        </text>

                        {/* External Driving Force Vector F(t) */}
                        {dfExcitationMode === 'forced_driven' && (
                          <g>
                            <line
                              x1={massX}
                              y1={56}
                              x2={massX + forcePx}
                              y2={56}
                              stroke="#f43f5e"
                              strokeWidth={3.5}
                            />
                            <text
                              x={massX + forcePx * 0.5}
                              y={48}
                              textAnchor="middle"
                              fill="#fb7185"
                              fontSize={10.5}
                              fontWeight="bold"
                            >
                              F(t) ={' '}
                              {dampedForcedOutput.currentDrivingForceN.toFixed(1)}{' '}
                              N
                            </text>
                          </g>
                        )}
                      </svg>
                    );
                  })()}
                </div>

                {/* Summary Output Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-slate-500">
                      Hệ số tắt dần β = b/(2m)
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1 font-mono">
                      β = {dampedForcedOutput.dampingFactorBetaPerS.toFixed(2)} s⁻¹
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5 font-mono">
                      ζ = b/b_crit = {dampedForcedOutput.dampingRatioZeta.toFixed(2)}
                    </div>
                  </div>

                  <div className="bg-indigo-50/70 rounded-xl p-3.5 border border-indigo-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-indigo-800">
                      Tần số riêng tắt dần ω_d^(nat)
                    </div>
                    <div className="text-sm font-extrabold text-indigo-950 mt-1 font-mono">
                      {dampedForcedOutput.dampedNaturalAngularFrequencyRadPerS.toFixed(
                        3
                      )}{' '}
                      rad/s
                    </div>
                    <div className="text-[11px] text-indigo-700 mt-0.5 font-mono">
                      ω₀ ={' '}
                      {dampedForcedOutput.naturalAngularFrequencyRadPerS.toFixed(
                        2
                      )}{' '}
                      rad/s
                    </div>
                  </div>

                  <div className="bg-rose-50/70 rounded-xl p-3.5 border border-rose-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-rose-800">
                      Biên độ cưỡng bức ổn định A(ω_d)
                    </div>
                    <div className="text-sm font-extrabold text-rose-950 mt-1 font-mono">
                      {dampedForcedOutput.isUndampedSecularResonance
                        ? '∞ (Tăng tuyến tính)'
                        : `${dampedForcedOutput.steadyStateAmplitudeCm.toFixed(2)} cm`}
                    </div>
                    <div className="text-[11px] text-rose-700 mt-0.5 font-mono">
                      Độ trễ pha φ ={' '}
                      {dampedForcedOutput.steadyStatePhaseLagDeg.toFixed(1)}°
                    </div>
                  </div>

                  <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-emerald-800">
                      Đỉnh cộng hưởng biên độ ω_res
                    </div>
                    <div className="text-sm font-extrabold text-emerald-950 mt-1 font-mono">
                      {dampedForcedOutput.hasDisplacementResonancePeak
                        ? `${dampedForcedOutput.displacementResonanceOmegaRadPerS.toFixed(3)} rad/s`
                        : '0 rad/s (Biên tĩnh)'}
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5 font-mono">
                      A_max ={' '}
                      {dampedForcedOutput.peakDisplacementAmplitudeCm.toFixed(2)}{' '}
                      cm
                    </div>
                  </div>
                </div>

                {/* Graphs: Displacement & Envelope + Regime Comparison + Frequency Response */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Graph 1: Displacement x(t) & Amplitude Envelope */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      {dfExcitationMode === 'forced_driven'
                        ? 'Đồ thị Đáp ứng tổng x(t) = x_transient(t) + x_steady(t) và Đường bao [cm]'
                        : 'Đồ thị Dao động tắt dần tự do x(t) và Đường bao biên độ ±A₀e^(-βt) [cm]'}
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={dampedForcedOutput.trajectory}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="timeSec" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <ReferenceLine
                            x={Number(
                              dampedForcedOutput.evaluatedTimeSec.toFixed(3)
                            )}
                            stroke="#f59e0b"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="totalResponseCm"
                            name="Li độ tổng x(t) [cm]"
                            stroke="#4f46e5"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          {dfExcitationMode === 'forced_driven' && (
                            <Line
                              type="monotone"
                              dataKey="steadyStateForcedCm"
                              name="Nghiệm dừng x_steady(t) [cm]"
                              stroke="#e11d48"
                              strokeWidth={1.6}
                              strokeDasharray="4 2"
                              dot={false}
                              isAnimationActive={false}
                            />
                          )}
                          <Line
                            type="monotone"
                            dataKey="upperEnvelopeCm"
                            name="Đường bao trên +A(t) [cm]"
                            stroke="#f59e0b"
                            strokeWidth={1.4}
                            strokeDasharray="3 3"
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="lowerEnvelopeCm"
                            name="Đường bao dưới -A(t) [cm]"
                            stroke="#f59e0b"
                            strokeWidth={1.4}
                            strokeDasharray="3 3"
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 2: Comparison of 3 Damping Regimes */}
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      So sánh 3 chế độ cản: Dưới tới hạn (ζ = 0,15), Tới hạn (ζ = 1,0), Quá tới hạn (ζ = 1,8)
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={dampedForcedOutput.trajectory}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="timeSec" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="underdampedRefCm"
                            name="Dưới tới hạn (b² < 4mk)"
                            stroke="#3b82f6"
                            strokeWidth={1.9}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="criticallyDampedRefCm"
                            name="Tới hạn (b² = 4mk)"
                            stroke="#10b981"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="overdampedRefCm"
                            name="Quá tới hạn (b² > 4mk)"
                            stroke="#f43f5e"
                            strokeWidth={1.9}
                            strokeDasharray="4 2"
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

          {/* -----------------------------------------------------------------
              MODULE 4: MECHANICAL RESONANCE (problem_g11_mechanical_resonance)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g11_mechanical_resonance' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Left Column: Controls */}
              <div className="xl:col-span-4 space-y-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-indigo-600" />
                      <span>Điều khiển Cộng hưởng cơ học</span>
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        resonanceOutput.isAtTrueDisplacementResonancePeak
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {resonanceOutput.isAtTrueDisplacementResonancePeak
                        ? 'Đang ở Đỉnh cộng hưởng ω_res'
                        : `ω_d / ω₀ = ${resonanceOutput.frequencyRatioOmegaToOmega0.toFixed(2)}`}
                    </span>
                  </div>

                  {/* Mass m & Stiffness k (adjusting natural frequency omega_0) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Khối lượng <MathRenderer content="$m$" /> (ω₀ ={' '}
                        {resonanceOutput.naturalAngularFrequencyRadPerS.toFixed(2)}{' '}
                        rad/s):
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {resMassKg.toFixed(2)} kg
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={4.0}
                      step={0.05}
                      value={resMassKg}
                      onChange={e => setResMassKg(parseFloat(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Độ cứng lò xo <MathRenderer content="$k$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {resStiffnessNPerM.toFixed(0)} N/m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={250}
                      step={5}
                      value={resStiffnessNPerM}
                      onChange={e =>
                        setResStiffnessNPerM(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Driving Angular Frequency omega_d + Quick Match Buttons */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Tần số góc ngoại lực <MathRenderer content="$\omega_d$" />:
                      </span>
                      <span className="text-rose-700 font-mono">
                        {resDrivingOmegaRadPerS.toFixed(2)} rad/s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={Number(
                        (
                          2.15 * resonanceOutput.naturalAngularFrequencyRadPerS
                        ).toFixed(1)
                      )}
                      step={0.05}
                      value={resDrivingOmegaRadPerS}
                      onChange={e => {
                        setResSweepPlaying(false);
                        setResDrivingOmegaRadPerS(parseFloat(e.target.value));
                      }}
                      className="w-full accent-rose-600 cursor-pointer"
                    />
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        onClick={() => {
                          setResSweepPlaying(false);
                          if (resonanceOutput.hasPositiveResonancePeak) {
                            setResDrivingOmegaRadPerS(
                              Number(
                                resonanceOutput.resonancePeakAngularFrequencyRadPerS.toFixed(
                                  3
                                )
                              )
                            );
                          }
                        }}
                        disabled={!resonanceOutput.hasPositiveResonancePeak}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Đặt ω_d = ω_res (
                        {resonanceOutput.resonancePeakAngularFrequencyRadPerS.toFixed(
                          2
                        )}
                        )
                      </button>
                      <button
                        onClick={() => {
                          setResSweepPlaying(false);
                          setResDrivingOmegaRadPerS(
                            Number(
                              resonanceOutput.naturalAngularFrequencyRadPerS.toFixed(
                                3
                              )
                            )
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Đặt ω_d = ω₀ (
                        {resonanceOutput.naturalAngularFrequencyRadPerS.toFixed(
                          2
                        )}
                        )
                      </button>
                    </div>
                  </div>

                  {/* Damping Coefficient b */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Hệ số cản <MathRenderer content="$b$" /> (Ngưỡng √(2mk) ={' '}
                        {resonanceOutput.maxDampingForPositivePeakNsPerM.toFixed(
                          1
                        )}
                        ):
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {resDampingCoeff.toFixed(1)} N·s/m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      step={0.5}
                      value={resDampingCoeff}
                      onChange={e =>
                        setResDampingCoeff(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        onClick={() => setResDampingCoeff(2.0)}
                        className="px-2 py-1 rounded bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                      >
                        Cản nhỏ (b = 2)
                      </button>
                      <button
                        onClick={() => setResDampingCoeff(6.0)}
                        className="px-2 py-1 rounded bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                      >
                        Cản vừa (b = 6)
                      </button>
                      <button
                        onClick={() => setResDampingCoeff(16.0)}
                        className="px-2 py-1 rounded bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer"
                      >
                        Cản lớn (b = 16)
                      </button>
                    </div>
                  </div>

                  {/* Driving Force Amplitude F0 */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700">
                        Biên độ ngoại lực <MathRenderer content="$F_0$" />:
                      </span>
                      <span className="text-indigo-700 font-mono">
                        {resDrivingForceN.toFixed(1)} N
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={25}
                      step={0.5}
                      value={resDrivingForceN}
                      onChange={e =>
                        setResDrivingForceN(parseFloat(e.target.value))
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>

                  {/* Automatic Frequency Sweep & Oscillator Animation Controls */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                    <button
                      onClick={() => setResSweepPlaying(p => !p)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                        resSweepPlaying
                          ? 'bg-amber-500 text-white'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {resSweepPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Dừng quét ω</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Quét tự động tần số ω</span>
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => setResOscillatorPlaying(p => !p)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                        resOscillatorPlaying
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>
                        {resOscillatorPlaying
                          ? 'Đang chạy dao động'
                          : 'Chạy hoạt cảnh vật'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Scientific Explanation Card: Resonance vs Equal Frequencies */}
                <div className="bg-amber-50/90 rounded-2xl p-4 border border-amber-200 space-y-2 text-xs text-amber-950">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      Phân biệt Đỉnh cộng hưởng biên độ ω_res với ω_d = ω₀
                    </span>
                  </div>
                  <p className="leading-relaxed">
                    {resonanceOutput.resonanceExplanationVi}
                  </p>
                </div>
              </div>

              {/* Right Column: Resonance Curve A(omega) + Animated Oscillator Comparison */}
              <div className="xl:col-span-8 space-y-5">
                {/* Main Resonance Response Curve A(omega) */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Đường cong Cộng hưởng cơ A(ω) [cm] — So sánh các mức lực cản b
                      </h3>
                      <p className="text-xs text-slate-500">
                        Đường thẳng đứng màu xanh lá: Đỉnh cực đại{' '}
                        <MathRenderer content="$\omega_{\text{res}} = \sqrt{\omega_0^2 - 2\beta^2}$" />{' '}
                        • Đường tím: Tần số riêng{' '}
                        <MathRenderer content="$\omega_0 = \sqrt{k/m}$" /> • Đường
                        đỏ: Tần số đang kích thích{' '}
                        <MathRenderer content="$\omega_d$" />
                      </p>
                    </div>
                  </div>

                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={resonanceOutput.responseCurve}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis
                          dataKey="omegaRadPerS"
                          type="number"
                          domain={['auto', 'auto']}
                          tick={{ fontSize: 10 }}
                          label={{
                            value: 'ω (rad/s)',
                            position: 'insideBottomRight',
                            offset: -4,
                            fontSize: 11,
                          }}
                        />
                        <YAxis
                          tick={{ fontSize: 10 }}
                          label={{
                            value: 'Biên độ A(ω) [cm]',
                            angle: -90,
                            position: 'insideLeft',
                            fontSize: 11,
                          }}
                        />
                        <Tooltip />
                        {/* Natural frequency marker omega_0 */}
                        <ReferenceLine
                          x={Number(
                            resonanceOutput.naturalAngularFrequencyRadPerS.toFixed(
                              3
                            )
                          )}
                          stroke="#8b5cf6"
                          strokeDasharray="4 4"
                          strokeWidth={1.8}
                        />
                        {/* True displacement resonance peak marker omega_res */}
                        {resonanceOutput.hasPositiveResonancePeak && (
                          <ReferenceLine
                            x={Number(
                              resonanceOutput.resonancePeakAngularFrequencyRadPerS.toFixed(
                                3
                              )
                            )}
                            stroke="#10b981"
                            strokeWidth={2}
                          />
                        )}
                        {/* Current driving frequency marker omega_d */}
                        <ReferenceLine
                          x={Number(
                            resonanceOutput.drivingAngularFrequencyRadPerS.toFixed(
                              3
                            )
                          )}
                          stroke="#e11d48"
                          strokeWidth={2}
                        />
                        <Line
                          type="monotone"
                          dataKey="amplitudeLowDampingCm"
                          name="Cản nhỏ (ζ = 0,10)"
                          stroke="#94a3b8"
                          strokeWidth={1.6}
                          strokeDasharray="4 2"
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="amplitudeMediumDampingCm"
                          name="Cản trung bình (ζ = 0,30)"
                          stroke="#38bdf8"
                          strokeWidth={1.6}
                          strokeDasharray="3 3"
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="amplitudeHighDampingCm"
                          name="Cản lớn (ζ = 0,85 - Không có đỉnh)"
                          stroke="#f59e0b"
                          strokeWidth={1.6}
                          strokeDasharray="2 2"
                          dot={false}
                          isAnimationActive={false}
                        />
                        <Line
                          type="monotone"
                          dataKey="amplitudeCurrentCm"
                          name={`Đường cong hiện tại (b = ${resDampingCoeff.toFixed(1)} N·s/m)`}
                          stroke="#4f46e5"
                          strokeWidth={2.8}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 4 Metric Comparison Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-slate-500">
                      Tần số riêng ω₀ = √(k/m)
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1 font-mono">
                      ω₀ ={' '}
                      {resonanceOutput.naturalAngularFrequencyRadPerS.toFixed(3)}{' '}
                      rad/s
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5 font-mono">
                      A(ω₀) ={' '}
                      {resonanceOutput.isIdealUndampedLimit
                        ? '∞'
                        : `${resonanceOutput.amplitudeAtNaturalFrequencyCm.toFixed(2)} cm`}
                    </div>
                  </div>

                  <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-emerald-800">
                      Tần số đỉnh ω_res = √(ω₀² - 2β²)
                    </div>
                    <div className="text-sm font-extrabold text-emerald-950 mt-1 font-mono">
                      {resonanceOutput.hasPositiveResonancePeak
                        ? `${resonanceOutput.resonancePeakAngularFrequencyRadPerS.toFixed(3)} rad/s`
                        : '0 rad/s (Không có đỉnh > 0)'}
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5 font-mono">
                      A_max ={' '}
                      {resonanceOutput.isIdealUndampedLimit
                        ? '∞'
                        : `${resonanceOutput.resonancePeakAmplitudeCm.toFixed(2)} cm`}
                    </div>
                  </div>

                  <div className="bg-rose-50/70 rounded-xl p-3.5 border border-rose-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-rose-800">
                      Tại tần số đang xét ω_d
                    </div>
                    <div className="text-sm font-extrabold text-rose-950 mt-1 font-mono">
                      ω_d ={' '}
                      {resonanceOutput.drivingAngularFrequencyRadPerS.toFixed(2)}{' '}
                      rad/s
                    </div>
                    <div className="text-[11px] text-rose-700 mt-0.5 font-mono">
                      A(ω_d) ={' '}
                      {resonanceOutput.isIdealUndampedLimit &&
                      resonanceOutput.isAtFrequencyEqualityOmegaEqualsOmega0
                        ? '∞ (Tăng tuyến tính)'
                        : `${resonanceOutput.currentSteadyAmplitudeCm.toFixed(2)} cm`}
                    </div>
                  </div>

                  <div className="bg-amber-50/70 rounded-xl p-3.5 border border-amber-200 shadow-2xs">
                    <div className="text-[11px] font-bold text-amber-800">
                      Độ lệch tĩnh A(0) = F₀/k
                    </div>
                    <div className="text-sm font-extrabold text-amber-950 mt-1 font-mono">
                      A(0) ={' '}
                      {resonanceOutput.staticDeflectionAmplitudeCm.toFixed(2)} cm
                    </div>
                    <div className="text-[11px] text-amber-700 mt-0.5 font-mono">
                      Hệ số khuếch đại A/A(0) ={' '}
                      {(
                        resonanceOutput.currentSteadyAmplitudeCm /
                        Math.max(
                          1e-6,
                          resonanceOutput.staticDeflectionAmplitudeCm
                        )
                      ).toFixed(2)}
                      ×
                    </div>
                  </div>
                </div>

                {/* Live Visual Comparison SVG of Oscillator Amplitude at Current omega_d vs Peak omega_res */}
                <div className="bg-slate-950 text-white rounded-2xl p-4 border border-slate-800 space-y-2">
                  <div className="text-xs font-extrabold text-indigo-300 uppercase tracking-wider">
                    So sánh trực quan biên độ dao động tại ω_d hiện tại vs tại đỉnh cộng hưởng ω_res
                  </div>
                  {(() => {
                    const curAmpPx = clampValue(
                      resonanceOutput.currentSteadyAmplitudeCm * 3.2,
                      6,
                      150
                    );
                    const peakAmpPx = clampValue(
                      resonanceOutput.resonancePeakAmplitudeCm * 3.2,
                      6,
                      150
                    );
                    const curX =
                      320 +
                      curAmpPx *
                        Math.cos(
                          resonanceOutput.drivingAngularFrequencyRadPerS *
                            resAnimTimeSec -
                            resonanceOutput.currentPhaseLagRad
                        );
                    const peakOmega =
                      resonanceOutput.resonancePeakAngularFrequencyRadPerS > 0
                        ? resonanceOutput.resonancePeakAngularFrequencyRadPerS
                        : resonanceOutput.naturalAngularFrequencyRadPerS;
                    const peakX =
                      320 +
                      peakAmpPx *
                        Math.cos(peakOmega * resAnimTimeSec - Math.PI / 2);

                    return (
                      <svg
                        viewBox="0 0 640 135"
                        className="w-full h-auto bg-slate-900/90 rounded-xl border border-slate-800"
                      >
                        <line
                          x1={320}
                          y1={12}
                          x2={320}
                          y2={125}
                          stroke="#38bdf8"
                          strokeDasharray="4 4"
                          strokeWidth={1.4}
                        />
                        {/* Track 1: Current omega_d */}
                        <text
                          x={16}
                          y={44}
                          fill="#f43f5e"
                          fontSize={11}
                          fontWeight="bold"
                        >
                          Tại ω_d ={' '}
                          {resonanceOutput.drivingAngularFrequencyRadPerS.toFixed(
                            2
                          )}{' '}
                          rad/s:
                        </text>
                        <line
                          x1={320 - curAmpPx}
                          y1={40}
                          x2={320 + curAmpPx}
                          y2={40}
                          stroke="#f43f5e"
                          strokeWidth={4}
                          opacity={0.35}
                        />
                        <circle cx={curX} cy={40} r={11} fill="#f43f5e" />

                        {/* Track 2: Resonance Peak omega_res */}
                        <text
                          x={16}
                          y={96}
                          fill="#10b981"
                          fontSize={11}
                          fontWeight="bold"
                        >
                          Tại đỉnh ω_res ={' '}
                          {resonanceOutput.resonancePeakAngularFrequencyRadPerS.toFixed(
                            2
                          )}{' '}
                          rad/s:
                        </text>
                        <line
                          x1={320 - peakAmpPx}
                          y1={92}
                          x2={320 + peakAmpPx}
                          y2={92}
                          stroke="#10b981"
                          strokeWidth={4}
                          opacity={0.35}
                        />
                        <circle cx={peakX} cy={92} r={11} fill="#10b981" />
                      </svg>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          TAB 2: MODULE-SPECIFIC PROBLEM VARIATIONS (16 VARIATIONS TOTAL)
         ===================================================================== */}
      {activeTab === 'variations' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                4 Biến thể bài toán trọng tâm — {activeMeta.fullTitleVi}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Mỗi biến thể nạp một bộ thông số vật lý chuẩn xác, cập nhật trực
                tiếp bộ giải và chuyển về Tab 1 để khảo sát thực nghiệm.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold shrink-0">
              4 / 16 Biến thể Chuyên đề Dao động cơ
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {moduleVariations.map(v => (
              <div
                key={v.id}
                className="rounded-2xl p-5 border border-slate-200 bg-slate-50/60 hover:border-indigo-400 transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <span className="inline-block px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[11px] font-bold">
                    {v.badgeVi}
                  </span>
                  <h4 className="text-sm font-extrabold text-slate-900 leading-snug">
                    {v.titleVi}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {v.descriptionVi}
                  </p>
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs">
                    <MathRenderer content={`$$${v.formulaLatex}$$`} />
                  </div>
                </div>

                <button
                  onClick={v.applyPreset}
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold transition cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <span>Nạp kịch bản này vào Phòng Mô phỏng (Tab 1)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: THPTQG PRACTICE QUESTIONS (MODE A, MODE B, MODE C)
         ===================================================================== */}
      {activeTab === 'practice' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                Dạng bài luyện tập theo cấu trúc THPTQG
              </div>
              <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                Hệ thống 8 câu hỏi chuẩn cấu trúc mới — {activeMeta.fullTitleVi}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Gồm 3 câu Trắc nghiệm 4 lựa chọn (Mode A), 2 câu Đúng/Sai 4 mệnh
                đề độc lập a/b/c/d (Mode B) và 3 câu Trả lời ngắn có dung sai
                số học (Mode C).
              </p>
            </div>
          </div>

          {/* MODE A: 3 MULTIPLE-CHOICE QUESTIONS */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <h4 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2.5">
              PHẦN I (Mode A) — Câu hỏi trắc nghiệm nhiều phương án lựa chọn (3 câu)
            </h4>
            <div className="space-y-4">
              {practiceQuestionSet.modeAQuestions.map((q, idx) => {
                const chosen = selectedMcAnswers[q.id];
                const isCorrect = chosen === q.correctKey;
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="text-xs font-extrabold text-indigo-700">
                      Câu {idx + 1} (Mode A):
                    </div>
                    <div className="text-xs sm:text-sm text-slate-900 leading-relaxed">
                      <MathRenderer content={q.promptLatex} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map(opt => {
                        const isOptSelected = chosen === opt.key;
                        return (
                          <button
                            key={opt.key}
                            onClick={() =>
                              setSelectedMcAnswers(prev => ({
                                ...prev,
                                [q.id]: opt.key,
                              }))
                            }
                            className={`p-3 rounded-xl border text-left text-xs transition cursor-pointer flex items-start gap-2 ${
                              isOptSelected
                                ? opt.key === q.correctKey
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold'
                                  : 'bg-rose-50 border-rose-500 text-rose-950 font-bold'
                                : 'bg-white border-slate-200 hover:border-indigo-400 text-slate-800'
                            }`}
                          >
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-extrabold shrink-0">
                              {opt.key}
                            </span>
                            <div className="leading-relaxed">
                              <MathRenderer content={opt.labelLatex} />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {chosen && (
                      <div
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-rose-50 border-rose-300 text-rose-950'
                        }`}
                      >
                        <div className="font-extrabold flex items-center gap-1.5">
                          {isCorrect ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>Chính xác! Đáp án đúng là {q.correctKey}.</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4 text-rose-600" />
                              <span>
                                Chưa chính xác. Đáp án đúng là {q.correctKey}.
                              </span>
                            </>
                          )}
                        </div>
                        <div className="leading-relaxed">
                          <MathRenderer content={q.explanationLatex} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* MODE B: 2 TRUE/FALSE QUESTIONS (4 STATEMENTS EACH) */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <h4 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2.5">
              PHẦN II (Mode B) — Câu hỏi trắc nghiệm Đúng / Sai (2 câu × 4 mệnh đề a, b, c, d)
            </h4>
            <div className="space-y-5">
              {practiceQuestionSet.modeBQuestions.map((q, idx) => {
                const ansMap = selectedTfAnswers[q.id] ?? {};
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="text-xs font-extrabold text-indigo-700">
                      Câu {idx + 1} (Mode B):
                    </div>
                    <div className="text-xs sm:text-sm text-slate-900 leading-relaxed">
                      <MathRenderer content={q.stemLatex} />
                    </div>
                    <div className="space-y-2.5">
                      {q.statements.map(st => {
                        const userChoice = ansMap[st.key];
                        const hasAnswered = userChoice !== undefined;
                        const isStCorrect = userChoice === st.isTrue;
                        return (
                          <div
                            key={st.key}
                            className="p-3 rounded-xl bg-white border border-slate-200 space-y-2"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="text-xs text-slate-900 leading-relaxed">
                                <span className="font-extrabold text-indigo-700 mr-1.5">
                                  {st.key})
                                </span>
                                <MathRenderer content={st.statementLatex} />
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  onClick={() =>
                                    setSelectedTfAnswers(prev => ({
                                      ...prev,
                                      [q.id]: {
                                        ...(prev[q.id] ?? {}),
                                        [st.key]: true,
                                      },
                                    }))
                                  }
                                  className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                                    userChoice === true
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  Đúng
                                </button>
                                <button
                                  onClick={() =>
                                    setSelectedTfAnswers(prev => ({
                                      ...prev,
                                      [q.id]: {
                                        ...(prev[q.id] ?? {}),
                                        [st.key]: false,
                                      },
                                    }))
                                  }
                                  className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                                    userChoice === false
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  Sai
                                </button>
                              </div>
                            </div>
                            {hasAnswered && (
                              <div
                                className={`p-2.5 rounded-lg text-xs ${
                                  isStCorrect
                                    ? 'bg-emerald-50 text-emerald-950 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-950 border border-rose-200'
                                }`}
                              >
                                <MathRenderer content={st.explanationLatex} />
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
          </div>

          {/* MODE C: 3 SHORT-ANSWER NUMERICAL QUESTIONS */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <h4 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2.5">
              PHẦN III (Mode C) — Câu hỏi trắc nghiệm trả lời ngắn (3 câu • Hỗ trợ dấu phẩy & dấu chấm thập phân)
            </h4>
            <div className="space-y-4">
              {practiceQuestionSet.modeCQuestions.map((q, idx) => {
                const rawVal = shortAnswerInputs[q.id] ?? '';
                const isSubmitted = Boolean(shortAnswerSubmitted[q.id]);
                const validation = validateMechanicalOscillationShortAnswer(
                  rawVal,
                  q.expectedValue,
                  q.tolerance
                );
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="text-xs font-extrabold text-indigo-700">
                      Câu {idx + 1} (Mode C):
                    </div>
                    <div className="text-xs sm:text-sm text-slate-900 leading-relaxed">
                      <MathRenderer content={q.promptLatex} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rawVal}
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
                        placeholder={`Nhập số (${q.unitVi})...`}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-900 w-48"
                      />
                      <span className="text-xs font-bold text-slate-600">
                        Đơn vị: {q.unitVi} (Dung sai ±{q.tolerance})
                      </span>
                      <button
                        onClick={() =>
                          setShortAnswerSubmitted(prev => ({
                            ...prev,
                            [q.id]: true,
                          }))
                        }
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer transition"
                      >
                        Kiểm tra đáp số
                      </button>
                    </div>
                    {isSubmitted && (
                      <div
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          validation.isCorrect
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-rose-50 border-rose-300 text-rose-950'
                        }`}
                      >
                        <div className="font-extrabold">
                          {validation.isCorrect
                            ? `Chính xác! Đáp số chuẩn: ${q.expectedValue} ${q.unitVi}.`
                            : `Chưa chính xác. Đáp số chuẩn là ${q.expectedValue} ${q.unitVi} (±${q.tolerance}).`}
                        </div>
                        <div className="leading-relaxed">
                          <MathRenderer content={q.explanationLatex} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: 8-STEP GUIDED SOLUTION & COMMON MISTAKES
         ===================================================================== */}
      {activeTab === 'solutions' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Phương pháp giải 8 bước chuẩn SI — {activeMeta.fullTitleVi}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Lời giải tự động cập nhật theo thông số thực nghiệm hiện tại ở
                  Tab 1.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() =>
                    setExpandedSteps({
                      1: true,
                      2: true,
                      3: true,
                      4: true,
                      5: true,
                      6: true,
                      7: true,
                      8: true,
                    })
                  }
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold cursor-pointer"
                >
                  Mở tất cả 8 bước
                </button>
                <button
                  onClick={() => setExpandedSteps({})}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Thu gọn tất cả
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {guidedSolution.steps.map(st => {
                const isOpen = Boolean(expandedSteps[st.stepNumber]);
                return (
                  <div
                    key={st.stepNumber}
                    className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50/60"
                  >
                    <button
                      onClick={() =>
                        setExpandedSteps(prev => ({
                          ...prev,
                          [st.stepNumber]: !prev[st.stepNumber],
                        }))
                      }
                      className="w-full p-3.5 text-left flex items-center justify-between gap-3 bg-white hover:bg-slate-50 transition cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {st.titleVi}
                      </span>
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="p-4 border-t border-slate-200 space-y-2.5 text-xs text-slate-700">
                        <p className="leading-relaxed">{st.contentVi}</p>
                        <div className="p-3 rounded-xl bg-white border border-slate-200">
                          <MathRenderer content={`$$${st.formulaLatex}$$`} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Common Exam Mistakes Warning Box */}
          <div className="bg-amber-50/90 rounded-2xl p-5 border border-amber-200 space-y-3">
            <h4 className="text-sm font-extrabold text-amber-950 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Cảnh báo các sai lầm thường gặp trong phòng thi THPTQG</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {guidedSolution.commonMistakes.map(m => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl bg-white border border-amber-200 space-y-1.5 text-xs"
                >
                  <div className="font-extrabold text-rose-800">
                    ❌ Sai lầm: {m.mistakeTitleVi}
                  </div>
                  <div className="text-slate-600 leading-relaxed">
                    <strong>Nguyên nhân:</strong> {m.whyWrongVi}
                  </div>
                  <div className="text-emerald-900 font-medium leading-relaxed">
                    <strong>✅ Nguyên tắc đúng:</strong> {m.correctPrincipleVi}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
