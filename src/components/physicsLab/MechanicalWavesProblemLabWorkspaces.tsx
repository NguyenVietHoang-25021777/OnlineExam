import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  HelpCircle,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  StepForward,
  Volume2,
  Waves,
  XCircle,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MathRenderer } from '../common/MathRenderer';
import {
  MechanicalWaveModuleId,
  SoundPropagationMedium,
  StandingWaveBoundaryMode,
  generateMechanicalWaveGuidedSolution,
  generateMechanicalWavePracticeQuestions,
  solveProblemMechanicalWavePropagation,
  solveProblemSoundWavesResonance,
  solveProblemStandingWaves,
  solveProblemWaveInterference,
  validateMechanicalWaveShortAnswer,
} from './physicsEngine';

export interface MechanicalWavesProblemLabWorkspaceProps {
  moduleId: MechanicalWaveModuleId;
  onBack: () => void;
  onOpenCanonicalExperiment?: (experimentId: string) => void;
}

type WorkspaceTab = 'simulation' | 'variations' | 'practice' | 'solution';
type PracticeModeTab = 'A' | 'B' | 'C';

interface MechanicalWaveVariationPreset {
  id: string;
  titleVi: string;
  subtitleVi: string;
  descriptionVi: string;
  badgeVi: string;
  apply: () => void;
}

const MODULE_META: Record<
  MechanicalWaveModuleId,
  {
    titleVi: string;
    subtitleVi: string;
    canonicalId: string;
    canonicalLabelVi: string;
    gradeBadge: string;
    summaryFormulaLatex: string;
  }
> = {
  problem_g11_mechanical_wave_propagation: {
    titleVi: 'Sự truyền sóng cơ và phương trình sóng',
    subtitleVi:
      'Khảo sát phương trình sóng u(x,t) = A cos(ωt ∓ kx + φ₀), độ lệch pha Δφ = 2πΔd/λ và phân biệt tốc độ truyền sóng v = λf với vận tốc dao động phần tử v_u = ∂u/∂t.',
    canonicalId: 'exp_wave_interference_diffraction',
    canonicalLabelVi: 'Sóng cơ và sự truyền sóng (Vật lí 11 KNTT)',
    gradeBadge: 'Lớp 11 • Chương II: Sóng',
    summaryFormulaLatex:
      'v = \\lambda f = \\frac{\\lambda}{T},\\quad u(x,t) = A\\cos\\left(\\omega t \\mp \\frac{2\\pi x}{\\lambda} + \\varphi_0\\right),\\quad \\Delta\\varphi = \\frac{2\\pi \\Delta d}{\\lambda},\\quad v_{u,\\max} = \\omega A \\ne v',
  },
  problem_g11_wave_interference: {
    titleVi: 'Giao thoa sóng cơ từ hai nguồn kết hợp',
    subtitleVi:
      'Khảo sát trường giao thoa hai nguồn cùng pha, ngược pha, lệch pha bất kỳ hoặc khác biên độ (A₁ ≠ A₂); đếm số vân cực đại và cực tiểu trên đoạn nối hai nguồn S₁S₂.',
    canonicalId: 'exp_wave_interference_diffraction',
    canonicalLabelVi: 'Thí nghiệm Giao thoa sóng nước (exp_6_wave_interference)',
    gradeBadge: 'Lớp 11 • Chương II: Sóng',
    summaryFormulaLatex:
      '\\Delta d = d_2 - d_1,\\quad \\Delta\\varphi = \\frac{2\\pi(d_2 - d_1)}{\\lambda} - (\\varphi_2 - \\varphi_1),\\quad A_M = \\sqrt{A_1^2 + A_2^2 + 2A_1 A_2\\cos\\Delta\\varphi}',
  },
  problem_g11_standing_waves: {
    titleVi: 'Sóng dừng trên dây đàn hồi và trong cột khí',
    subtitleVi:
      'Khảo sát điều kiện sóng dừng hai đầu cố định (L = nλ/2), ống khí hai đầu hở (L = nλ/2) và một đầu kín – một đầu hở (L = (2n - 1)λ/4); cấu trúc nút – bụng và dãy họa âm.',
    canonicalId: 'exp_standing_waves_string',
    canonicalLabelVi: 'Thí nghiệm Sóng dừng trên dây (exp_7_standing_waves)',
    gradeBadge: 'Lớp 11 • Chương II: Sóng',
    summaryFormulaLatex:
      'u(x,t) = 2A\\sin(kx)\\cos(\\omega t),\\quad L_{\\text{cđ-cđ}} = n\\frac{\\lambda}{2},\\quad L_{\\text{kín-hở}} = (2n - 1)\\frac{\\lambda}{4},\\quad v_{\\text{dây}} = \\sqrt{\\frac{T}{\\mu}}',
  },
  problem_g11_sound_waves_acoustic_resonance: {
    titleVi: 'Sóng âm, cường độ âm (dB) và cộng hưởng âm',
    subtitleVi:
      'Khảo sát tốc độ truyền âm theo môi trường và nhiệt độ, quy luật giảm cường độ âm I = P/(4πr²), thang đo mức cường độ âm L = 10 log₁₀(I/I₀) và cộng hưởng trong ống khí.',
    canonicalId: 'exp_planned_g11_sound_waves',
    canonicalLabelVi: 'Thí nghiệm Sóng âm & Cộng hưởng âm (exp_planned_g11_sound_waves)',
    gradeBadge: 'Lớp 11 • Chương II: Sóng',
    summaryFormulaLatex:
      'I = \\frac{P}{4\\pi r^2},\\quad L(\\text{dB}) = 10\\log_{10}\\left(\\frac{I}{I_0}\\right),\\quad L_2 - L_1 = 20\\log_{10}\\left(\\frac{r_1}{r_2}\\right),\\quad v_{\\text{kk}} = 331 + 0{,}6 T_C',
  },
};

export const MechanicalWavesProblemLabWorkspace: React.FC<
  MechanicalWavesProblemLabWorkspaceProps
> = ({ moduleId, onBack, onOpenCanonicalExperiment }) => {
  const meta = MODULE_META[moduleId];

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('simulation');
  const [practiceMode, setPracticeMode] = useState<PracticeModeTab>('A');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [simTimeSec, setSimTimeSec] = useState<number>(0.15);

  // --------------------------------------------------------------------------
  // MODULE 1 STATE: Mechanical Wave Propagation
  // --------------------------------------------------------------------------
  const [propAmplitudeCm, setPropAmplitudeCm] = useState<number>(4);
  const [propFrequencyHz, setPropFrequencyHz] = useState<number>(2);
  const [propWaveSpeedMps, setPropWaveSpeedMps] = useState<number>(4);
  const [propLockMode, setPropLockMode] = useState<'lock_v' | 'lock_lambda'>('lock_v');
  const [propLockedWavelengthM, setPropLockedWavelengthM] = useState<number>(2);
  const [propInitialPhaseDeg, setPropInitialPhaseDeg] = useState<number>(0);
  const [propDirection, setPropDirection] = useState<'positive_x' | 'negative_x'>('positive_x');
  const [propVisualType, setPropVisualType] = useState<'transverse' | 'longitudinal'>('transverse');
  const [propPoint1XM, setPropPoint1XM] = useState<number>(1.0);
  const [propPoint2XM, setPropPoint2XM] = useState<number>(2.0);

  // --------------------------------------------------------------------------
  // MODULE 2 STATE: Mechanical Wave Interference
  // --------------------------------------------------------------------------
  const [intSourceSeparationCm, setIntSourceSeparationCm] = useState<number>(16);
  const [intFrequencyHz, setIntFrequencyHz] = useState<number>(10);
  const [intWaveSpeedCmPerS, setIntWaveSpeedCmPerS] = useState<number>(40);
  const [intAmplitude1Cm, setIntAmplitude1Cm] = useState<number>(2);
  const [intAmplitude2Cm, setIntAmplitude2Cm] = useState<number>(2);
  const [intInitialPhase1Deg, setIntInitialPhase1Deg] = useState<number>(0);
  const [intInitialPhase2Deg, setIntInitialPhase2Deg] = useState<number>(0);
  const [intIsCoherent, setIntIsCoherent] = useState<boolean>(true);
  const [intPointXCm, setIntPointXCm] = useState<number>(2);
  const [intPointYCm, setIntPointYCm] = useState<number>(8);

  // --------------------------------------------------------------------------
  // MODULE 3 STATE: Standing Waves
  // --------------------------------------------------------------------------
  const [swLengthMeters, setSwLengthMeters] = useState<number>(1.2);
  const [swBoundaryMode, setSwBoundaryMode] =
    useState<StandingWaveBoundaryMode>('string_both_fixed');
  const [swModeIndexN, setSwModeIndexN] = useState<number>(3);
  const [swIncidentAmplitudeCm, setSwIncidentAmplitudeCm] = useState<number>(2);
  const [swUseStringTension, setSwUseStringTension] = useState<boolean>(true);
  const [swTensionNewton, setSwTensionNewton] = useState<number>(36);
  const [swLinearDensityKgPerM, setSwLinearDensityKgPerM] = useState<number>(0.01);
  const [swDirectWaveSpeedMps, setSwDirectWaveSpeedMps] = useState<number>(60);

  // --------------------------------------------------------------------------
  // MODULE 4 STATE: Sound Waves, Intensity & Acoustic Resonance
  // --------------------------------------------------------------------------
  const [sndMedium, setSndMedium] = useState<SoundPropagationMedium>('air');
  const [sndAirTempCelsius, setSndAirTempCelsius] = useState<number>(20);
  const [sndFrequencyHz, setSndFrequencyHz] = useState<number>(680);
  const [sndSourcePowerWatts, setSndSourcePowerWatts] = useState<number>(0.1256637);
  const [sndDistance1Meters, setSndDistance1Meters] = useState<number>(10);
  const [sndDistance2Meters, setSndDistance2Meters] = useState<number>(100);
  const [sndTubeBoundary, setSndTubeBoundary] = useState<'pipe_open_closed' | 'pipe_open_open'>(
    'pipe_open_closed'
  );
  const [sndTubeLengthMeters, setSndTubeLengthMeters] = useState<number>(0.75);
  const [sndModeIndexN, setSndModeIndexN] = useState<number>(1);

  // Practice & Guided Solution State
  const [selectedMC, setSelectedMC] = useState<Record<string, number>>({});
  const [submittedMC, setSubmittedMC] = useState<Record<string, boolean>>({});
  const [selectedTF, setSelectedTF] = useState<Record<string, Record<string, boolean>>>({});
  const [submittedTF, setSubmittedTF] = useState<Record<string, boolean>>({});
  const [shortInputs, setShortInputs] = useState<Record<string, string>>({});
  const [submittedSA, setSubmittedSA] = useState<Record<string, boolean>>({});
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

  // Reset tab & playback when switching modules
  useEffect(() => {
    setActiveTab('simulation');
    setIsPlaying(false);
    setSimTimeSec(0.15);
  }, [moduleId]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setSimTimeSec((prev) => {
        const next = prev + 0.025;
        return next > 12 ? 0 : Number(next.toFixed(3));
      });
    }, 40);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

  // Handle frequency change in Module 1 respecting lock_v vs lock_lambda
  const handlePropFrequencyChange = (newFreq: number) => {
    setPropFrequencyHz(newFreq);
    if (propLockMode === 'lock_lambda') {
      const updatedV = Number((propLockedWavelengthM * newFreq).toFixed(2));
      setPropWaveSpeedMps(Math.max(0.2, Math.min(100, updatedV)));
    } else {
      setPropLockedWavelengthM(Number((propWaveSpeedMps / newFreq).toFixed(3)));
    }
  };

  // Live Solver Outputs
  const propagationOutput = useMemo(
    () =>
      solveProblemMechanicalWavePropagation({
        amplitudeCm: propAmplitudeCm,
        frequencyHz: propFrequencyHz,
        waveSpeedMps: propWaveSpeedMps,
        initialPhaseDeg: propInitialPhaseDeg,
        direction: propDirection,
        point1XMeters: propPoint1XM,
        point2XMeters: propPoint2XM,
        evaluatedTimeSec: simTimeSec,
      }),
    [
      propAmplitudeCm,
      propFrequencyHz,
      propWaveSpeedMps,
      propInitialPhaseDeg,
      propDirection,
      propPoint1XM,
      propPoint2XM,
      simTimeSec,
    ]
  );

  const interferenceOutput = useMemo(
    () =>
      solveProblemWaveInterference({
        sourceSeparationCm: intSourceSeparationCm,
        frequencyHz: intFrequencyHz,
        waveSpeedCmPerS: intWaveSpeedCmPerS,
        amplitude1Cm: intAmplitude1Cm,
        amplitude2Cm: intAmplitude2Cm,
        initialPhase1Deg: intInitialPhase1Deg,
        initialPhase2Deg: intInitialPhase2Deg,
        isCoherent: intIsCoherent,
        pointXCm: intPointXCm,
        pointYCm: intPointYCm,
        evaluatedTimeSec: simTimeSec,
      }),
    [
      intSourceSeparationCm,
      intFrequencyHz,
      intWaveSpeedCmPerS,
      intAmplitude1Cm,
      intAmplitude2Cm,
      intInitialPhase1Deg,
      intInitialPhase2Deg,
      intIsCoherent,
      intPointXCm,
      intPointYCm,
      simTimeSec,
    ]
  );

  const standingWaveOutput = useMemo(
    () =>
      solveProblemStandingWaves({
        lengthMeters: swLengthMeters,
        boundaryMode: swBoundaryMode,
        modeIndexN: swModeIndexN,
        incidentAmplitudeCm: swIncidentAmplitudeCm,
        useStringTensionModel: swUseStringTension,
        tensionNewton: swTensionNewton,
        linearMassDensityKgPerM: swLinearDensityKgPerM,
        directWaveSpeedMps: swDirectWaveSpeedMps,
        evaluatedTimeSec: simTimeSec,
      }),
    [
      swLengthMeters,
      swBoundaryMode,
      swModeIndexN,
      swIncidentAmplitudeCm,
      swUseStringTension,
      swTensionNewton,
      swLinearDensityKgPerM,
      swDirectWaveSpeedMps,
      simTimeSec,
    ]
  );

  const soundWaveOutput = useMemo(
    () =>
      solveProblemSoundWavesResonance({
        medium: sndMedium,
        airTemperatureCelsius: sndAirTempCelsius,
        frequencyHz: sndFrequencyHz,
        sourcePowerWatts: sndSourcePowerWatts,
        distance1Meters: sndDistance1Meters,
        distance2Meters: sndDistance2Meters,
        tubeBoundaryCondition: sndTubeBoundary,
        tubeLengthMeters: sndTubeLengthMeters,
        modeIndexN: sndModeIndexN,
      }),
    [
      sndMedium,
      sndAirTempCelsius,
      sndFrequencyHz,
      sndSourcePowerWatts,
      sndDistance1Meters,
      sndDistance2Meters,
      sndTubeBoundary,
      sndTubeLengthMeters,
      sndModeIndexN,
    ]
  );

  const practiceQuestionSet = useMemo(
    () => generateMechanicalWavePracticeQuestions(moduleId),
    [moduleId]
  );

  const guidedSolution = useMemo(
    () =>
      generateMechanicalWaveGuidedSolution(moduleId, {
        propagation: propagationOutput,
        interference: interferenceOutput,
        standingWave: standingWaveOutput,
        soundWave: soundWaveOutput,
      }),
    [moduleId, propagationOutput, interferenceOutput, standingWaveOutput, soundWaveOutput]
  );

  // 16 Variations (4 per module)
  const moduleVariations: MechanicalWaveVariationPreset[] = useMemo(() => {
    if (moduleId === 'problem_g11_mechanical_wave_propagation') {
      return [
        {
          id: 'var_prop_1',
          titleVi: 'Biến thể 1 — Hai điểm dao động ngược pha cách nhau λ/2',
          subtitleVi: 'A = 4 cm, f = 2 Hz, v = 4 m/s (λ = 2 m), x₁ = 1,0 m, x₂ = 2,0 m',
          descriptionVi:
            'Khảo sát hai điểm M₁ và M₂ cách nhau Δd = 1,0 m = λ/2 trên phương truyền sóng +Ox: độ lệch pha Δφ = π rad, li độ tức thời luôn trái dấu u(x₁,t) = -u(x₂,t).',
          badgeVi: 'Ngược pha (Δφ = π)',
          apply: () => {
            setPropAmplitudeCm(4);
            setPropFrequencyHz(2);
            setPropWaveSpeedMps(4);
            setPropInitialPhaseDeg(0);
            setPropDirection('positive_x');
            setPropPoint1XM(1.0);
            setPropPoint2XM(2.0);
            setSimTimeSec(0.25);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_prop_2',
          titleVi: 'Biến thể 2 — Hai điểm dao động cùng pha cách nhau đúng 1 bước sóng λ',
          subtitleVi: 'A = 5 cm, f = 4 Hz, v = 8 m/s (λ = 2 m), x₁ = 0,5 m, x₂ = 2,5 m',
          descriptionVi:
            'Khi khoảng cách Δd = |x₂ - x₁| = 2,0 m = λ, độ lệch pha Δφ = 2π rad, hai phần tử môi trường tại M₁ và M₂ luôn dao động đồng bộ cùng pha.',
          badgeVi: 'Cùng pha (Δd = λ)',
          apply: () => {
            setPropAmplitudeCm(5);
            setPropFrequencyHz(4);
            setPropWaveSpeedMps(8);
            setPropInitialPhaseDeg(0);
            setPropDirection('positive_x');
            setPropPoint1XM(0.5);
            setPropPoint2XM(2.5);
            setSimTimeSec(0.125);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_prop_3',
          titleVi: 'Biến thể 3 — Hai điểm dao động vuông pha (Δd = λ/4) & So sánh v_u,max với v',
          subtitleVi: 'A = 6 cm, f = 5 Hz, v = 10 m/s (λ = 2 m), x₁ = 1,0 m, x₂ = 1,5 m',
          descriptionVi:
            'Khoảng cách Δd = 0,5 m = λ/4 cho Δφ = π/2 rad. Khi M₁ ở vị trí biên (|u₁| = A) thì M₂ đi qua vị trí cân bằng (u₂ = 0) với tốc độ cực đại v_{u,max} = ωA.',
          badgeVi: 'Vuông pha (Δφ = π/2)',
          apply: () => {
            setPropAmplitudeCm(6);
            setPropFrequencyHz(5);
            setPropWaveSpeedMps(10);
            setPropInitialPhaseDeg(0);
            setPropDirection('positive_x');
            setPropPoint1XM(1.0);
            setPropPoint2XM(1.5);
            setSimTimeSec(0.2);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_prop_4',
          titleVi: 'Biến thể 4 — Sóng truyền theo chiều âm trục Ox (-Ox) và sóng dọc',
          subtitleVi: 'u = 4 cos(4πt + πx + π/3) (cm), truyền theo chiều -Ox',
          descriptionVi:
            'Minh họa phương trình sóng có dấu cộng (+) trước kx khi sóng truyền ngược chiều trục Ox và chế độ hiển thị sự nén – dãn của sóng dọc.',
          badgeVi: 'Truyền theo -Ox',
          apply: () => {
            setPropAmplitudeCm(4);
            setPropFrequencyHz(2);
            setPropWaveSpeedMps(4);
            setPropInitialPhaseDeg(60);
            setPropDirection('negative_x');
            setPropVisualType('longitudinal');
            setPropPoint1XM(0.5);
            setPropPoint2XM(1.5);
            setSimTimeSec(0.15);
            setActiveTab('simulation');
          },
        },
      ];
    }

    if (moduleId === 'problem_g11_wave_interference') {
      return [
        {
          id: 'var_int_1',
          titleVi: 'Biến thể 1 — Hai nguồn kết hợp cùng pha (Δφ₀ = 0, đường trung trực là cực đại)',
          subtitleVi: 'd = 16 cm, f = 10 Hz, v = 40 cm/s (λ = 4 cm), A₁ = A₂ = 2 cm',
          descriptionVi:
            'Bài toán chuẩn THPTQG: hai nguồn cùng pha tạo vân cực đại trung tâm trên đường trung trực (Δd = 0) và 7 vân cực đại, 8 vân cực tiểu trên đoạn mở S₁S₂.',
          badgeVi: 'Cùng pha chuẩn',
          apply: () => {
            setIntSourceSeparationCm(16);
            setIntFrequencyHz(10);
            setIntWaveSpeedCmPerS(40);
            setIntAmplitude1Cm(2);
            setIntAmplitude2Cm(2);
            setIntInitialPhase1Deg(0);
            setIntInitialPhase2Deg(0);
            setIntIsCoherent(true);
            setIntPointXCm(0);
            setIntPointYCm(8);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_int_2',
          titleVi: 'Biến thể 2 — Hai nguồn kết hợp ngược pha (Δφ₀ = π, trung trực là vân cực tiểu)',
          subtitleVi: 'd = 16 cm, λ = 4 cm, φ₁ = 0°, φ₂ = 180°, A₁ = A₂ = 2 cm',
          descriptionVi:
            'Khi hai nguồn ngược pha, điều kiện cực đại và cực tiểu đổi chỗ cho nhau: đường trung trực (Δd = 0) trở thành vân cực tiểu đứng yên (A_TT = 0 cm).',
          badgeVi: 'Ngược pha (Δφ₀ = π)',
          apply: () => {
            setIntSourceSeparationCm(16);
            setIntFrequencyHz(10);
            setIntWaveSpeedCmPerS(40);
            setIntAmplitude1Cm(2);
            setIntAmplitude2Cm(2);
            setIntInitialPhase1Deg(0);
            setIntInitialPhase2Deg(180);
            setIntIsCoherent(true);
            setIntPointXCm(0);
            setIntPointYCm(8);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_int_3',
          titleVi: 'Biến thể 3 — Hai nguồn kết hợp vuông pha (Δφ₀ = π/2)',
          subtitleVi: 'd = 16 cm, λ = 4 cm, φ₁ = 0°, φ₂ = 90°, A₁ = A₂ = 2 cm',
          descriptionVi:
            'Khi hai nguồn vuông pha, các điểm trên đường trung trực dao động với biên độ A√2 ≈ 2,83 cm; hệ vân cực đại và cực tiểu dịch chuyển bất đối xứng qua trung điểm O.',
          badgeVi: 'Vuông pha (Δφ₀ = π/2)',
          apply: () => {
            setIntSourceSeparationCm(16);
            setIntFrequencyHz(10);
            setIntWaveSpeedCmPerS(40);
            setIntAmplitude1Cm(2);
            setIntAmplitude2Cm(2);
            setIntInitialPhase1Deg(0);
            setIntInitialPhase2Deg(90);
            setIntIsCoherent(true);
            setIntPointXCm(0);
            setIntPointYCm(8);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_int_4',
          titleVi: 'Biến thể 4 — Hai nguồn khác biên độ (A₁ ≠ A₂, cực tiểu không triệt tiêu bằng 0)',
          subtitleVi: 'A₁ = 5 cm, A₂ = 2 cm, cùng pha → A_max = 7 cm, A_min = 3 cm > 0',
          descriptionVi:
            'Kiểm chứng công thức chồng chất tổng quát: khi A₁ ≠ A₂, tại vị trí hai sóng ngược pha biên độ cực tiểu là A_min = |A₁ - A₂| = 3 cm chứ không bằng 0.',
          badgeVi: 'Khác biên độ (A₁ ≠ A₂)',
          apply: () => {
            setIntSourceSeparationCm(16);
            setIntFrequencyHz(10);
            setIntWaveSpeedCmPerS(40);
            setIntAmplitude1Cm(5);
            setIntAmplitude2Cm(2);
            setIntInitialPhase1Deg(0);
            setIntInitialPhase2Deg(0);
            setIntIsCoherent(true);
            setIntPointXCm(1);
            setIntPointYCm(0);
            setActiveTab('simulation');
          },
        },
      ];
    }

    if (moduleId === 'problem_g11_standing_waves') {
      return [
        {
          id: 'var_sw_1',
          titleVi: 'Biến thể 1 — Sóng dừng trên dây hai đầu cố định với 3 bó sóng (n = 3)',
          subtitleVi: 'L = 1,2 m, T = 36 N, μ = 0,01 kg/m (v = 60 m/s) → f₃ = 75 Hz',
          descriptionVi:
            'Bài toán dây đàn hai đầu cố định: 4 nút sóng (kể cả hai đầu dây) và 3 bụng sóng, bước sóng λ = 2L/3 = 0,8 m.',
          badgeVi: 'Dây 2 đầu cố định',
          apply: () => {
            setSwLengthMeters(1.2);
            setSwBoundaryMode('string_both_fixed');
            setSwModeIndexN(3);
            setSwIncidentAmplitudeCm(2);
            setSwUseStringTension(true);
            setSwTensionNewton(36);
            setSwLinearDensityKgPerM(0.01);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_sw_2',
          titleVi: 'Biến thể 2 — Dây đàn ở họa âm cơ bản (n = 1) khi tăng lực căng T lên 4 lần',
          subtitleVi: 'L = 1,2 m, T = 144 N, μ = 0,01 kg/m (v = 120 m/s) → f₁ = 50 Hz',
          descriptionVi:
            'Khi lực căng dây T tăng 4 lần (từ 36 N lên 144 N), tốc độ truyền sóng v = √(T/μ) tăng gấp đôi (120 m/s) và tần số cơ bản f₁ tăng gấp đôi.',
          badgeVi: 'Ảnh hưởng lực căng T',
          apply: () => {
            setSwLengthMeters(1.2);
            setSwBoundaryMode('string_both_fixed');
            setSwModeIndexN(1);
            setSwIncidentAmplitudeCm(2.5);
            setSwUseStringTension(true);
            setSwTensionNewton(144);
            setSwLinearDensityKgPerM(0.01);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_sw_3',
          titleVi: 'Biến thể 3 — Ống khí một đầu kín, một đầu hở (Họa âm bậc lẻ m = 2n - 1)',
          subtitleVi: 'L = 0,75 m, v = 345 m/s, n = 2 (họa âm bậc 3: f = 3f₁ = 345 Hz)',
          descriptionVi:
            'Đầu kín là nút sóng, đầu hở là bụng sóng: L = 3λ/4 ⇒ λ = 1,0 m, chỉ tồn tại các họa âm bậc lẻ (115 Hz, 345 Hz, 575 Hz, ...).',
          badgeVi: 'Ống 1 kín – 1 hở',
          apply: () => {
            setSwLengthMeters(0.75);
            setSwBoundaryMode('pipe_open_closed');
            setSwModeIndexN(2);
            setSwIncidentAmplitudeCm(2);
            setSwUseStringTension(false);
            setSwDirectWaveSpeedMps(345);
            setActiveTab('simulation');
          },
        },
        {
          id: 'var_sw_4',
          titleVi: 'Biến thể 4 — Ống sáo hai đầu hở (Bụng sóng ở cả hai đầu ống)',
          subtitleVi: 'L = 0,85 m, v = 340 m/s, n = 2 → f₂ = 400 Hz (3 bụng, 2 nút)',
          descriptionVi:
            'Ống khí hai đầu hở có bụng sóng ở cả hai đầu nên có đủ cả họa âm bậc chẵn và bậc lẻ giống dây hai đầu cố định nhưng đảo vị trí nút và bụng.',
          badgeVi: 'Ống 2 đầu hở',
          apply: () => {
            setSwLengthMeters(0.85);
            setSwBoundaryMode('pipe_open_open');
            setSwModeIndexN(2);
            setSwIncidentAmplitudeCm(2);
            setSwUseStringTension(false);
            setSwDirectWaveSpeedMps(340);
            setActiveTab('simulation');
          },
        },
      ];
    }

    // Module 4 variations
    return [
      {
        id: 'var_snd_1',
        titleVi: 'Biến thể 1 — Suy giảm mức cường độ âm 20 dB khi khoảng cách tăng 10 lần',
        subtitleVi: 'Không khí 20°C (v = 343 m/s), P = 0,04π W, r₁ = 10 m (80 dB) → r₂ = 100 m (60 dB)',
        descriptionVi:
          'Kiểm chứng quy luật nghịch đảo bình phương I = P/(4πr²): khi r₂ = 10r₁ thì I₂ = I₁/100 và L₂ - L₁ = 20 log₁₀(10/100) = -20 dB.',
        badgeVi: 'Quy luật -20 dB / 10×r',
        apply: () => {
          setSndMedium('air');
          setSndAirTempCelsius(20);
          setSndFrequencyHz(680);
          setSndSourcePowerWatts(0.1256637);
          setSndDistance1Meters(10);
          setSndDistance2Meters(100);
          setSndTubeBoundary('pipe_open_closed');
          setSndTubeLengthMeters(0.75);
          setSndModeIndexN(1);
          setActiveTab('simulation');
        },
      },
      {
        id: 'var_snd_2',
        titleVi: 'Biến thể 2 — Sóng siêu âm truyền trong nước (Sonar hàng hải f = 25 000 Hz)',
        subtitleVi: 'Môi trường Nước (v = 1480 m/s), f = 25 kHz (Siêu âm)',
        descriptionVi:
          'Khi sóng siêu âm f = 25 000 Hz > 20 000 Hz truyền trong nước, tốc độ truyền âm tăng lên 1480 m/s làm bước sóng tăng tương ứng.',
        badgeVi: 'Siêu âm trong nước',
        apply: () => {
          setSndMedium('water');
          setSndFrequencyHz(25000);
          setSndSourcePowerWatts(1.256637);
          setSndDistance1Meters(10);
          setSndDistance2Meters(50);
          setSndTubeBoundary('pipe_open_open');
          setSndTubeLengthMeters(0.5);
          setSndModeIndexN(1);
          setActiveTab('simulation');
        },
      },
      {
        id: 'var_snd_3',
        titleVi: 'Biến thể 3 — Thí nghiệm cộng hưởng cột khí Kundt (Ống 1 kín – 1 hở)',
        subtitleVi: 'Không khí 30°C (v = 349 m/s), L = 0,75 m, chế độ n = 2 (họa âm bậc 3)',
        descriptionVi:
          'Khảo sát sự thay đổi tần số cộng hưởng của cột khí khi nhiệt độ không khí tăng lên 30°C làm tốc độ âm tăng theo v = 331 + 0,6 T_C.',
        badgeVi: 'Cộng hưởng cột khí',
        apply: () => {
          setSndMedium('air');
          setSndAirTempCelsius(30);
          setSndFrequencyHz(349);
          setSndSourcePowerWatts(0.1256637);
          setSndDistance1Meters(5);
          setSndDistance2Meters(20);
          setSndTubeBoundary('pipe_open_closed');
          setSndTubeLengthMeters(0.75);
          setSndModeIndexN(2);
          setActiveTab('simulation');
        },
      },
      {
        id: 'var_snd_4',
        titleVi: 'Biến thể 4 — Thí nghiệm chuông điện trong bình chân không (Không truyền âm)',
        subtitleVi: 'Môi trường Chân không → v = 0 m/s, I = 0 W/m²',
        descriptionVi:
          'Chứng minh sóng âm là sóng cơ học cần môi trường vật chất đàn hồi: trong chân không tuyệt đối, sóng âm không thể lan truyền.',
        badgeVi: 'Chân không (v = 0)',
        apply: () => {
          setSndMedium('vacuum');
          setSndFrequencyHz(500);
          setSndSourcePowerWatts(0.5);
          setSndDistance1Meters(5);
          setSndDistance2Meters(25);
          setActiveTab('simulation');
        },
      },
    ];
  }, [moduleId]);

  const toggleAllSteps = (expand: boolean) => {
    const next: Record<number, boolean> = {};
    for (let i = 1; i <= 8; i++) {
      next[i] = expand;
    }
    setExpandedSteps(next);
  };

  // ==========================================================================
  // RENDER SVG SIMULATIONS PER MODULE
  // ==========================================================================

  const renderModule1PropagationSVG = () => {
    const out = propagationOutput;
    const width = 680;
    const height = 270;
    const padL = 52;
    const padR = 28;
    const plotW = width - padL - padR;
    const centerY = 135;
    const maxSpanM = out.spatialProfile[out.spatialProfile.length - 1]?.xMeters || 4;
    const ampScalePx = 70 / Math.max(out.amplitudeCm, 1);

    const xToPx = (xM: number) => padL + (Math.min(Math.max(xM, 0), maxSpanM) / maxSpanM) * plotW;
    const uToPy = (uCm: number) => centerY - uCm * ampScalePx;

    const polylinePoints = out.spatialProfile
      .map((pt) => `${xToPx(pt.xMeters).toFixed(1)},${uToPy(pt.uCm).toFixed(1)}`)
      .join(' ');

    const p1Px = xToPx(out.point1XMeters);
    const p1Py = uToPy(out.uPoint1Cm);
    const p2Px = xToPx(out.point2XMeters);
    const p2Py = uToPy(out.uPoint2Cm);

    return (
      <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Waves className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Mô phỏng hình dạng sóng {propVisualType === 'transverse' ? 'ngang' : 'dọc'} tại t ={' '}
              {simTimeSec.toFixed(2)} s
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPropVisualType('transverse')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                propVisualType === 'transverse'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Sóng ngang
            </button>
            <button
              type="button"
              onClick={() => setPropVisualType('longitudinal')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                propVisualType === 'longitudinal'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Sóng dọc (Nén – Dãn)
            </button>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto bg-slate-900/80 rounded-lg border border-slate-800/80"
        >
          {/* Equilibrium axis */}
          <line
            x1={padL}
            y1={centerY}
            x2={width - padR}
            y2={centerY}
            stroke="#475569"
            strokeDasharray="4 4"
            strokeWidth={1.2}
          />
          {/* Vertical axis u */}
          <line
            x1={padL}
            y1={28}
            x2={padL}
            y2={height - 28}
            stroke="#64748b"
            strokeWidth={1.5}
          />
          <text x={padL - 8} y={22} fill="#94a3b8" fontSize="11" textAnchor="end">
            u (cm)
          </text>
          <text x={width - 10} y={centerY - 8} fill="#94a3b8" fontSize="11" textAnchor="end">
            x (m)
          </text>

          {/* Direction propagation arrow */}
          <g transform={`translate(${padL + 20}, 24)`}>
            <rect
              x={0}
              y={-12}
              width={185}
              height={22}
              rx={4}
              fill="#0f172a"
              stroke="#0ea5e9"
              strokeOpacity={0.4}
            />
            <text x={10} y={3} fill="#38bdf8" fontSize="11" fontWeight="600">
              {out.direction === 'positive_x'
                ? `Truyền theo +Ox: v = ${out.waveSpeedMps.toFixed(1)} m/s →`
                : `← Truyền theo -Ox: v = ${out.waveSpeedMps.toFixed(1)} m/s`}
            </text>
          </g>

          {propVisualType === 'transverse' ? (
            <>
              {/* Transverse wave curve */}
              <polyline
                fill="none"
                stroke="#22d3ee"
                strokeWidth={2.8}
                points={polylinePoints}
              />
              {/* Discrete medium particles oscillating vertically */}
              {out.spatialProfile
                .filter((_, idx) => idx % 4 === 0)
                .map((pt) => (
                  <circle
                    key={`part_${pt.xMeters}`}
                    cx={xToPx(pt.xMeters)}
                    cy={uToPy(pt.uCm)}
                    r={2.8}
                    fill="#67e8f9"
                    fillOpacity={0.75}
                  />
                ))}
            </>
          ) : (
            /* Longitudinal compression-rarefaction coils/particles */
            <g>
              {out.spatialProfile
                .filter((_, idx) => idx % 2 === 0)
                .map((pt) => {
                  const eqX = xToPx(pt.xMeters);
                  const dispPx = (pt.uCm / Math.max(out.amplitudeCm, 1)) * 14;
                  return (
                    <g key={`long_${pt.xMeters}`}>
                      <line
                        x1={eqX + dispPx}
                        y1={centerY - 38}
                        x2={eqX + dispPx}
                        y2={centerY + 38}
                        stroke="#fbbf24"
                        strokeWidth={2.2}
                        strokeOpacity={0.8}
                      />
                      <circle
                        cx={eqX + dispPx}
                        cy={centerY}
                        r={3.2}
                        fill="#f59e0b"
                      />
                    </g>
                  );
                })}
            </g>
          )}

          {/* Point M1 Marker & particle velocity vector */}
          <line
            x1={p1Px}
            y1={centerY}
            x2={p1Px}
            y2={p1Py}
            stroke="#10b981"
            strokeWidth={1.8}
            strokeDasharray="3 2"
          />
          <circle cx={p1Px} cy={p1Py} r={6} fill="#10b981" stroke="#052e16" strokeWidth={1.5} />
          <text
            x={p1Px}
            y={p1Py < centerY ? p1Py - 12 : p1Py + 18}
            fill="#34d399"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            M₁(x₁={out.point1XMeters.toFixed(2)}m)
          </text>

          {/* Point M2 Marker */}
          <line
            x1={p2Px}
            y1={centerY}
            x2={p2Px}
            y2={p2Py}
            stroke="#f43f5e"
            strokeWidth={1.8}
            strokeDasharray="3 2"
          />
          <circle cx={p2Px} cy={p2Py} r={6} fill="#f43f5e" stroke="#4c0519" strokeWidth={1.5} />
          <text
            x={p2Px}
            y={p2Py < centerY ? p2Py - 12 : p2Py + 18}
            fill="#fb7185"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            M₂(x₂={out.point2XMeters.toFixed(2)}m)
          </text>

          {/* Distance Δd bracket at bottom */}
          <line
            x1={p1Px}
            y1={height - 26}
            x2={p2Px}
            y2={height - 26}
            stroke="#a855f7"
            strokeWidth={2}
          />
          <text
            x={(p1Px + p2Px) / 2}
            y={height - 10}
            fill="#c084fc"
            fontSize="11"
            fontWeight="600"
            textAnchor="middle"
          >
            Δd = {out.distanceBetweenPointsMeters.toFixed(2)} m (Δφ ={' '}
            {out.phaseDifferencePiMultiple.toFixed(2)}π rad • {out.phaseRelationLabelVi})
          </text>
        </svg>
      </div>
    );
  };

  const renderModule2InterferenceSVG = () => {
    const out = interferenceOutput;
    const width = 680;
    const height = 310;
    const cx = width / 2;
    const cy = height / 2 + 10;
    const scalePxPerCm = Math.min(11, 220 / Math.max(out.sourceSeparationCm, 12));

    const toSvgX = (xCm: number) => cx + xCm * scalePxPerCm;
    const toSvgY = (yCm: number) => cy - yCm * scalePxPerCm;

    const s1X = toSvgX(-out.sourceSeparationCm / 2);
    const s2X = toSvgX(out.sourceSeparationCm / 2);
    const mX = toSvgX(out.pointXCm);
    const mY = toSvgY(out.pointYCm);

    // Build hyperbolic curves for constructive and destructive orders
    const renderHyperbolaPath = (deltaDCm: number): string[] => {
      const halfA = Math.abs(deltaDCm) / 2;
      const halfC = out.sourceSeparationCm / 2;
      if (halfA >= halfC - 1e-4) return [];
      if (halfA < 1e-3) {
        // Perpendicular bisector x = 0
        return [`M ${cx.toFixed(1)} 20 L ${cx.toFixed(1)} ${(height - 20).toFixed(1)}`];
      }
      const bSq = halfC * halfC - halfA * halfA;
      const b = Math.sqrt(Math.max(0.001, bSq));
      // Δd = d2 - d1 => if Δd > 0, d2 > d1 so point is closer to S1 (x < 0)
      const signX = deltaDCm >= 0 ? -1 : 1;
      const pts: string[] = [];
      for (let yCm = -12; yCm <= 12; yCm += 0.6) {
        const xAbs = halfA * Math.sqrt(1 + (yCm * yCm) / (b * b));
        const xCm = signX * xAbs;
        const px = toSvgX(xCm);
        const py = toSvgY(yCm);
        if (px >= 20 && px <= width - 20 && py >= 18 && py <= height - 18) {
          pts.push(`${pts.length === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
        }
      }
      return pts.length > 1 ? [pts.join(' ')] : [];
    };

    return (
      <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Trường giao thoa hai nguồn S₁, S₂ ({out.sourcePhaseRegimeLabelVi})
            </span>
          </div>
          <span className="text-xs text-slate-300 bg-slate-900 border border-slate-700 px-2.5 py-1 rounded">
            Trên đoạn S₁S₂: <strong className="text-emerald-400">{out.totalConstructiveLinesOnSegment} cực đại</strong> •{' '}
            <strong className="text-rose-400">{out.totalDestructiveLinesOnSegment} cực tiểu</strong>
          </span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto bg-slate-900/85 rounded-lg border border-slate-800"
        >
          {/* Coordinate axes */}
          <line x1={25} y1={cy} x2={width - 25} y2={cy} stroke="#334155" strokeWidth={1.2} />
          <line
            x1={cx}
            y1={18}
            x2={cx}
            y2={height - 18}
            stroke="#475569"
            strokeDasharray="4 4"
            strokeWidth={1.2}
          />

          {/* Concentric wavefronts from S1 and S2 */}
          {[1, 2, 3, 4].map((ring) => {
            const rCm =
              ((ring + (simTimeSec / Math.max(out.periodSec, 0.01)) % 1) * out.wavelengthCm);
            const rPx = rCm * scalePxPerCm;
            return (
              <g key={`wf_${ring}`}>
                <circle
                  cx={s1X}
                  cy={cy}
                  r={rPx}
                  fill="none"
                  stroke="#38bdf8"
                  strokeOpacity={0.18}
                  strokeWidth={1.2}
                />
                <circle
                  cx={s2X}
                  cy={cy}
                  r={rPx}
                  fill="none"
                  stroke="#818cf8"
                  strokeOpacity={0.18}
                  strokeWidth={1.2}
                />
              </g>
            );
          })}

          {/* Constructive hyperbolas (solid emerald) */}
          {out.isCoherent &&
            out.constructiveLociOnSegment.map((loc) =>
              renderHyperbolaPath(loc.pathDifferenceCm).map((dPath, idx) => (
                <path
                  key={`c_hyp_${loc.orderK}_${idx}`}
                  d={dPath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={loc. pathDifferenceCm === 0 ? 2.4 : 1.7}
                  strokeOpacity={0.85}
                />
              ))
            )}

          {/* Destructive hyperbolas (dashed rose) */}
          {out.isCoherent &&
            out.destructiveLociOnSegment.map((loc) =>
              renderHyperbolaPath(loc.pathDifferenceCm).map((dPath, idx) => (
                <path
                  key={`d_hyp_${loc.orderK}_${idx}`}
                  d={dPath}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth={1.4}
                  strokeDasharray="5 4"
                  strokeOpacity={0.75}
                />
              ))
            )}

          {/* Segment S1-S2 line & intersection markers */}
          <line x1={s1X} y1={cy} x2={s2X} y2={cy} stroke="#94a3b8" strokeWidth={2} />
          {out.constructiveLociOnSegment.map((loc) => (
            <circle
              key={`seg_c_${loc.orderK}`}
              cx={toSvgX(loc.intersectionXCm)}
              cy={cy}
              r={3.5}
              fill="#10b981"
            />
          ))}
          {out.destructiveLociOnSegment.map((loc) => (
            <circle
              key={`seg_d_${loc.orderK}`}
              cx={toSvgX(loc.intersectionXCm)}
              cy={cy}
              r={3}
              fill="#f43f5e"
            />
          ))}

          {/* Sources S1 and S2 */}
          <circle cx={s1X} cy={cy} r={7} fill="#0ea5e9" stroke="#f8fafc" strokeWidth={1.8} />
          <text x={s1X} y={cy + 20} fill="#38bdf8" fontSize="12" fontWeight="bold" textAnchor="middle">
            S₁(-{(out.sourceSeparationCm / 2).toFixed(1)} cm)
          </text>

          <circle cx={s2X} cy={cy} r={7} fill="#6366f1" stroke="#f8fafc" strokeWidth={1.8} />
          <text x={s2X} y={cy + 20} fill="#818cf8" fontSize="12" fontWeight="bold" textAnchor="middle">
            S₂(+{(out.sourceSeparationCm / 2).toFixed(1)} cm)
          </text>

          {/* Paths d1 and d2 to probe point M */}
          <line
            x1={s1X}
            y1={cy}
            x2={mX}
            y2={mY}
            stroke="#fbbf24"
            strokeWidth={1.6}
            strokeDasharray="3 3"
          />
          <line
            x1={s2X}
            y1={cy}
            x2={mX}
            y2={mY}
            stroke="#fbbf24"
            strokeWidth={1.6}
            strokeDasharray="3 3"
          />
          <circle cx={mX} cy={mY} r={6.5} fill="#f59e0b" stroke="#fff" strokeWidth={1.8} />
          <text
            x={mX}
            y={mY - 11}
            fill="#fde68a"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            M({out.pointXCm.toFixed(1)}, {out.pointYCm.toFixed(1)}) • A_M ={' '}
            {out.resultantAmplitudeCm.toFixed(2)} cm
          </text>
        </svg>
      </div>
    );
  };

  const renderModule3StandingWaveSVG = () => {
    const out = standingWaveOutput;
    const width = 680;
    const height = 275;
    const padL = 58;
    const padR = 58;
    const plotW = width - padL - padR;
    const centerY = 135;
    const ampScale = 68 / Math.max(out.antinodeMaxAmplitudeCm, 1);

    const xToPx = (xM: number) => padL + (xM / Math.max(out.lengthMeters, 0.1)) * plotW;
    const uToPy = (uCm: number) => centerY - uCm * ampScale;

    const envTopPts = out.spatialProfile
      .map((p) => `${xToPx(p.xMeters).toFixed(1)},${uToPy(p.envelopePositiveCm).toFixed(1)}`)
      .join(' ');
    const envBotPts = out.spatialProfile
      .map((p) => `${xToPx(p.xMeters).toFixed(1)},${uToPy(p.envelopeNegativeCm).toFixed(1)}`)
      .join(' ');
    const instPts = out.spatialProfile
      .map((p) => `${xToPx(p.xMeters).toFixed(1)},${uToPy(p.instantDisplacementCm).toFixed(1)}`)
      .join(' ');

    const isPipe =
      out.boundaryMode === 'pipe_open_open' || out.boundaryMode === 'pipe_open_closed';

    return (
      <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              {out.boundaryModeLabelVi} — {out.harmonicDescriptionVi}
            </span>
          </div>
          <span className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded">
            f = {out.resonantFrequencyHz.toFixed(1)} Hz • λ = {out.wavelengthMeters.toFixed(3)} m
          </span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto bg-slate-900/85 rounded-lg border border-slate-800"
        >
          {/* Pipe walls if air column mode */}
          {isPipe && (
            <g>
              <line
                x1={padL}
                y1={centerY - 76}
                x2={width - padR}
                y2={centerY - 76}
                stroke="#64748b"
                strokeWidth={4}
              />
              <line
                x1={padL}
                y1={centerY + 76}
                x2={width - padR}
                y2={centerY + 76}
                stroke="#64748b"
                strokeWidth={4}
              />
              {out.boundaryMode === 'pipe_open_closed' && (
                <line
                  x1={padL}
                  y1={centerY - 78}
                  x2={padL}
                  y2={centerY + 78}
                  stroke="#f43f5e"
                  strokeWidth={6}
                />
              )}
            </g>
          )}

          {/* Fixed clamps if string_both_fixed */}
          {!isPipe && (
            <g>
              <rect x={padL - 8} y={centerY - 40} width={8} height={80} fill="#475569" />
              <rect x={width - padR} y={centerY - 40} width={8} height={80} fill="#475569" />
            </g>
          )}

          {/* Center axis */}
          <line
            x1={padL}
            y1={centerY}
            x2={width - padR}
            y2={centerY}
            stroke="#334155"
            strokeDasharray="4 4"
            strokeWidth={1.2}
          />

          {/* Standing wave envelope */}
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth={1.8}
            strokeDasharray="5 3"
            strokeOpacity={0.65}
            points={envTopPts}
          />
          <polyline
            fill="none"
            stroke="#38bdf8"
            strokeWidth={1.8}
            strokeDasharray="5 3"
            strokeOpacity={0.65}
            points={envBotPts}
          />

          {/* Instantaneous displacement curve */}
          <polyline fill="none" stroke="#22d3ee" strokeWidth={3} points={instPts} />

          {/* Node markers (N) */}
          {out.nodePositionsMeters.map((nx, idx) => (
            <g key={`node_${idx}`}>
              <circle
                cx={xToPx(nx)}
                cy={centerY}
                r={5.5}
                fill="#f43f5e"
                stroke="#fff"
                strokeWidth={1.5}
              />
              <text
                x={xToPx(nx)}
                y={centerY + 20}
                fill="#fb7185"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                N{idx + 1}
              </text>
            </g>
          ))}

          {/* Antinode markers (B) */}
          {out.antinodePositionsMeters.map((ax, idx) => (
            <g key={`anti_${idx}`}>
              <line
                x1={xToPx(ax)}
                y1={uToPy(out.antinodeMaxAmplitudeCm)}
                x2={xToPx(ax)}
                y2={uToPy(-out.antinodeMaxAmplitudeCm)}
                stroke="#10b981"
                strokeWidth={1.3}
                strokeDasharray="2 2"
              />
              <circle cx={xToPx(ax)} cy={centerY} r={4} fill="#10b981" />
              <text
                x={xToPx(ax)}
                y={uToPy(out.antinodeMaxAmplitudeCm) - 8}
                fill="#34d399"
                fontSize="10"
                fontWeight="bold"
                textAnchor="middle"
              >
                B{idx + 1} ({idx % 2 === 0 ? '+' : '−'})
              </text>
            </g>
          ))}

          {/* Spacing summary at bottom */}
          <text
            x={width / 2}
            y={height - 12}
            fill="#94a3b8"
            fontSize="11"
            textAnchor="middle"
          >
            Chiều dài L = {out.lengthMeters.toFixed(2)} m • Khoảng cách nút–nút: λ/2 ={' '}
            {out.nodeToNodeDistanceMeters.toFixed(3)} m • Khoảng cách nút–bụng: λ/4 ={' '}
            {out.nodeToAntinodeDistanceMeters.toFixed(3)} m
          </text>
        </svg>
      </div>
    );
  };

  const renderModule4SoundWaveSVG = () => {
    const out = soundWaveOutput;
    const width = 680;
    const height = 260;
    const sourceX = 85;
    const cy = 128;
    const maxR = Math.max(out.distance1Meters, out.distance2Meters, 20);
    const rToPx = (rM: number) => sourceX + (rM / maxR) * 520;

    const r1Px = rToPx(out.distance1Meters);
    const r2Px = rToPx(out.distance2Meters);

    return (
      <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Lan truyền sóng âm cầu đẳng hướng — {out.mediumLabelVi}
            </span>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded border ${
              out.canPropagate
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
            }`}
          >
            {out.canPropagate ? out.frequencyBandLabelVi : 'CHÂN KHÔNG: Sóng âm không truyền được!'}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto bg-slate-900/85 rounded-lg border border-slate-800"
        >
          {/* Axis line */}
          <line
            x1={sourceX}
            y1={cy}
            x2={width - 30}
            y2={cy}
            stroke="#475569"
            strokeDasharray="4 4"
            strokeWidth={1.4}
          />

          {/* Expanding spherical wavefront arcs if medium can propagate */}
          {out.canPropagate &&
            [1, 2, 3, 4, 5, 6].map((idx) => {
              const rPx = idx * 82 + ((simTimeSec * 45) % 82);
              if (rPx > 540) return null;
              return (
                <path
                  key={`arc_${idx}`}
                  d={`M ${sourceX + rPx * 0.7} ${cy - rPx * 0.55} A ${rPx} ${rPx} 0 0 1 ${
                    sourceX + rPx * 0.7
                  } ${cy + rPx * 0.55}`}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  strokeOpacity={Math.max(0.12, 0.75 - rPx / 650)}
                />
              );
            })}

          {/* Sound Source O */}
          <circle cx={sourceX} cy={cy} r={14} fill="#0ea5e9" stroke="#e0f2fe" strokeWidth={2} />
          <text
            x={sourceX}
            y={cy + 4}
            fill="#082f49"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            P
          </text>
          <text
            x={sourceX}
            y={cy + 32}
            fill="#38bdf8"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            Nguồn âm O
          </text>

          {/* Point A (r1) */}
          <circle cx={r1Px} cy={cy} r={7} fill="#10b981" stroke="#fff" strokeWidth={1.5} />
          <text
            x={r1Px}
            y={cy - 16}
            fill="#34d399"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            A (r₁ = {out.distance1Meters.toFixed(1)} m)
          </text>
          <text
            x={r1Px}
            y={cy + 24}
            fill="#a7f3d0"
            fontSize="11"
            fontWeight="600"
            textAnchor="middle"
          >
            L₁ = {out.level1Db.toFixed(1)} dB
          </text>

          {/* Point B (r2) */}
          <circle cx={r2Px} cy={cy} r={7} fill="#f59e0b" stroke="#fff" strokeWidth={1.5} />
          <text
            x={r2Px}
            y={cy - 16}
            fill="#fbbf24"
            fontSize="11"
            fontWeight="bold"
            textAnchor="middle"
          >
            B (r₂ = {out.distance2Meters.toFixed(1)} m)
          </text>
          <text
            x={r2Px}
            y={cy + 24}
            fill="#fde68a"
            fontSize="11"
            fontWeight="600"
            textAnchor="middle"
          >
            L₂ = {out.level2Db.toFixed(1)} dB
          </text>

          {/* Summary footer inside SVG */}
          <text x={width / 2} y={height - 14} fill="#94a3b8" fontSize="11" textAnchor="middle">
            Hiệu mức cường độ âm: ΔL = L₂ − L₁ = 20 log₁₀(r₁/r₂) ={' '}
            {out.levelDifferenceDb.toFixed(2)} dB • Tỉ số cường độ I₁/I₂ ={' '}
            {out.intensityRatioI1OverI2.toFixed(2)}
          </text>
        </svg>
      </div>
    );
  };

  // ==========================================================================
  // RENDER PARAMETER CONTROLS PER MODULE
  // ==========================================================================

  const renderParameterControls = () => {
    if (moduleId === 'problem_g11_mechanical_wave_propagation') {
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Chế độ khóa khi đổi tần số f
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setPropLockMode('lock_v')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  propLockMode === 'lock_v'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                Giữ v cố định
              </button>
              <button
                type="button"
                onClick={() => {
                  setPropLockedWavelengthM(propagationOutput.wavelengthMeters);
                  setPropLockMode('lock_lambda');
                }}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  propLockMode === 'lock_lambda'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                Giữ λ cố định
              </button>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Biên độ sóng A (cm)</span>
              <span className="font-mono text-cyan-300">{propAmplitudeCm.toFixed(1)} cm</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              value={propAmplitudeCm}
              onChange={(e) => setPropAmplitudeCm(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Tần số sóng f (Hz)</span>
              <span className="font-mono text-cyan-300">{propFrequencyHz.toFixed(1)} Hz</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              value={propFrequencyHz}
              onChange={(e) => handlePropFrequencyChange(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Tốc độ truyền sóng v (m/s)</span>
              <span className="font-mono text-cyan-300">{propWaveSpeedMps.toFixed(1)} m/s</span>
            </div>
            <input
              type="range"
              min={1}
              max={25}
              step={0.5}
              value={propWaveSpeedMps}
              onChange={(e) => {
                const v = Number(e.target.value);
                setPropWaveSpeedMps(v);
                setPropLockedWavelengthM(Number((v / propFrequencyHz).toFixed(3)));
              }}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Pha ban đầu tại nguồn φ₀ (độ)</span>
              <span className="font-mono text-cyan-300">{propInitialPhaseDeg}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={15}
              value={propInitialPhaseDeg}
              onChange={(e) => setPropInitialPhaseDeg(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-emerald-300">Tọa độ x₁ (m)</span>
                <span className="font-mono text-emerald-300">{propPoint1XM.toFixed(2)} m</span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={0.25}
                value={propPoint1XM}
                onChange={(e) => setPropPoint1XM(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-rose-300">Tọa độ x₂ (m)</span>
                <span className="font-mono text-rose-300">{propPoint2XM.toFixed(2)} m</span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={0.25}
                value={propPoint2XM}
                onChange={(e) => setPropPoint2XM(Number(e.target.value))}
                className="w-full accent-rose-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-xs text-slate-300">Chiều truyền sóng:</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setPropDirection('positive_x')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  propDirection === 'positive_x'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                +Ox (ωt − kx)
              </button>
              <button
                type="button"
                onClick={() => setPropDirection('negative_x')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  propDirection === 'negative_x'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                −Ox (ωt + kx)
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (moduleId === 'problem_g11_wave_interference') {
      return (
        <div className="space-y-3.5">
          {/* Quick Phase Regime Buttons */}
          <div>
            <span className="block text-xs text-slate-400 mb-1.5">
              Chế độ pha giữa hai nguồn S₁, S₂:
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIntInitialPhase1Deg(0);
                  setIntInitialPhase2Deg(0);
                  setIntIsCoherent(true);
                }}
                className={`px-2 py-1.5 rounded text-xs font-medium border ${
                  interferenceOutput.sourcePhaseRegime === 'in_phase' && intIsCoherent
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Cùng pha (0°)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIntInitialPhase1Deg(0);
                  setIntInitialPhase2Deg(180);
                  setIntIsCoherent(true);
                }}
                className={`px-2 py-1.5 rounded text-xs font-medium border ${
                  interferenceOutput.sourcePhaseRegime === 'anti_phase' && intIsCoherent
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Ngược pha (180°)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIntInitialPhase1Deg(0);
                  setIntInitialPhase2Deg(90);
                  setIntIsCoherent(true);
                }}
                className={`px-2 py-1.5 rounded text-xs font-medium border ${
                  interferenceOutput.sourcePhaseRegime === 'quadrature' && intIsCoherent
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Vuông pha (90°)
              </button>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Khoảng cách hai nguồn d = S₁S₂ (cm)</span>
              <span className="font-mono text-cyan-300">{intSourceSeparationCm.toFixed(1)} cm</span>
            </div>
            <input
              type="range"
              min={6}
              max={32}
              step={1}
              value={intSourceSeparationCm}
              onChange={(e) => setIntSourceSeparationCm(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Tần số f (Hz)</span>
                <span className="font-mono text-cyan-300">{intFrequencyHz.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={4}
                max={25}
                step={1}
                value={intFrequencyHz}
                onChange={(e) => setIntFrequencyHz(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Tốc độ v (cm/s)</span>
                <span className="font-mono text-cyan-300">{intWaveSpeedCmPerS.toFixed(0)} cm/s</span>
              </div>
              <input
                type="range"
                min={16}
                max={100}
                step={4}
                value={intWaveSpeedCmPerS}
                onChange={(e) => setIntWaveSpeedCmPerS(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-sky-300">Biên độ A₁ (cm)</span>
                <span className="font-mono text-sky-300">{intAmplitude1Cm.toFixed(1)} cm</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={intAmplitude1Cm}
                onChange={(e) => setIntAmplitude1Cm(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-indigo-300">Biên độ A₂ (cm)</span>
                <span className="font-mono text-indigo-300">{intAmplitude2Cm.toFixed(1)} cm</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={intAmplitude2Cm}
                onChange={(e) => setIntAmplitude2Cm(Number(e.target.value))}
                className="w-full accent-indigo-400"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Độ lệch pha nguồn φ₂ − φ₁ (độ)</span>
              <span className="font-mono text-amber-300">
                {(intInitialPhase2Deg - intInitialPhase1Deg).toFixed(0)}°
              </span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={15}
              value={intInitialPhase2Deg}
              onChange={(e) => {
                setIntInitialPhase1Deg(0);
                setIntInitialPhase2Deg(Number(e.target.value));
              }}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-amber-300">Tọa độ điểm M: x_M (cm)</span>
                <span className="font-mono text-amber-300">{intPointXCm.toFixed(1)} cm</span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={intPointXCm}
                onChange={(e) => setIntPointXCm(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-amber-300">Tọa độ điểm M: y_M (cm)</span>
                <span className="font-mono text-amber-300">{intPointYCm.toFixed(1)} cm</span>
              </div>
              <input
                type="range"
                min={-10}
                max={10}
                step={0.5}
                value={intPointYCm}
                onChange={(e) => setIntPointYCm(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-xs text-slate-300">Trạng thái kết hợp của hai nguồn:</span>
            <button
              type="button"
              onClick={() => setIntIsCoherent((prev) => !prev)}
              className={`px-2.5 py-1 rounded text-xs font-medium border ${
                intIsCoherent
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              }`}
            >
              {intIsCoherent ? 'Hai nguồn kết hợp (Ổn định)' : 'Không kết hợp (Mất vân dừng)'}
            </button>
          </div>
        </div>
      );
    }

    if (moduleId === 'problem_g11_standing_waves') {
      return (
        <div className="space-y-4">
          <div>
            <span className="block text-xs text-slate-400 mb-1.5">
              Điều kiện biên của dây / cột khí:
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {(
                [
                  ['string_both_fixed', 'Dây 2 đầu cố định (Nút – Nút: L = nλ/2)'],
                  ['pipe_open_open', 'Ống khí 2 đầu hở (Bụng – Bụng: L = nλ/2)'],
                  ['pipe_open_closed', 'Ống khí 1 kín – 1 hở (Nút – Bụng: L = (2n - 1)λ/4)'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setSwBoundaryMode(mode);
                    if (mode !== 'string_both_fixed') {
                      setSwUseStringTension(false);
                      setSwDirectWaveSpeedMps(340);
                    }
                  }}
                  className={`px-3 py-1.5 rounded text-xs font-medium text-left border ${
                    swBoundaryMode === mode
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                      : 'bg-slate-800/90 text-slate-300 border-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Chiều dài dây / cột khí L (m)</span>
              <span className="font-mono text-cyan-300">{swLengthMeters.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={3.0}
              step={0.05}
              value={swLengthMeters}
              onChange={(e) => setSwLengthMeters(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">
                Chỉ số chế độ n (Bậc họa âm m = {standingWaveOutput.harmonicNumberM})
              </span>
              <span className="font-mono text-amber-300">n = {swModeIndexN}</span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              step={1}
              value={swModeIndexN}
              onChange={(e) => setSwModeIndexN(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          {swBoundaryMode === 'string_both_fixed' && (
            <div className="flex items-center justify-between py-1.5 border-y border-slate-800">
              <span className="text-xs text-slate-300">Tính v từ lực căng dây T & mật độ μ:</span>
              <button
                type="button"
                onClick={() => setSwUseStringTension((p) => !p)}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  swUseStringTension
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {swUseStringTension ? 'Đang dùng v = √(T/μ)' : 'Nhập trực tiếp v'}
              </button>
            </div>
          )}

          {swUseStringTension && swBoundaryMode === 'string_both_fixed' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Lực căng T (N)</span>
                  <span className="font-mono text-cyan-300">{swTensionNewton.toFixed(0)} N</span>
                </div>
                <input
                  type="range"
                  min={9}
                  max={225}
                  step={9}
                  value={swTensionNewton}
                  onChange={(e) => setSwTensionNewton(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">Mật độ dài μ (kg/m)</span>
                  <span className="font-mono text-cyan-300">
                    {swLinearDensityKgPerM.toFixed(3)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.005}
                  max={0.05}
                  step={0.005}
                  value={swLinearDensityKgPerM}
                  onChange={(e) => setSwLinearDensityKgPerM(Number(e.target.value))}
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
          ) : (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">Tốc độ truyền sóng v (m/s)</span>
                <span className="font-mono text-cyan-300">{swDirectWaveSpeedMps.toFixed(0)} m/s</span>
              </div>
              <input
                type="range"
                min={20}
                max={400}
                step={5}
                value={swDirectWaveSpeedMps}
                onChange={(e) => setSwDirectWaveSpeedMps(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>
          )}
        </div>
      );
    }

    // Module 4 controls
    return (
      <div className="space-y-3.5">
        <div>
          <span className="block text-xs text-slate-400 mb-1.5">Môi trường truyền âm:</span>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['air', 'Không khí'],
                ['water', 'Nước'],
                ['steel', 'Thép'],
                ['vacuum', 'Chân không'],
              ] as const
            ).map(([med, label]) => (
              <button
                key={med}
                type="button"
                onClick={() => setSndMedium(med)}
                className={`px-2 py-1.5 rounded text-xs font-medium border ${
                  sndMedium === med
                    ? med === 'vacuum'
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {sndMedium === 'air' && (
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Nhiệt độ không khí T_C (°C)</span>
              <span className="font-mono text-cyan-300">{sndAirTempCelsius}°C</span>
            </div>
            <input
              type="range"
              min={-10}
              max={50}
              step={5}
              value={sndAirTempCelsius}
              onChange={(e) => setSndAirTempCelsius(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
        )}

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">Tần số nguồn âm f (Hz)</span>
            <span className="font-mono text-cyan-300">{sndFrequencyHz} Hz</span>
          </div>
          <input
            type="range"
            min={10}
            max={25000}
            step={10}
            value={sndFrequencyHz}
            onChange={(e) => setSndFrequencyHz(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
          <div className="flex gap-1.5 mt-1">
            <button
              type="button"
              onClick={() => setSndFrequencyHz(12)}
              className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              Hạ âm (12 Hz)
            </button>
            <button
              type="button"
              onClick={() => setSndFrequencyHz(680)}
              className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              Âm chuẩn (680 Hz)
            </button>
            <button
              type="button"
              onClick={() => setSndFrequencyHz(24000)}
              className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              Siêu âm (24 kHz)
            </button>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">Công suất nguồn âm P (W)</span>
            <span className="font-mono text-cyan-300">{sndSourcePowerWatts.toFixed(4)} W</span>
          </div>
          <input
            type="range"
            min={0.01}
            max={2.0}
            step={0.01}
            value={sndSourcePowerWatts}
            onChange={(e) => setSndSourcePowerWatts(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-emerald-300">Khoảng cách r₁ (m)</span>
              <span className="font-mono text-emerald-300">{sndDistance1Meters} m</span>
            </div>
            <input
              type="range"
              min={2}
              max={100}
              step={2}
              value={sndDistance1Meters}
              onChange={(e) => setSndDistance1Meters(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-amber-300">Khoảng cách r₂ (m)</span>
              <span className="font-mono text-amber-300">{sndDistance2Meters} m</span>
            </div>
            <input
              type="range"
              min={5}
              max={200}
              step={5}
              value={sndDistance2Meters}
              onChange={(e) => setSndDistance2Meters(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Ống cộng hưởng L (m)</span>
              <span className="font-mono text-cyan-300">{sndTubeLengthMeters.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2.0}
              step={0.05}
              value={sndTubeLengthMeters}
              onChange={(e) => setSndTubeLengthMeters(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">Chế độ ống khí n</span>
              <span className="font-mono text-amber-300">n = {sndModeIndexN}</span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={sndModeIndexN}
              onChange={(e) => setSndModeIndexN(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
        </div>
      </div>
    );
  };

  // ==========================================================================
  // RENDER SOLVER OUTPUT SUMMARY CARDS & GRAPHS
  // ==========================================================================

  const renderSolverMetricsAndGraphs = () => {
    if (moduleId === 'problem_g11_mechanical_wave_propagation') {
      const out = propagationOutput;
      return (
        <div className="space-y-4">
          {/* Key Numeric Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Bước sóng λ = v/f</div>
              <div className="text-lg font-bold text-cyan-300">
                {out.wavelengthMeters.toFixed(3)} m
              </div>
              <div className="text-[11px] text-slate-500">
                Chu kỳ T = {out.periodSec.toFixed(3)} s
              </div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Độ lệch pha Δφ(M₁, M₂)</div>
              <div className="text-lg font-bold text-purple-300">
                {out.phaseDifferencePiMultiple.toFixed(2)}π rad
              </div>
              <div className="text-[11px] text-slate-400">{out.phaseRelationLabelVi}</div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Tốc độ truyền sóng v</div>
              <div className="text-lg font-bold text-emerald-300">
                {out.waveSpeedMps.toFixed(2)} m/s
              </div>
              <div className="text-[11px] text-slate-500">Truyền pha không đổi</div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Vận tốc phần tử cực đại ωA</div>
              <div className="text-lg font-bold text-amber-300">
                {out.maxParticleVelocityCmPerS.toFixed(1)} cm/s
              </div>
              <div className="text-[11px] text-slate-500">
                = {out.maxParticleVelocityMps.toFixed(3)} m/s ≠ v
              </div>
            </div>
          </div>

          {/* Wave equation banner */}
          <div className="bg-slate-900/80 border border-cyan-500/30 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Phương trình sóng tức thời:
            </span>
            <MathRenderer content={`$${out.waveEquationStringVi}$`} />
          </div>

          {/* Synchronized Dual Recharts Graphs: Spatial u(x) and Temporal u(t) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Đồ thị không gian u(x) tại thời điểm t = {simTimeSec.toFixed(2)} s
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={out.spatialProfile}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="xMeters"
                      stroke="#94a3b8"
                      fontSize={11}
                      label={{ value: 'x (m)', position: 'insideBottomRight', offset: -4 }}
                    />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <ReferenceLine y={0} stroke="#475569" />
                    <Line
                      type="monotone"
                      dataKey="uCm"
                      name="Li độ u(x) (cm)"
                      stroke="#22d3ee"
                      strokeWidth={2.2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Đồ thị thời gian u(x₁, t) và u(x₂, t) tại hai điểm cố định
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={out.temporalSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="tSec"
                      stroke="#94a3b8"
                      fontSize={11}
                      label={{ value: 't (s)', position: 'insideBottomRight', offset: -4 }}
                    />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <ReferenceLine y={0} stroke="#475569" />
                    <Line
                      type="monotone"
                      dataKey="uPoint1Cm"
                      name={`u(x₁=${out.point1XMeters}m) (cm)`}
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="uPoint2Cm"
                      name={`u(x₂=${out.point2XMeters}m) (cm)`}
                      stroke="#f43f5e"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (moduleId === 'problem_g11_wave_interference') {
      const out = interferenceOutput;
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Bước sóng λ = v/f</div>
              <div className="text-lg font-bold text-cyan-300">
                {out.wavelengthCm.toFixed(2)} cm
              </div>
              <div className="text-[11px] text-slate-500">
                Tỉ số d/λ = {(out.sourceSeparationCm / out.wavelengthCm).toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Hiệu đường đi Δd = d₂ − d₁</div>
              <div className="text-lg font-bold text-amber-300">
                {out.signedPathDifferenceCm.toFixed(2)} cm
              </div>
              <div className="text-[11px] text-slate-400">
                = {out.pathDifferenceOverLambda.toFixed(2)}λ
              </div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Biên độ tổng hợp A_M</div>
              <div className="text-lg font-bold text-emerald-300">
                {out.resultantAmplitudeCm.toFixed(2)} cm
              </div>
              <div className="text-[11px] text-slate-400">
                A_max={out.maxPossibleAmplitudeCm} • A_min={out.minPossibleAmplitudeCm} cm
              </div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Số vân trên đoạn S₁S₂</div>
              <div className="text-lg font-bold text-purple-300">
                {out.totalConstructiveLinesOnSegment} CĐ / {out.totalDestructiveLinesOnSegment} CT
              </div>
              <div className="text-[11px] text-slate-400">{out.perpendicularBisectorTypeVi}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Amplitude profile along segment S1S2 */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Phân bố biên độ giao thoa A(x) dọc theo đoạn thẳng nối hai nguồn S₁S₂
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={out.segmentAmplitudeProfile}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="xCm" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      type="monotone"
                      dataKey="resultantAmplitudeCm"
                      name="Biên độ A(x) hiện tại (cm)"
                      stroke="#10b981"
                      strokeWidth={2.3}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="inPhaseReferenceAmplitudeCm"
                      name="Chuẩn cùng pha Δφ₀=0 (cm)"
                      stroke="#64748b"
                      strokeDasharray="4 4"
                      strokeWidth={1.4}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Diagnostic points table */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 overflow-x-auto">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Bảng khảo sát các vị trí đặc trưng trong trường giao thoa
              </div>
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5 pr-2">Vị trí</th>
                    <th className="py-1.5 px-2">Δd (cm)</th>
                    <th className="py-1.5 px-2">Δd/λ</th>
                    <th className="py-1.5 px-2">A_M (cm)</th>
                    <th className="py-1.5 pl-2">Tính chất</th>
                  </tr>
                </thead>
                <tbody>
                  {out.diagnosticPoints.map((pt, idx) => (
                    <tr key={idx} className="border-b border-slate-800/60 text-slate-200">
                      <td className="py-1.5 pr-2 font-medium">{pt.labelVi}</td>
                      <td className="py-1.5 px-2 font-mono">{pt.pathDifferenceCm.toFixed(2)}</td>
                      <td className="py-1.5 px-2 font-mono">{pt.deltaOverLambda.toFixed(2)}</td>
                      <td className="py-1.5 px-2 font-mono text-cyan-300">
                        {pt.amplitudeCm.toFixed(2)}
                      </td>
                      <td className="py-1.5 pl-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            pt.classificationVi === 'Cực đại'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : pt.classificationVi === 'Cực tiểu'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {pt.classificationVi}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      );
    }

    if (moduleId === 'problem_g11_standing_waves') {
      const out = standingWaveOutput;
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Tần số cộng hưởng f_n</div>
              <div className="text-lg font-bold text-amber-300">
                {out.resonantFrequencyHz.toFixed(2)} Hz
              </div>
              <div className="text-[11px] text-slate-400">
                Họa âm bậc m = {out.harmonicNumberM} (f₁ = {out.fundamentalFrequencyHz.toFixed(1)}{' '}
                Hz)
              </div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Bước sóng λ_n</div>
              <div className="text-lg font-bold text-cyan-300">
                {out.wavelengthMeters.toFixed(3)} m
              </div>
              <div className="text-[11px] text-slate-400">
                Tốc độ v = {out.waveSpeedMps.toFixed(1)} m/s
              </div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Số nút & Số bụng</div>
              <div className="text-lg font-bold text-emerald-300">
                {out.nodesCount} nút • {out.antinodesCount} bụng
              </div>
              <div className="text-[11px] text-slate-400">
                Biên độ bụng 2A = {out.antinodeMaxAmplitudeCm.toFixed(1)} cm
              </div>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
              <div className="text-[11px] text-slate-400">Khoảng cách đặc trưng</div>
              <div className="text-lg font-bold text-purple-300">
                λ/2 = {out.nodeToNodeDistanceMeters.toFixed(3)} m
              </div>
              <div className="text-[11px] text-slate-400">
                Nút–Bụng: λ/4 = {out.nodeToAntinodeDistanceMeters.toFixed(3)} m
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Hình bao biên độ sóng dừng ±2A|sin(kx)| và li độ tức thời u(x, t)
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={out.spatialProfile}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="xMeters" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Line
                      type="monotone"
                      dataKey="envelopePositiveCm"
                      name="Biên trên +A(x)"
                      stroke="#38bdf8"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="envelopeNegativeCm"
                      name="Biên dưới -A(x)"
                      stroke="#38bdf8"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="instantDisplacementCm"
                      name="Li độ u(x,t) (cm)"
                      stroke="#10b981"
                      strokeWidth={2.3}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Phổ tần số cộng hưởng các họa âm được phép (f_m = m·f₁)
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={out.resonanceSpectrum}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="frequencyHz" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <ReferenceLine
                      x={out.resonantFrequencyHz}
                      stroke="#f59e0b"
                      strokeDasharray="3 3"
                    />
                    <Line
                      type="monotone"
                      dataKey="responseAmplitudeCm"
                      name="Đáp ứng cộng hưởng (cm)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Module 4 metrics & graphs
    const out = soundWaveOutput;
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
            <div className="text-[11px] text-slate-400">Tốc độ âm & Bước sóng</div>
            <div className="text-lg font-bold text-cyan-300">
              {out.waveSpeedMps.toFixed(1)} m/s
            </div>
            <div className="text-[11px] text-slate-400">
              λ = {out.wavelengthMeters.toFixed(4)} m
            </div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
            <div className="text-[11px] text-slate-400">Tại r₁ = {out.distance1Meters} m</div>
            <div className="text-lg font-bold text-emerald-300">
              L₁ = {out.level1Db.toFixed(2)} dB
            </div>
            <div className="text-[11px] text-slate-400">
              I₁ = {out.intensity1Wm2.toExponential(2)} W/m²
            </div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
            <div className="text-[11px] text-slate-400">Tại r₂ = {out.distance2Meters} m</div>
            <div className="text-lg font-bold text-amber-300">
              L₂ = {out.level2Db.toFixed(2)} dB
            </div>
            <div className="text-[11px] text-slate-400">
              ΔL = {out.levelDifferenceDb.toFixed(2)} dB
            </div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-3">
            <div className="text-[11px] text-slate-400">Cộng hưởng ống khí (n={out.modeIndexN})</div>
            <div className="text-lg font-bold text-purple-300">
              f_n = {out.resonantFrequencyHz.toFixed(1)} Hz
            </div>
            <div className="text-[11px] text-slate-400">
              f₁ = {out.fundamentalFrequencyHz.toFixed(1)} Hz
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
            <div className="text-xs font-semibold text-slate-300 mb-2">
              Đồ thị suy giảm mức cường độ âm L(r) (dB) theo khoảng cách r
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={out.distanceDecayCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="distanceMeters" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line
                    type="monotone"
                    dataKey="levelDb"
                    name="Mức cường độ âm L(r) (dB)"
                    stroke="#10b981"
                    strokeWidth={2.3}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
            <div className="text-xs font-semibold text-slate-300 mb-2">
              5 tần số họa âm cộng hưởng đầu tiên của ống khí ({out.tubeBoundaryLabelVi})
            </div>
            <div className="space-y-2 mt-3">
              {out.firstFiveHarmonicsHz.map((freq, idx) => {
                const mOrder = out.tubeBoundaryCondition === 'pipe_open_closed' ? 2 * idx + 1 : idx + 1;
                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                      idx + 1 === out.modeIndexN
                        ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200 font-semibold'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    <span>
                      Chế độ n = {idx + 1} (Họa âm bậc m = {mOrder})
                    </span>
                    <span className="font-mono text-amber-300">{freq.toFixed(2)} Hz</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800/90 hover:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại THPTQG Problem Lab
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-1 rounded-md">
                {meta.gradeBadge}
              </span>
              {onOpenCanonicalExperiment && (
                <button
                  type="button"
                  onClick={() => onOpenCanonicalExperiment(meta.canonicalId)}
                  className="text-xs font-medium text-amber-300 hover:text-amber-200 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-md transition"
                >
                  Liên kết thí nghiệm gốc: {meta.canonicalLabelVi}
                </button>
              )}
            </div>
          </div>

          <h1 className="text-xl md:text-2xl font-bold text-white mb-1">{meta.titleVi}</h1>
          <p className="text-xs md:text-sm text-slate-300 mb-3">{meta.subtitleVi}</p>

          <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2.5 overflow-x-auto">
            <MathRenderer content={`$$${meta.summaryFormulaLatex}$$`} />
          </div>
        </div>

        {/* 4-Tab Bar */}
        <div className="flex flex-wrap gap-2 bg-slate-900/80 p-1.5 rounded-xl border border-slate-800">
          {(
            [
              ['simulation', 'Tab 1 — Mô phỏng và thí nghiệm', Sliders],
              ['variations', 'Tab 2 — Biến thể bài toán (4)', Layers],
              ['practice', 'Tab 3 — Luyện tập THPTQG (8 câu)', HelpCircle],
              ['solution', 'Tab 4 — Lời giải từng bước (8 bước)', BookOpen],
            ] as const
          ).map(([tabKey, tabLabel, IconComp]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition ${
                activeTab === tabKey
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <IconComp className="w-4 h-4" />
              {tabLabel}
            </button>
          ))}
        </div>

        {/* TAB 1: SIMULATION AND EXPERIMENT */}
        {activeTab === 'simulation' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left column: Controls + Playback */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    Điều khiển thời gian
                  </span>
                  <span className="font-mono text-xs text-slate-300">
                    t = {simTimeSec.toFixed(2)} s
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                      isPlaying
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    }`}
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isPlaying ? 'Tạm dừng' : 'Chạy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setSimTimeSec((prev) => Number((prev + 0.05).toFixed(3)));
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  >
                    <StepForward className="w-3.5 h-3.5" />
                    Bước +0,05s
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setSimTimeSec(0);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Đặt lại
                  </button>
                </div>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 mb-3">
                  Thông số vật lí điều chỉnh
                </div>
                {renderParameterControls()}
              </div>
            </div>

            {/* Right column: SVG Canvas + Metrics + Graphs */}
            <div className="lg:col-span-8 space-y-4">
              {moduleId === 'problem_g11_mechanical_wave_propagation' &&
                renderModule1PropagationSVG()}
              {moduleId === 'problem_g11_wave_interference' && renderModule2InterferenceSVG()}
              {moduleId === 'problem_g11_standing_waves' && renderModule3StandingWaveSVG()}
              {moduleId === 'problem_g11_sound_waves_acoustic_resonance' &&
                renderModule4SoundWaveSVG()}

              {renderSolverMetricsAndGraphs()}
            </div>
          </div>
        )}

        {/* TAB 2: PROBLEM VARIATIONS */}
        {activeTab === 'variations' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
              <h2 className="text-base font-bold text-white mb-1">
                Các biến thể bài toán trọng tâm trong đề thi THPTQG
              </h2>
              <p className="text-xs text-slate-400">
                Chọn một biến thể để nạp bộ thông số chuẩn vào bộ giải và chuyển sang màn hình mô
                phỏng trực quan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {moduleVariations.map((v) => (
                <div
                  key={v.id}
                  className="bg-slate-900/90 border border-slate-800 hover:border-cyan-500/40 rounded-xl p-4 flex flex-col justify-between transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-semibold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-0.5 rounded">
                        {v.badgeVi}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white mb-1">{v.titleVi}</h3>
                    <div className="text-xs font-mono text-amber-300 mb-2">{v.subtitleVi}</div>
                    <p className="text-xs text-slate-300 leading-relaxed mb-4">
                      {v.descriptionVi}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={v.apply}
                    className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition"
                  >
                    Nạp cấu hình biến thể & Mở mô phỏng
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: THPTQG PRACTICE QUESTIONS */}
        {activeTab === 'practice' && (
          <div className="space-y-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Dạng bài luyện tập theo cấu trúc THPTQG
                </span>
                <h2 className="text-base font-bold text-white mt-0.5">
                  Bộ 8 câu hỏi rèn luyện kỹ năng giải nhanh & tư duy bản chất vật lí
                </h2>
              </div>

              <div className="flex gap-2">
                {(
                  [
                    ['A', 'Phần I — Trắc nghiệm 4 lựa chọn (3 câu)'],
                    ['B', 'Phần II — Đúng / Sai 4 mệnh đề (2 câu)'],
                    ['C', 'Phần III — Trả lời ngắn số học (3 câu)'],
                  ] as const
                ).map(([mKey, mLabel]) => (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => setPracticeMode(mKey)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                      practiceMode === mKey
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                    }`}
                  >
                    {mLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* MODE A: 3 Multiple Choice Questions */}
            {practiceMode === 'A' && (
              <div className="space-y-4">
                {practiceQuestionSet.modeA.map((q, qIdx) => {
                  const chosen = selectedMC[q.id];
                  const isSubmitted = Boolean(submittedMC[q.id]);
                  const isCorrect = chosen === q.correctIndex;

                  return (
                    <div
                      key={q.id}
                      className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="text-xs font-bold text-cyan-300">
                        Câu {qIdx + 1} (Trắc nghiệm nhiều lựa chọn)
                      </div>
                      <div className="text-sm text-slate-100 leading-relaxed">
                        <MathRenderer content={q.questionVi} />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {q.optionsVi.map((opt, optIdx) => {
                          const letter = ['A', 'B', 'C', 'D'][optIdx];
                          const isSelected = chosen === optIdx;
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() =>
                                setSelectedMC((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              className={`p-3 rounded-lg border text-left text-xs transition flex items-start gap-2 ${
                                isSelected
                                  ? 'bg-cyan-500/20 border-cyan-400 text-white'
                                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <span className="font-bold text-cyan-300">{letter}.</span>
                              <div className="flex-1">
                                <MathRenderer content={opt} />
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          disabled={chosen === undefined}
                          onClick={() =>
                            setSubmittedMC((prev) => ({ ...prev, [q.id]: true }))
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs"
                        >
                          Kiểm tra đáp án
                        </button>
                        {isSubmitted && (
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              isCorrect ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {isCorrect ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                Chính xác!
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4" />
                                Chưa đúng (Đáp án đúng: {['A', 'B', 'C', 'D'][q.correctIndex]})
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      {isSubmitted && (
                        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3 text-xs text-slate-300">
                          <div className="font-semibold text-cyan-300 mb-1">Giải thích chi tiết:</div>
                          <MathRenderer content={q.explanationVi} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* MODE B: 2 True/False Questions with 4 statements each */}
            {practiceMode === 'B' && (
              <div className="space-y-4">
                {practiceQuestionSet.modeB.map((q, qIdx) => {
                  const currentChoices = selectedTF[q.id] || {};
                  const isSubmitted = Boolean(submittedTF[q.id]);

                  return (
                    <div
                      key={q.id}
                      className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="text-xs font-bold text-cyan-300">
                        Câu {qIdx + 1} (Trắc nghiệm Đúng / Sai 4 mệnh đề a, b, c, d)
                      </div>
                      <div className="text-sm text-slate-100 leading-relaxed">
                        <MathRenderer content={q.stemVi} />
                      </div>

                      <div className="space-y-2.5">
                        {q.statements.map((st) => {
                          const userVal = currentChoices[st.id];
                          const isStCorrect = userVal === st.isTrue;

                          return (
                            <div
                              key={st.id}
                              className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-xs text-slate-200 flex-1">
                                  <span className="font-bold text-cyan-300 mr-1.5">
                                    {st.id})
                                  </span>
                                  <MathRenderer content={st.textVi} />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedTF((prev) => ({
                                        ...prev,
                                        [q.id]: { ...(prev[q.id] || {}), [st.id]: true },
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                                      userVal === true
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                                        : 'bg-slate-900 text-slate-400 border-slate-700'
                                    }`}
                                  >
                                    Đúng
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedTF((prev) => ({
                                        ...prev,
                                        [q.id]: { ...(prev[q.id] || {}), [st.id]: false },
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                                      userVal === false
                                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/50'
                                        : 'bg-slate-900 text-slate-400 border-slate-700'
                                    }`}
                                  >
                                    Sai
                                  </button>
                                </div>
                              </div>

                              {isSubmitted && (
                                <div
                                  className={`text-xs pt-1.5 border-t border-slate-800/80 ${
                                    isStCorrect ? 'text-emerald-300' : 'text-rose-300'
                                  }`}
                                >
                                  <strong>
                                    {isStCorrect ? '✓ Chính xác' : '✗ Chưa đúng'} (Đáp án:{' '}
                                    {st.isTrue ? 'Đúng' : 'Sai'}):
                                  </strong>{' '}
                                  <MathRenderer content={st.explanationVi} />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSubmittedTF((prev) => ({ ...prev, [q.id]: true }))
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
                      >
                        Chấm điểm 4 mệnh đề
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* MODE C: 3 Numerical Short-Answer Questions */}
            {practiceMode === 'C' && (
              <div className="space-y-4">
                {practiceQuestionSet.modeC.map((q, qIdx) => {
                  const raw = shortInputs[q.id] ?? '';
                  const isSubmitted = Boolean(submittedSA[q.id]);
                  const validation = validateMechanicalWaveShortAnswer(
                    raw,
                    q.expectedValue,
                    q.relativeTolerance,
                    q.absoluteTolerance
                  );

                  return (
                    <div
                      key={q.id}
                      className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="text-xs font-bold text-cyan-300">
                        Câu {qIdx + 1} (Trả lời ngắn — Chấp nhận dấu phẩy &quot;,&quot; hoặc dấu
                        chấm &quot;.&quot; thập phân)
                      </div>
                      <div className="text-sm text-slate-100 leading-relaxed">
                        <MathRenderer content={q.questionVi} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="text"
                          value={raw}
                          onChange={(e) =>
                            setShortInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Nhập số (VD: 2,4 hoặc 2.4)"
                          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-mono w-48 focus:outline-none focus:border-cyan-400"
                        />
                        {q.unitLabel && (
                          <span className="text-xs font-mono text-slate-400">{q.unitLabel}</span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setSubmittedSA((prev) => ({ ...prev, [q.id]: true }))
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
                        >
                          Kiểm tra kết quả
                        </button>

                        {isSubmitted && (
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              validation.isCorrect ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {validation.isCorrect ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                Chính xác! (Đáp số chuẩn: {q.expectedValue} {q.unitLabel})
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4" />
                                Chưa khớp (Đáp số chuẩn: {q.expectedValue} {q.unitLabel})
                              </>
                            )}
                          </span>
                        )}
                      </div>

                      {isSubmitted && (
                        <div className="bg-slate-950/90 border border-slate-800 rounded-lg p-3 text-xs text-slate-300">
                          <div className="font-semibold text-cyan-300 mb-1">Hướng dẫn giải:</div>
                          <MathRenderer content={q.explanationVi} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: 8-STEP GUIDED SOLUTION */}
        {activeTab === 'solution' && (
          <div className="space-y-4">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                  Phương pháp giải chuẩn 8 bước (Đồng bộ với thông số hiện tại)
                </span>
                <h2 className="text-base font-bold text-white mt-0.5">
                  {guidedSolution.problemTitleVi}
                </h2>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleAllSteps(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30"
                >
                  Mở tất cả 8 bước
                </button>
                <button
                  type="button"
                  onClick={() => toggleAllSteps(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700"
                >
                  Thu gọn tất cả
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {guidedSolution.steps.map((step) => {
                const isOpen = Boolean(expandedSteps[step.stepNumber]);
                return (
                  <div
                    key={step.stepNumber}
                    className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSteps((prev) => ({
                          ...prev,
                          [step.stepNumber]: !prev[step.stepNumber],
                        }))
                      }
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-800/50 transition"
                    >
                      <span className="text-xs md:text-sm font-bold text-cyan-300">
                        {step.titleVi}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 space-y-2.5 border-t border-slate-800/60">
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {step.contentVi}
                        </p>
                        <div className="bg-slate-950/90 border border-slate-800 rounded-lg px-3.5 py-2.5 overflow-x-auto">
                          <MathRenderer content={`$$${step.formulaLatex}$$`} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Common exam mistakes */}
            <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
                Các bẫy và sai lầm thường gặp trong đề thi THPTQG
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {guidedSolution.commonMistakes.map((m) => (
                  <div
                    key={m.id}
                    className="bg-slate-950/80 border border-rose-500/20 rounded-lg p-3 space-y-1.5"
                  >
                    <div className="text-xs font-bold text-rose-300">{m.mistakeTitleVi}</div>
                    <p className="text-xs text-slate-300">
                      <strong className="text-rose-400">Vì sao sai:</strong> {m.whyWrongVi}
                    </p>
                    <p className="text-xs text-emerald-300">
                      <strong>Nguyên tắc đúng:</strong> {m.correctPrincipleVi}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
