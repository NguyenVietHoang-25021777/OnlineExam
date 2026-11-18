import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  FastForward,
  Layers,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Target,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MathRenderer, enhanceMathTree } from '../common/MathRenderer';
import {
  ChargedParticleModuleId,
  CyclotronPhaseMode,
  MagneticFieldOrientation3D,
  PerpendicularMagneticFieldDirection,
  ProblemElectricFieldScenarioId,
  ProblemMagneticFieldCaseId,
  ProblemVelocitySelectorScenarioId,
  UniformPlateFieldDirection,
  calculateProblemCyclotronAccelerator,
  calculateProblemElectricFieldParticle,
  calculateProblemMagneticFieldParticle,
  calculateProblemVelocitySelector,
  generateChargedParticleGuidedSolution,
  generateChargedParticlePracticeQuestions,
  validateSlidingRodShortAnswer,
} from './physicsEngine';

export interface ChargedParticleProblemLabWorkspacesProps {
  activeModuleId: ChargedParticleModuleId;
  onSelectModule: (moduleId: ChargedParticleModuleId) => void;
  onOpenCanonicalExperiment?: (experimentId: string) => void;
}

type SubViewTabId = 'simulation' | 'variations' | 'practice' | 'solutions';

const CHARGED_PARTICLE_MODULE_TABS: {
  id: ChargedParticleModuleId;
  code: string;
  shortTitleVi: string;
  titleVi: string;
  knttRefVi: string;
  canonicalExpId: string;
  canonicalExpLabelVi: string;
}[] = [
  {
    id: 'problem_g11_charged_particle_uniform_electric_field',
    code: 'THPTQG-11.E1',
    shortTitleVi: '1. Hạt trong Điện trường đều',
    titleVi: 'Chuyển động của hạt mang điện trong điện trường đều (Quỹ đạo Parabol & Sau khi ra khỏi tụ)',
    knttRefVi: 'Vật lí 11 KNTT • Chương III • Bài 18 & Bài 19: Điện trường đều & Thế năng điện',
    canonicalExpId: 'exp_g11_uniform_electric_field_deflection',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #40 (Hạt mang điện trong E đều)',
  },
  {
    id: 'problem_g12_velocity_selector',
    code: 'THPTQG-12.EB1',
    shortTitleVi: '2. Bộ chọn vận tốc (E × B)',
    titleVi: 'Bộ chọn vận tốc — Chuyển động của hạt mang điện trong điện trường và từ trường vuông góc',
    knttRefVi: 'Vật lí 12 KNTT • Chương III & Chuyên đề: Lực Lorentz tổng quát F = q(E + v × B)',
    canonicalExpId: 'exp_lorentz_force_magnetic',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #30 (Lực Lorentz)',
  },
  {
    id: 'problem_g12_cyclotron_accelerator',
    code: 'THPTQG-12.EB2',
    shortTitleVi: '3. Máy gia tốc Cyclotron',
    titleVi: 'Máy gia tốc hạt Cyclotron — Gia tốc cộng hưởng qua khe điện trường & Quỹ đạo xoắn trong cực D',
    knttRefVi: 'Vật lí 12 KNTT • Chuyên đề học tập & Đề thi Đánh giá Tư duy / THPTQG Vận dụng cao',
    canonicalExpId: 'exp_lorentz_force_magnetic',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #30 (Quỹ đạo từ trường)',
  },
  {
    id: 'problem_g12_charged_particle_uniform_magnetic_field',
    code: 'THPTQG-12.B1',
    shortTitleVi: '4. Lực Lorentz & Quỹ đạo 3D (B đều)',
    titleVi: 'Chuyển động của hạt mang điện trong từ trường đều — Quỹ đạo Tròn, Thẳng và Xoắn ốc 3D',
    knttRefVi: 'Vật lí 12 KNTT • Chương III • Bài 15: Lực từ & Lực Lorentz',
    canonicalExpId: 'exp_lorentz_force_magnetic',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #30 (Lực Lorentz)',
  },
];

export const ChargedParticleProblemLabWorkspaces: React.FC<
  ChargedParticleProblemLabWorkspacesProps
> = ({ activeModuleId, onSelectModule, onOpenCanonicalExperiment }) => {
  const [activeTab, setActiveTab] = useState<SubViewTabId>('simulation');
  const [practiceMode, setPracticeMode] = useState<'modeA' | 'modeB' | 'modeC'>('modeA');
  const [mcqSelections, setMcqSelections] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [tfSelections, setTfSelections] = useState<
    Record<string, Record<'a' | 'b' | 'c' | 'd', boolean>>
  >({});
  const [shortAnswerInputs, setShortAnswerInputs] = useState<Record<string, string>>({});
  const [shortAnswerSubmitted, setShortAnswerSubmitted] = useState<Record<string, boolean>>({});
  const [revealedStepCount, setRevealedStepCount] = useState<number>(8);

  // ==========================================================================
  // MODULE 1 STATE: CHARGED PARTICLE IN UNIFORM ELECTRIC FIELD
  // ==========================================================================
  const [efScenario, setEfScenario] =
    useState<ProblemElectricFieldScenarioId>('scenario_B_perpendicular');
  const [efChargeMicroC, setEfChargeMicroC] = useState<number>(2.0); // +2.0 uC
  const [efMassMg, setEfMassMg] = useState<number>(1.0); // 1.0 mg = 1e-6 kg
  const [efVoltageVolts, setEfVoltageVolts] = useState<number>(160);
  const [efSeparationMeters, setEfSeparationMeters] = useState<number>(0.08);
  const [efPlateLengthMeters, setEfPlateLengthMeters] = useState<number>(0.2);
  const [efFieldDirection, setEfFieldDirection] =
    useState<UniformPlateFieldDirection>('downward');
  const [efVx0, setEfVx0] = useState<number>(100);
  const [efVy0, setEfVy0] = useState<number>(0);
  const [efY0, setEfY0] = useState<number>(0);
  const [efTimeProgress, setEfTimeProgress] = useState<number>(1.0); // 0..1 fraction of totalSimulationTime
  const [efPlaying, setEfPlaying] = useState<boolean>(false);
  const [efSpeedMultiplier, setEfSpeedMultiplier] = useState<number>(1);

  const handleSelectEfScenario = (sc: ProblemElectricFieldScenarioId) => {
    setEfPlaying(false);
    setEfScenario(sc);
    setEfTimeProgress(1.0);
    if (sc === 'scenario_A_rest') {
      setEfChargeMicroC(2.0);
      setEfMassMg(1.0);
      setEfVoltageVolts(160);
      setEfSeparationMeters(0.08);
      setEfPlateLengthMeters(0.2);
      setEfVx0(0);
      setEfVy0(0);
      setEfY0(0.02);
      setEfFieldDirection('downward');
    } else if (sc === 'scenario_B_perpendicular') {
      setEfChargeMicroC(2.0);
      setEfMassMg(1.0);
      setEfVoltageVolts(160);
      setEfSeparationMeters(0.08);
      setEfPlateLengthMeters(0.2);
      setEfVx0(100);
      setEfVy0(0);
      setEfY0(0);
      setEfFieldDirection('downward');
    } else if (sc === 'scenario_C_oblique') {
      setEfChargeMicroC(2.0);
      setEfMassMg(1.0);
      setEfVoltageVolts(200);
      setEfSeparationMeters(0.08);
      setEfPlateLengthMeters(0.2);
      setEfVx0(100);
      setEfVy0(6.0);
      setEfY0(-0.01);
      setEfFieldDirection('downward');
    } else if (sc === 'scenario_D_negative') {
      setEfChargeMicroC(-2.0);
      setEfMassMg(1.0);
      setEfVoltageVolts(160);
      setEfSeparationMeters(0.08);
      setEfPlateLengthMeters(0.2);
      setEfVx0(100);
      setEfVy0(0);
      setEfY0(0);
      setEfFieldDirection('downward');
    } else if (sc === 'scenario_E_exit_drift') {
      setEfChargeMicroC(2.0);
      setEfMassMg(1.0);
      setEfVoltageVolts(180);
      setEfSeparationMeters(0.08);
      setEfPlateLengthMeters(0.16);
      setEfVx0(100);
      setEfVy0(0);
      setEfY0(0);
      setEfFieldDirection('downward');
    }
  };

  const efOutput = useMemo(() => {
    const base = calculateProblemElectricFieldParticle({
      scenarioId: efScenario,
      chargeCoulombs: efChargeMicroC * 1e-6,
      massKg: efMassMg * 1e-6,
      plateVoltageVolts: efVoltageVolts,
      plateSeparationMeters: efSeparationMeters,
      plateLengthMeters: efPlateLengthMeters,
      postFieldDriftLengthMeters: efScenario === 'scenario_E_exit_drift' ? 0.12 : 0.06,
      fieldDirection: efFieldDirection,
      initialX: 0,
      initialY: efY0,
      initialVelocityX: efVx0,
      initialVelocityY: efVy0,
    });
    const evalT = efTimeProgress * base.totalSimulationTimeSeconds;
    return calculateProblemElectricFieldParticle({
      scenarioId: efScenario,
      chargeCoulombs: efChargeMicroC * 1e-6,
      massKg: efMassMg * 1e-6,
      plateVoltageVolts: efVoltageVolts,
      plateSeparationMeters: efSeparationMeters,
      plateLengthMeters: efPlateLengthMeters,
      postFieldDriftLengthMeters: efScenario === 'scenario_E_exit_drift' ? 0.12 : 0.06,
      fieldDirection: efFieldDirection,
      initialX: 0,
      initialY: efY0,
      initialVelocityX: efVx0,
      initialVelocityY: efVy0,
      evaluationTimeSeconds: evalT,
    });
  }, [
    efScenario,
    efChargeMicroC,
    efMassMg,
    efVoltageVolts,
    efSeparationMeters,
    efPlateLengthMeters,
    efFieldDirection,
    efVx0,
    efVy0,
    efY0,
    efTimeProgress,
  ]);

  // ==========================================================================
  // MODULE 2 STATE: VELOCITY SELECTOR (CROSSED E AND B FIELDS)
  // ==========================================================================
  const [vsScenario, setVsScenario] =
    useState<ProblemVelocitySelectorScenarioId>('scenario_A_balanced');
  const [vsChargeSign, setVsChargeSign] = useState<number>(1); // +1, -1
  const [vsChargeMicroC, setVsChargeMicroC] = useState<number>(20.0);
  const [vsMassMg, setVsMassMg] = useState<number>(0.05);
  const [vsSpeedMps, setVsSpeedMps] = useState<number>(200);
  const [vsElectricVpm, setVsElectricVpm] = useState<number>(100);
  const [vsMagneticTesla, setVsMagneticTesla] = useState<number>(0.5);
  const [vsEDir, setVsEDir] = useState<UniformPlateFieldDirection>('downward');
  const [vsBDir, setVsBDir] =
    useState<PerpendicularMagneticFieldDirection>('into_screen');
  const [vsProgress, setVsProgress] = useState<number>(1.0);
  const [vsPlaying, setVsPlaying] = useState<boolean>(false);

  const handleSelectVsScenario = (sc: ProblemVelocitySelectorScenarioId) => {
    setVsPlaying(false);
    setVsScenario(sc);
    setVsProgress(1.0);
    if (sc === 'scenario_A_balanced') {
      setVsChargeSign(1);
      setVsElectricVpm(100);
      setVsMagneticTesla(0.5);
      setVsSpeedMps(200); // E/B = 200
      setVsEDir('downward');
      setVsBDir('into_screen');
    } else if (sc === 'scenario_B_fast') {
      setVsChargeSign(1);
      setVsElectricVpm(100);
      setVsMagneticTesla(0.5);
      setVsSpeedMps(300); // v > E/B
      setVsEDir('downward');
      setVsBDir('into_screen');
    } else if (sc === 'scenario_C_slow') {
      setVsChargeSign(1);
      setVsElectricVpm(100);
      setVsMagneticTesla(0.5);
      setVsSpeedMps(110); // v < E/B
      setVsEDir('downward');
      setVsBDir('into_screen');
    } else if (sc === 'scenario_D_negative_charge') {
      setVsChargeSign(-1);
      setVsElectricVpm(100);
      setVsMagneticTesla(0.5);
      setVsSpeedMps(200); // Still balanced at E/B!
      setVsEDir('downward');
      setVsBDir('into_screen');
    } else if (sc === 'scenario_E_reversed_B') {
      setVsChargeSign(1);
      setVsElectricVpm(100);
      setVsMagneticTesla(0.5);
      setVsSpeedMps(200);
      setVsEDir('downward');
      setVsBDir('out_of_screen'); // F_E and F_B both point downward!
    } else if (sc === 'scenario_F_high_E') {
      setVsChargeSign(1);
      setVsElectricVpm(160);
      setVsMagneticTesla(0.5);
      setVsSpeedMps(200);
      setVsEDir('downward');
      setVsBDir('into_screen');
    } else if (sc === 'scenario_G_high_B') {
      setVsChargeSign(1);
      setVsElectricVpm(100);
      setVsMagneticTesla(0.8);
      setVsSpeedMps(200);
      setVsEDir('downward');
      setVsBDir('into_screen');
    }
  };

  const vsOutput = useMemo(() => {
    const base = calculateProblemVelocitySelector({
      scenarioId: vsScenario,
      chargeCoulombs: vsChargeSign * vsChargeMicroC * 1e-6,
      massKg: vsMassMg * 1e-6,
      initialSpeedMps: vsSpeedMps,
      electricFieldVpm: vsElectricVpm,
      electricFieldDirection: vsEDir,
      magneticFieldTesla: vsMagneticTesla,
      magneticFieldDirection: vsBDir,
      selectorLengthMeters: 0.2,
      plateSeparationMeters: 0.08,
      apertureHalfWidthMeters: 0.005,
    });
    const evalT = vsProgress * base.transitTimeSeconds;
    return calculateProblemVelocitySelector({
      scenarioId: vsScenario,
      chargeCoulombs: vsChargeSign * vsChargeMicroC * 1e-6,
      massKg: vsMassMg * 1e-6,
      initialSpeedMps: vsSpeedMps,
      electricFieldVpm: vsElectricVpm,
      electricFieldDirection: vsEDir,
      magneticFieldTesla: vsMagneticTesla,
      magneticFieldDirection: vsBDir,
      selectorLengthMeters: 0.2,
      plateSeparationMeters: 0.08,
      apertureHalfWidthMeters: 0.005,
      evaluationTimeSeconds: evalT,
    });
  }, [
    vsScenario,
    vsChargeSign,
    vsChargeMicroC,
    vsMassMg,
    vsSpeedMps,
    vsElectricVpm,
    vsEDir,
    vsMagneticTesla,
    vsBDir,
    vsProgress,
  ]);

  // ==========================================================================
  // MODULE 3 STATE: CYCLOTRON PARTICLE ACCELERATOR
  // ==========================================================================
  const [cycPhaseMode, setCycPhaseMode] = useState<CyclotronPhaseMode>('synchronized');
  const [cycChargeElem, setCycChargeElem] = useState<number>(1); // in units of +e (1 = proton, 2 = alpha)
  const [cycMassU, setCycMassU] = useState<number>(1); // in nucleon mass units (1 = proton, 2 = deuteron, 4 = alpha)
  const [cycMagneticTesla, setCycMagneticTesla] = useState<number>(1.0);
  const [cycGapVoltageKv, setCycGapVoltageKv] = useState<number>(50);
  const [cycDeeRadiusMeters, setCycDeeRadiusMeters] = useState<number>(0.45);
  const [cycInitialKeV, setCycInitialKeV] = useState<number>(100);
  const [cycMaxHalfTurns, setCycMaxHalfTurns] = useState<number>(12);
  const [cycActiveHalfTurn, setCycActiveHalfTurn] = useState<number>(8);
  const [cycPlaying, setCycPlaying] = useState<boolean>(false);

  const ELEMENTARY_CHARGE = 1.602176634e-19;
  const NUCLEON_MASS = 1.67262192e-27;

  const cycOutput = useMemo(() => {
    return calculateProblemCyclotronAccelerator({
      chargeCoulombs: cycChargeElem * ELEMENTARY_CHARGE,
      massKg: cycMassU * NUCLEON_MASS,
      magneticFieldTesla: cycMagneticTesla,
      gapVoltageVolts: cycGapVoltageKv * 1000,
      deeRadiusMeters: cycDeeRadiusMeters,
      initialKineticEnergyJoules: cycInitialKeV * 1000 * ELEMENTARY_CHARGE,
      maxHalfTurns: cycMaxHalfTurns,
      phaseMode: cycPhaseMode,
      evaluatedHalfTurnIndex: cycActiveHalfTurn,
    });
  }, [
    cycChargeElem,
    cycMassU,
    cycMagneticTesla,
    cycGapVoltageKv,
    cycDeeRadiusMeters,
    cycInitialKeV,
    cycMaxHalfTurns,
    cycPhaseMode,
    cycActiveHalfTurn,
  ]);

  // ==========================================================================
  // MODULE 4 STATE: CHARGED PARTICLE IN UNIFORM MAGNETIC FIELD (LORENTZ 3D)
  // ==========================================================================
  const [mfCase, setMfCase] =
    useState<ProblemMagneticFieldCaseId>('case_A_perpendicular_circle');
  const [mfChargeC, setMfChargeC] = useState<number>(1.0); // scaled C for clear SI numbers
  const [mfMassKg, setMfMassKg] = useState<number>(1.0);
  const [mfMagneticTesla, setMfMagneticTesla] = useState<number>(2.0);
  const [mfSpeedMps, setMfSpeedMps] = useState<number>(6.0);
  const [mfPitchAngleDeg, setMfPitchAngleDeg] = useState<number>(90);
  const [mfOrientation, setMfOrientation] =
    useState<MagneticFieldOrientation3D>('into_screen');
  const [mfViewMode, setMfViewMode] = useState<'2d' | '3d'>('2d');
  const [mfProgress, setMfProgress] = useState<number>(0.65);
  const [mfPlaying, setMfPlaying] = useState<boolean>(false);

  const handleSelectMfCase = (c: ProblemMagneticFieldCaseId) => {
    setMfPlaying(false);
    setMfCase(c);
    setMfProgress(0.75);
    if (c === 'case_A_perpendicular_circle') {
      setMfChargeC(1.0);
      setMfMassKg(1.0);
      setMfMagneticTesla(2.0);
      setMfSpeedMps(6.0);
      setMfPitchAngleDeg(90);
      setMfOrientation('into_screen');
      setMfViewMode('2d');
    } else if (c === 'case_B_parallel_line') {
      setMfChargeC(1.0);
      setMfMassKg(1.0);
      setMfMagneticTesla(2.0);
      setMfSpeedMps(6.0);
      setMfPitchAngleDeg(0);
      setMfOrientation('along_x');
      setMfViewMode('3d');
    } else if (c === 'case_C_oblique_helix') {
      setMfChargeC(1.0);
      setMfMassKg(1.0);
      setMfMagneticTesla(2.0);
      setMfSpeedMps(8.0);
      setMfPitchAngleDeg(60);
      setMfOrientation('along_x');
      setMfViewMode('3d');
    } else if (c === 'case_D_reverse_charge') {
      setMfChargeC(-1.0);
      setMfMassKg(1.0);
      setMfMagneticTesla(2.0);
      setMfSpeedMps(6.0);
      setMfPitchAngleDeg(90);
      setMfOrientation('into_screen');
      setMfViewMode('2d');
    } else if (c === 'case_E_high_B') {
      setMfChargeC(1.0);
      setMfMassKg(1.0);
      setMfMagneticTesla(4.0);
      setMfSpeedMps(6.0);
      setMfPitchAngleDeg(90);
      setMfOrientation('into_screen');
      setMfViewMode('2d');
    } else if (c === 'case_F_high_mass') {
      setMfChargeC(1.0);
      setMfMassKg(2.0);
      setMfMagneticTesla(2.0);
      setMfSpeedMps(6.0);
      setMfPitchAngleDeg(90);
      setMfOrientation('into_screen');
      setMfViewMode('2d');
    } else if (c === 'case_G_high_speed') {
      setMfChargeC(1.0);
      setMfMassKg(1.0);
      setMfMagneticTesla(2.0);
      setMfSpeedMps(12.0);
      setMfPitchAngleDeg(90);
      setMfOrientation('into_screen');
      setMfViewMode('2d');
    }
  };

  const mfOutput = useMemo(() => {
    const base = calculateProblemMagneticFieldParticle({
      caseId: mfCase,
      chargeCoulombs: mfChargeC,
      massKg: mfMassKg,
      magneticFieldTesla: mfMagneticTesla,
      fieldOrientation: mfOrientation,
      initialSpeedMps: mfSpeedMps,
      pitchAngleDeg: mfPitchAngleDeg,
      numPeriodsToSimulate: 2.0,
    });
    const evalT = mfProgress * base.totalSimulationTimeSeconds;
    return calculateProblemMagneticFieldParticle({
      caseId: mfCase,
      chargeCoulombs: mfChargeC,
      massKg: mfMassKg,
      magneticFieldTesla: mfMagneticTesla,
      fieldOrientation: mfOrientation,
      initialSpeedMps: mfSpeedMps,
      pitchAngleDeg: mfPitchAngleDeg,
      numPeriodsToSimulate: 2.0,
      evaluationTimeSeconds: evalT,
    });
  }, [
    mfCase,
    mfChargeC,
    mfMassKg,
    mfMagneticTesla,
    mfOrientation,
    mfSpeedMps,
    mfPitchAngleDeg,
    mfProgress,
  ]);

  // Animation timer loop for whichever module is playing
  useEffect(() => {
    const isAnyPlaying = efPlaying || vsPlaying || cycPlaying || mfPlaying;
    if (!isAnyPlaying) return;

    const timer = window.setInterval(() => {
      if (efPlaying) {
        setEfTimeProgress(p => {
          const next = p + 0.015 * efSpeedMultiplier;
          if (next >= 1.0) {
            setEfPlaying(false);
            return 1.0;
          }
          return next;
        });
      }
      if (vsPlaying) {
        setVsProgress(p => {
          const next = p + 0.02;
          if (next >= 1.0) {
            setVsPlaying(false);
            return 1.0;
          }
          return next;
        });
      }
      if (cycPlaying) {
        setCycActiveHalfTurn(n => {
          const maxN = cycOutput.halfTurnRecords.length - 1;
          if (n >= maxN) {
            setCycPlaying(false);
            return maxN;
          }
          return n + 1;
        });
      }
      if (mfPlaying) {
        setMfProgress(p => {
          const next = p + 0.015;
          if (next >= 1.0) {
            setMfPlaying(false);
            return 1.0;
          }
          return next;
        });
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [
    efPlaying,
    efSpeedMultiplier,
    vsPlaying,
    cycPlaying,
    cycOutput.halfTurnRecords.length,
    mfPlaying,
  ]);

  const practiceBank = useMemo(
    () => generateChargedParticlePracticeQuestions(activeModuleId),
    [activeModuleId]
  );

  const guidedSolution = useMemo(
    () =>
      generateChargedParticleGuidedSolution(activeModuleId, {
        electricOutput: efOutput,
        selectorOutput: vsOutput,
        cyclotronOutput: cycOutput,
        magneticOutput: mfOutput,
      }),
    [activeModuleId, efOutput, vsOutput, cycOutput, mfOutput]
  );

  const activeMeta =
    CHARGED_PARTICLE_MODULE_TABS.find(m => m.id === activeModuleId) ??
    CHARGED_PARTICLE_MODULE_TABS[0];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* =====================================================================
          INTERCONNECTED 4-MODULE GROUP SWITCHER BANNER
         ===================================================================== */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white font-mono">
                ID: {activeMeta.id}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                {activeMeta.knttRefVi}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                Shared 3D Lorentz Vector Engine • F = q(E + v × B)
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {activeMeta.titleVi}
            </h2>
          </div>

          {onOpenCanonicalExperiment && (
            <button
              onClick={() => onOpenCanonicalExperiment(activeMeta.canonicalExpId)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 shrink-0"
            >
              <Magnet className="w-3.5 h-3.5 text-sky-600" />
              <span>{activeMeta.canonicalExpLabelVi}</span>
            </button>
          )}
        </div>

        {/* Quick Switcher across the 4 Charged-Particle Modules */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          {CHARGED_PARTICLE_MODULE_TABS.map(item => {
            const isCurr = item.id === activeModuleId;
            return (
              <button
                key={item.id}
                onClick={() => onSelectModule(item.id)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between gap-1 ${
                  isCurr
                    ? 'bg-sky-950 text-white border-sky-700 shadow-xs'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-sky-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono font-bold">
                  <span className={isCurr ? 'text-sky-300' : 'text-sky-700'}>
                    {item.code}
                  </span>
                  {isCurr && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                      Đang chọn
                    </span>
                  )}
                </div>
                <div className="text-xs font-extrabold">{item.shortTitleVi}</div>
              </button>
            );
          })}
        </div>

        {/* 4 Sub-View Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100">
          {[
            {
              id: 'simulation' as const,
              titleVi: '1. Mô phỏng Tương tác',
              subtitleVi: 'Interactive Simulation & Đồ thị đồng bộ',
              icon: Sliders,
            },
            {
              id: 'variations' as const,
              titleVi: '2. Biến thể & Kịch bản Đề thi',
              subtitleVi: 'Problem Variations & Công thức trọng tâm',
              icon: Layers,
            },
            {
              id: 'practice' as const,
              titleVi: '3. Luyện tập Chuẩn THPTQG',
              subtitleVi: '8 Câu hỏi (Mode A • Mode B • Mode C)',
              icon: Target,
            },
            {
              id: 'solutions' as const,
              titleVi: '4. Hướng dẫn Giải từng bước',
              subtitleVi: '8 Bước giải chuẩn & Bẫy thường gặp',
              icon: BookOpen,
            },
          ].map(tab => {
            const Icon = tab.icon;
            const isAct = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-3 ${
                  isAct
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-sky-300 hover:bg-white'
                }`}
              >
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    isAct
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-white text-sky-600 border border-slate-200'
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
          TAB 1: INTERACTIVE SIMULATION FOR EACH OF THE 4 MODULES
         ===================================================================== */}
      {activeTab === 'simulation' && (
        <>
          {/* -----------------------------------------------------------------
              MODULE 1: UNIFORM ELECTRIC FIELD SIMULATION
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g11_charged_particle_uniform_electric_field' && (
            <div className="space-y-6">
              {/* 5 Scenarios Selector */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                <div className="text-sm font-extrabold text-slate-900">
                  5 Kịch bản Vật lý Điển hình (Scenarios A • B • C • D • E)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
                  {[
                    {
                      id: 'scenario_A_rest' as const,
                      badge: 'Kịch bản A',
                      title: 'Thả nhẹ từ trạng thái nghỉ (v₀ = 0)',
                      desc: 'Hạt tăng tốc thẳng đều dọc theo đường sức điện.',
                    },
                    {
                      id: 'scenario_B_perpendicular' as const,
                      badge: 'Kịch bản B',
                      title: 'Bay vào vuông góc với E (Ném ngang)',
                      desc: 'Quỹ đạo nhánh Parabol y = (qE / 2mv₀²)x².',
                    },
                    {
                      id: 'scenario_C_oblique' as const,
                      badge: 'Kịch bản C',
                      title: 'Bay vào xiên góc so với E (Ném xiên)',
                      desc: 'Có cả v₀ₓ và v₀ᵧ; đạt cực trị độ cao rồi lệch theo F_E.',
                    },
                    {
                      id: 'scenario_D_negative' as const,
                      badge: 'Kịch bản D',
                      title: 'Hạt mang điện tích âm (q < 0)',
                      desc: 'Lực điện F_E = qE ngược chiều E, hạt lệch về bản dương (+).',
                    },
                    {
                      id: 'scenario_E_exit_drift' as const,
                      badge: 'Kịch bản E',
                      title: 'Bay ra khỏi vùng tụ điện (x > L)',
                      desc: 'Trong tụ là Parabol; ra ngoài tụ (E = 0) đi thẳng đều.',
                    },
                  ].map(sc => {
                    const isCurr = efScenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        onClick={() => handleSelectEfScenario(sc.id)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                          isCurr
                            ? 'bg-sky-950 text-white border-sky-700'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-sky-400">
                          {sc.badge}
                        </div>
                        <div className="text-xs font-extrabold">{sc.title}</div>
                        <p
                          className={`text-[11px] leading-snug ${
                            isCurr ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          {sc.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Canvas + Controls Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: SVG Canvas */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Bản tụ phẳng song song & Quỹ đạo Hạt mang điện
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Cường độ điện trường $E = U/d = ${efOutput.electricFieldVpm.toFixed(0)}\\,\\text{V/m}$ (${
                            efFieldDirection === 'downward'
                              ? 'Hướng xuống $-y$'
                              : 'Hướng lên $+y$'
                          }) • Sai số số/giải tích cực đại: $${efOutput.maxAnalyticalTrajectoryErrorMeters.toExponential(1)}\\,\\text{m}$`}
                        />
                      </p>
                    </div>
                  </div>

                  {/* SVG Apparatus */}
                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-3">
                    {(() => {
                      const svgW = 680;
                      const svgH = 340;
                      const plateLeftX = 90;
                      const plateRightX = 450;
                      const driftRightX = 630;
                      const centerY = 170;
                      const halfGapPx = 95;
                      const topPlateY = centerY - halfGapPx;
                      const bottomPlateY = centerY + halfGapPx;

                      const mapX = (xm: number) => {
                        const L = Math.max(1e-6, efOutput.plateLengthMeters);
                        if (xm <= L) {
                          return plateLeftX + (xm / L) * (plateRightX - plateLeftX);
                        }
                        const Ldrift = Math.max(
                          1e-6,
                          efOutput.postFieldDriftLengthMeters
                        );
                        const fracDrift = Math.min(1, (xm - L) / Ldrift);
                        return (
                          plateRightX + fracDrift * (driftRightX - plateRightX)
                        );
                      };
                      const mapY = (ym: number) => {
                        const rawY =
                          centerY -
                          (ym / (efOutput.plateSeparationMeters / 2)) * halfGapPx;
                        return Math.max(18, Math.min(svgH - 18, rawY));
                      };

                      const pathPoints = efOutput.trajectory
                        .map(pt => `${mapX(pt.xMeters).toFixed(1)},${mapY(pt.yMeters).toFixed(1)}`)
                        .join(' ');

                      const curPt = efOutput.evaluatedPoint;
                      const px = mapX(curPt.xMeters);
                      const py = mapY(curPt.yMeters);

                      const topIsPositive = efFieldDirection === 'downward';
                      const fySign =
                        efOutput.electricForceVector.y >= 0 ? -1 : 1; // SVG y is downward

                      return (
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-auto select-none"
                        >
                          <defs>
                            <marker
                              id="ef-arrow-vel"
                              markerWidth="8"
                              markerHeight="8"
                              refX="6"
                              refY="4"
                              orient="auto"
                            >
                              <path d="M0,0 L8,4 L0,8 Z" fill="#38bdf8" />
                            </marker>
                            <marker
                              id="ef-arrow-force"
                              markerWidth="8"
                              markerHeight="8"
                              refX="6"
                              refY="4"
                              orient="auto"
                            >
                              <path d="M0,0 L8,4 L0,8 Z" fill="#f43f5e" />
                            </marker>
                          </defs>

                          {/* Field region background */}
                          <rect
                            x={plateLeftX}
                            y={topPlateY}
                            width={plateRightX - plateLeftX}
                            height={bottomPlateY - topPlateY}
                            fill="#0f172a"
                          />
                          {/* Drift region background (x > L) */}
                          <rect
                            x={plateRightX}
                            y={topPlateY}
                            width={driftRightX - plateRightX}
                            height={bottomPlateY - topPlateY}
                            fill="#020617"
                            stroke="#1e293b"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={(plateRightX + driftRightX) / 2}
                            y={topPlateY + 18}
                            fill="#64748b"
                            fontSize="10"
                            textAnchor="middle"
                            fontWeight="bold"
                          >
                            Vùng ngoài tụ (x &gt; L, E = 0)
                          </text>

                          {/* Uniform Electric Field Lines */}
                          {[0.15, 0.32, 0.5, 0.68, 0.85].map((frac, idx) => {
                            const lx =
                              plateLeftX + frac * (plateRightX - plateLeftX);
                            const yStart = topIsPositive
                              ? topPlateY + 10
                              : bottomPlateY - 10;
                            const yEnd = topIsPositive
                              ? bottomPlateY - 10
                              : topPlateY + 10;
                            return (
                              <g key={idx} opacity={0.35}>
                                <line
                                  x1={lx}
                                  y1={yStart}
                                  x2={lx}
                                  y2={yEnd}
                                  stroke="#f59e0b"
                                  strokeWidth="1.5"
                                  strokeDasharray="5 4"
                                />
                                <polygon
                                  points={
                                    topIsPositive
                                      ? `${lx - 4},${yEnd - 6} ${lx + 4},${yEnd - 6} ${lx},${yEnd + 2}`
                                      : `${lx - 4},${yEnd + 6} ${lx + 4},${yEnd + 6} ${lx},${yEnd - 2}`
                                  }
                                  fill="#f59e0b"
                                />
                              </g>
                            );
                          })}

                          {/* Center axis Ox */}
                          <line
                            x1={40}
                            y1={centerY}
                            x2={driftRightX + 15}
                            y2={centerY}
                            stroke="#334155"
                            strokeWidth="1"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={driftRightX + 10}
                            y={centerY - 6}
                            fill="#94a3b8"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            Ox
                          </text>

                          {/* Top and Bottom Capacitor Plates */}
                          <rect
                            x={plateLeftX}
                            y={topPlateY - 12}
                            width={plateRightX - plateLeftX}
                            height={12}
                            rx={3}
                            fill={topIsPositive ? '#dc2626' : '#2563eb'}
                          />
                          <text
                            x={(plateLeftX + plateRightX) / 2}
                            y={topPlateY - 18}
                            fill={topIsPositive ? '#fca5a5' : '#93c5fd'}
                            fontSize="11"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            {topIsPositive
                              ? 'Bản cực Dương (+ + + + +)'
                              : 'Bản cực Âm (- - - - -)'}
                          </text>

                          <rect
                            x={plateLeftX}
                            y={bottomPlateY}
                            width={plateRightX - plateLeftX}
                            height={12}
                            rx={3}
                            fill={topIsPositive ? '#2563eb' : '#dc2626'}
                          />
                          <text
                            x={(plateLeftX + plateRightX) / 2}
                            y={bottomPlateY + 26}
                            fill={topIsPositive ? '#93c5fd' : '#fca5a5'}
                            fontSize="11"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            {topIsPositive
                              ? 'Bản cực Âm (- - - - -)'
                              : 'Bản cực Dương (+ + + + +)'}
                          </text>

                          {/* Full Trajectory Polyline */}
                          <polyline
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="2.5"
                            points={pathPoints}
                          />

                          {/* Particle & Vectors */}
                          <g>
                            {/* Velocity vector */}
                            {curPt.speedMps > 1e-3 && (
                              <line
                                x1={px}
                                y1={py}
                                x2={px + (curPt.vxMps / Math.max(1, curPt.speedMps)) * 46}
                                y2={py - (curPt.vyMps / Math.max(1, curPt.speedMps)) * 46}
                                stroke="#38bdf8"
                                strokeWidth="2.5"
                                markerEnd="url(#ef-arrow-vel)"
                              />
                            )}
                            {/* Electric force vector (only inside field) */}
                            {curPt.insideFieldRegion &&
                              efOutput.electricForceMagnitudeNewtons > 0 && (
                                <line
                                  x1={px}
                                  y1={py}
                                  x2={px}
                                  y2={py + fySign * 42}
                                  stroke="#f43f5e"
                                  strokeWidth="2.5"
                                  markerEnd="url(#ef-arrow-force)"
                                />
                              )}
                            <circle
                              cx={px}
                              cy={py}
                              r={9}
                              fill={efChargeMicroC >= 0 ? '#ef4444' : '#3b82f6'}
                              stroke="#ffffff"
                              strokeWidth="2"
                            />
                            <text
                              x={px}
                              y={py + 4}
                              fill="#ffffff"
                              fontSize="11"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {efChargeMicroC >= 0 ? '+' : '-'}
                            </text>
                          </g>

                          {/* Legend */}
                          <g transform="translate(18, 22)">
                            <text fill="#f59e0b" fontSize="11" fontWeight="bold">
                              E = {efOutput.electricFieldVpm.toFixed(0)} V/m
                            </text>
                            <text y={16} fill="#38bdf8" fontSize="11" fontWeight="bold">
                              v(t) = {curPt.speedMps.toFixed(1)} m/s
                            </text>
                            <text y={32} fill="#f43f5e" fontSize="11" fontWeight="bold">
                              |F_E| = {efOutput.electricForceMagnitudeNewtons.toExponential(2)} N
                            </text>
                          </g>
                        </svg>
                      );
                    })()}
                  </div>

                  {/* Playback Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (efTimeProgress >= 1.0) setEfTimeProgress(0);
                          setEfPlaying(p => !p);
                        }}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {efPlaying ? (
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
                          setEfPlaying(false);
                          setEfTimeProgress(p => Math.min(1, p + 0.08));
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước tiến</span>
                      </button>
                      <button
                        onClick={() => {
                          setEfPlaying(false);
                          setEfTimeProgress(0);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Đặt lại (t = 0)</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 flex-1 max-w-xs">
                      <span className="text-xs font-mono font-bold text-slate-600 shrink-0">
                        t = {(efOutput.evaluatedPoint.timeSeconds * 1000).toFixed(2)} ms
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={efTimeProgress}
                        onChange={e => {
                          setEfPlaying(false);
                          setEfTimeProgress(Number(e.target.value));
                        }}
                        className="w-full accent-sky-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Right 5 cols: Parameter Sliders & Live Readouts */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Bảng Điều khiển Thông số & Kết quả Tức thời
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện tích q ({efChargeMicroC.toFixed(1)} μC)
                      </span>
                      <input
                        type="range"
                        min={-5}
                        max={5}
                        step={0.5}
                        value={efChargeMicroC}
                        onChange={e => setEfChargeMicroC(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Khối lượng m ({efMassMg.toFixed(1)} mg)
                      </span>
                      <input
                        type="range"
                        min={0.5}
                        max={5.0}
                        step={0.5}
                        value={efMassMg}
                        onChange={e => setEfMassMg(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Hiệu điện thế hai bản U ({efVoltageVolts} V)
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={400}
                        step={10}
                        value={efVoltageVolts}
                        onChange={e => setEfVoltageVolts(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Khoảng cách hai bản d ({(efSeparationMeters * 100).toFixed(1)} cm)
                      </span>
                      <input
                        type="range"
                        min={0.04}
                        max={0.12}
                        step={0.01}
                        value={efSeparationMeters}
                        onChange={e => setEfSeparationMeters(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Vận tốc ngang đầu v₀ₓ ({efVx0} m/s)
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={200}
                        step={10}
                        value={efVx0}
                        onChange={e => setEfVx0(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Vận tốc đứng đầu v₀ᵧ ({efVy0.toFixed(1)} m/s)
                      </span>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        step={1}
                        value={efVy0}
                        onChange={e => setEfVy0(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs font-bold text-slate-700">Chiều điện trường E:</span>
                    <button
                      onClick={() => setEfFieldDirection('downward')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        efFieldDirection === 'downward'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Hướng xuống (-y)
                    </button>
                    <button
                      onClick={() => setEfFieldDirection('upward')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        efFieldDirection === 'upward'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      Hướng lên (+y)
                    </button>
                  </div>

                  {/* Live Calculated Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Lực điện F_Ey & Gia tốc a_y</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {efOutput.electricForceVector.y.toExponential(2)} N •{' '}
                        {efOutput.inFieldAccelerationVector.y.toFixed(0)} m/s²
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Thời gian bay trong tụ t_in</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {(efOutput.timeInFieldSeconds * 1000).toFixed(2)} ms
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Độ lệch tại mép ra Δy_exit</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        {(efOutput.verticalDisplacementAtExitMeters * 1000).toFixed(2)} mm
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Vận tốc ló ra v_exit (α_exit)</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        {efOutput.exitVelocityMps.speed.toFixed(2)} m/s ({efOutput.exitVelocityMps.angleDeg.toFixed(1)}°)
                      </div>
                    </div>
                    <div className="col-span-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-emerald-800 font-bold">
                        Kiểm chứng Định lý Động năng (ΔK = W_E = q·E·Δy):
                      </div>
                      <div className="font-mono font-extrabold text-emerald-950">
                        ΔK = {(efOutput.deltaKineticEnergyAtExitJoules * 1e6).toFixed(2)} μJ • W_E ={' '}
                        {(efOutput.electricWorkAtExitJoules * 1e6).toFixed(2)} μJ (Sai số:{' '}
                        {Math.abs(efOutput.workEnergyResidualJoules).toExponential(1)} J)
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 6 Required Synchronized Graphs for Module 1 */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  6 Đồ thị Động học & Năng lượng Đồng bộ Thời gian thực
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {[
                    {
                      title: '1. Tọa độ ngang x(t) [m]',
                      dataKey: 'xMeters',
                      color: '#0284c7',
                    },
                    {
                      title: '2. Tọa độ thẳng đứng y(t) [m]',
                      dataKey: 'yMeters',
                      color: '#e11d48',
                    },
                    {
                      title: '3. Vận tốc ngang v_x(t) [m/s]',
                      dataKey: 'vxMps',
                      color: '#0d9488',
                    },
                    {
                      title: '4. Vận tốc thẳng đứng v_y(t) [m/s]',
                      dataKey: 'vyMps',
                      color: '#d97706',
                    },
                    {
                      title: '5. Gia tốc thẳng đứng a_y(t) [m/s²]',
                      dataKey: 'ayMps2',
                      color: '#7c3aed',
                    },
                    {
                      title: '6. Độ biến thiên động năng ΔK(t) [J]',
                      dataKey: 'deltaKineticEnergyJoules',
                      color: '#16a34a',
                    },
                  ].map((g, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="text-xs font-extrabold text-slate-800">
                        {g.title}
                      </div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={efOutput.trajectory}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="timeSeconds"
                              tickFormatter={(v: number) => `${(v * 1000).toFixed(1)}ms`}
                              tick={{ fontSize: 10 }}
                            />
                            <YAxis tick={{ fontSize: 10 }} width={52} />
                            <Tooltip
                              formatter={(val: unknown) => [
                                Number(val).toExponential(3),
                                g.title,
                              ]}
                            />
                            <ReferenceLine
                              x={efOutput.evaluatedPoint.timeSeconds}
                              stroke="#0f172a"
                              strokeDasharray="3 3"
                            />
                            <Line
                              type="monotone"
                              dataKey={g.dataKey}
                              stroke={g.color}
                              strokeWidth={2}
                              dot={false}
                              isAnimationActive={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* -----------------------------------------------------------------
              MODULE 2: VELOCITY SELECTOR SIMULATION
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_velocity_selector' && (
            <div className="space-y-6">
              {/* 7 Scenarios Selector (Part 5.4) */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                <div className="text-sm font-extrabold text-slate-900">
                  7 Kịch bản Thực nghiệm Bộ chọn Vận tốc (Cases A → G)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
                  {[
                    {
                      id: 'scenario_A_balanced' as const,
                      badge: 'Case A',
                      title: 'v = E/B (Truyền thẳng)',
                    },
                    {
                      id: 'scenario_B_fast' as const,
                      badge: 'Case B',
                      title: 'v > E/B (Lệch theo F_B)',
                    },
                    {
                      id: 'scenario_C_slow' as const,
                      badge: 'Case C',
                      title: 'v < E/B (Lệch theo F_E)',
                    },
                    {
                      id: 'scenario_D_negative_charge' as const,
                      badge: 'Case D',
                      title: 'Đổi dấu q < 0 (Vẫn đi thẳng!)',
                    },
                    {
                      id: 'scenario_E_reversed_B' as const,
                      badge: 'Case E',
                      title: 'Đảo chiều B (2 lực cùng chiều)',
                    },
                    {
                      id: 'scenario_F_high_E' as const,
                      badge: 'Case F',
                      title: 'Tăng E (Tăng v_selected)',
                    },
                    {
                      id: 'scenario_G_high_B' as const,
                      badge: 'Case G',
                      title: 'Tăng B (Giảm v_selected)',
                    },
                  ].map(sc => {
                    const isCurr = vsScenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        onClick={() => handleSelectVsScenario(sc.id)}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                          isCurr
                            ? 'bg-sky-950 text-white border-sky-700'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-sky-400">
                          {sc.badge}
                        </div>
                        <div className="text-xs font-extrabold leading-snug">
                          {sc.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: Crossed Field Apparatus & Slit */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Buồng Trường Điện – Từ Vuông góc & Khe lọc Vận tốc (Collimator Slit)
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Tốc độ chọn lọc lý thuyết $v_{\\text{selected}} = \\frac{E}{B} = ${
                            vsOutput.selectedSpeedMps !== null
                              ? `${vsOutput.selectedSpeedMps.toFixed(1)}\\,\\text{m/s}`
                              : '\\text{Không đối kháng}'
                          }$ • Tốc độ hạt hiện tại: $v = ${vsOutput.initialSpeedMps.toFixed(1)}\\,\\text{m/s}$`}
                        />
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                        vsOutput.passesExitAperture
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          : 'bg-rose-100 text-rose-900 border border-rose-300'
                      }`}
                    >
                      {vsOutput.passesExitAperture
                        ? '✓ Qua khe lọc thành công'
                        : '✗ Bị lệch / Chắn tại màn chắn'}
                    </span>
                  </div>

                  {/* SVG Canvas */}
                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-3">
                    {(() => {
                      const svgW = 680;
                      const svgH = 340;
                      const xStart = 90;
                      const xSlit = 540;
                      const centerY = 170;
                      const halfGapPx = 100;

                      const mapX = (xm: number) =>
                        xStart +
                        (xm / vsOutput.selectorLengthMeters) * (xSlit - xStart);
                      const mapY = (ym: number) =>
                        centerY -
                        (ym / (vsOutput.plateSeparationMeters / 2)) * halfGapPx;

                      const pts = vsOutput.trajectory
                        .map(p => `${mapX(p.xMeters).toFixed(1)},${mapY(p.yMeters).toFixed(1)}`)
                        .join(' ');
                      const cur = vsOutput.evaluatedPoint;
                      const px = mapX(cur.xMeters);
                      const py = mapY(cur.yMeters);

                      const fEyPx =
                        Math.abs(cur.fElectricYNewtons) > 1e-12
                          ? (cur.fElectricYNewtons > 0 ? -1 : 1) * 42
                          : 0;
                      const fByPx =
                        Math.abs(cur.fMagneticYNewtons) > 1e-12
                          ? (cur.fMagneticYNewtons > 0 ? -1 : 1) *
                            Math.min(
                              68,
                              42 *
                                (Math.abs(cur.fMagneticYNewtons) /
                                  Math.max(1e-12, Math.abs(cur.fElectricYNewtons)))
                            )
                          : 0;

                      return (
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-auto select-none"
                        >
                          {/* Crossed B-field grid markers */}
                          {[140, 220, 300, 380, 460].map(gx =>
                            [105, 170, 235].map(gy => (
                              <g key={`${gx}-${gy}`} opacity={0.35}>
                                <circle
                                  cx={gx}
                                  cy={gy}
                                  r={9}
                                  fill="none"
                                  stroke="#38bdf8"
                                  strokeWidth="1.2"
                                />
                                {vsBDir === 'into_screen' ? (
                                  <path
                                    d={`M${gx - 5},${gy - 5} L${gx + 5},${gy + 5} M${gx + 5},${gy - 5} L${gx - 5},${gy + 5}`}
                                    stroke="#38bdf8"
                                    strokeWidth="1.2"
                                  />
                                ) : (
                                  <circle cx={gx} cy={gy} r={2.5} fill="#38bdf8" />
                                )}
                              </g>
                            ))
                          )}

                          {/* Plates */}
                          <rect
                            x={xStart}
                            y={centerY - halfGapPx - 10}
                            width={xSlit - xStart}
                            height={10}
                            fill={vsEDir === 'downward' ? '#dc2626' : '#2563eb'}
                          />
                          <rect
                            x={xStart}
                            y={centerY + halfGapPx}
                            width={xSlit - xStart}
                            height={10}
                            fill={vsEDir === 'downward' ? '#2563eb' : '#dc2626'}
                          />

                          {/* Exit Aperture Wall at x = L */}
                          <rect
                            x={xSlit}
                            y={centerY - halfGapPx}
                            width={12}
                            height={halfGapPx - 16}
                            fill="#475569"
                          />
                          <rect
                            x={xSlit}
                            y={centerY + 16}
                            width={12}
                            height={halfGapPx - 16}
                            fill="#475569"
                          />
                          <text
                            x={xSlit + 22}
                            y={centerY + 4}
                            fill="#34d399"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            Khe lọc S
                          </text>

                          {/* Center reference line */}
                          <line
                            x1={40}
                            y1={centerY}
                            x2={640}
                            y2={centerY}
                            stroke="#334155"
                            strokeDasharray="4 4"
                          />

                          {/* Trajectory */}
                          <polyline
                            fill="none"
                            stroke={vsOutput.passesExitAperture ? '#34d399' : '#fb7185'}
                            strokeWidth="3"
                            points={pts}
                          />

                          {/* Moving Particle & F_E / F_B Force Vectors */}
                          <g>
                            {fEyPx !== 0 && (
                              <line
                                x1={px - 4}
                                y1={py}
                                x2={px - 4}
                                y2={py + fEyPx}
                                stroke="#f59e0b"
                                strokeWidth="3"
                              />
                            )}
                            {fByPx !== 0 && (
                              <line
                                x1={px + 4}
                                y1={py}
                                x2={px + 4}
                                y2={py + fByPx}
                                stroke="#a855f7"
                                strokeWidth="3"
                              />
                            )}
                            <circle
                              cx={px}
                              cy={py}
                              r={9}
                              fill={vsChargeSign >= 0 ? '#ef4444' : '#3b82f6'}
                              stroke="#ffffff"
                              strokeWidth="2"
                            />
                            <text
                              x={px}
                              y={py + 4}
                              fill="#ffffff"
                              fontSize="11"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {vsChargeSign >= 0 ? '+' : '-'}
                            </text>
                          </g>

                          {/* Legend */}
                          <g transform="translate(18, 22)">
                            <text fill="#f59e0b" fontSize="11" fontWeight="bold">
                              F_Ey = {cur.fElectricYNewtons.toExponential(2)} N (Cam)
                            </text>
                            <text y={16} fill="#a855f7" fontSize="11" fontWeight="bold">
                              F_By = {cur.fMagneticYNewtons.toExponential(2)} N (Tím)
                            </text>
                            <text y={32} fill="#34d399" fontSize="11" fontWeight="bold">
                              F_net,y = {cur.fNetYNewtons.toExponential(2)} N
                            </text>
                          </g>
                        </svg>
                      );
                    })()}
                  </div>

                  {/* Playback controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (vsProgress >= 1.0) setVsProgress(0);
                          setVsPlaying(p => !p);
                        }}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {vsPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{vsPlaying ? 'Tạm dừng' : 'Phóng hạt qua bộ chọn'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setVsPlaying(false);
                          setVsProgress(p => Math.min(1, p + 0.08));
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước tiến</span>
                      </button>
                      <button
                        onClick={() => {
                          setVsPlaying(false);
                          setVsProgress(0);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Đặt lại
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={vsProgress}
                      onChange={e => {
                        setVsPlaying(false);
                        setVsProgress(Number(e.target.value));
                      }}
                      className="w-48 accent-sky-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Right 5 cols: Controls & Results */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Thông số Bộ chọn Vận tốc & Cân bằng Lực Lorentz
                  </h3>

                  <div className="space-y-3 text-xs">
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Tốc độ hạt bắn vào v ({vsSpeedMps} m/s)
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={400}
                        step={10}
                        value={vsSpeedMps}
                        onChange={e => setVsSpeedMps(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Cường độ điện trường E ({vsElectricVpm} V/m)
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={250}
                        step={10}
                        value={vsElectricVpm}
                        onChange={e => setVsElectricVpm(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Cảm ứng từ B ({vsMagneticTesla.toFixed(2)} T)
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={1.0}
                        step={0.05}
                        value={vsMagneticTesla}
                        onChange={e => setVsMagneticTesla(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        onClick={() => setVsChargeSign(s => (s >= 0 ? -1 : 1))}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                      >
                        Dấu q: {vsChargeSign >= 0 ? 'Dương (+q)' : 'Âm (-q)'}
                      </button>
                      <button
                        onClick={() =>
                          setVsEDir(d => (d === 'downward' ? 'upward' : 'downward'))
                        }
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                      >
                        E: {vsEDir === 'downward' ? 'Hướng xuống' : 'Hướng lên'}
                      </button>
                      <button
                        onClick={() =>
                          setVsBDir(d =>
                            d === 'into_screen' ? 'out_of_screen' : 'into_screen'
                          )
                        }
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                      >
                        B: {vsBDir === 'into_screen' ? 'Vào trong ⊗' : 'Ra ngoài ⊙'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Tốc độ chọn lọc v_selected = E/B</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {vsOutput.selectedSpeedMps !== null
                          ? `${vsOutput.selectedSpeedMps.toFixed(1)} m/s`
                          : 'Hai lực cùng chiều!'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Tỉ số v / (E/B)</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {vsOutput.speedToSelectedRatio !== null
                          ? vsOutput.speedToSelectedRatio.toFixed(3)
                          : 'N/A'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Chiều lệch quỹ đạo</div>
                      <div className="font-extrabold text-sky-900">
                        {vsOutput.deflectionDirection === 'straight'
                          ? 'Đi thẳng không lệch (F_net = 0)'
                          : vsOutput.deflectionDirection === 'upward'
                            ? 'Lệch lên trên (+y)'
                            : 'Lệch xuống dưới (-y)'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Độ lệch tại khe Δy_exit</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {(vsOutput.exitDeflectionMeters * 1000).toFixed(2)} mm
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Synchronized Graphs for Module 2 (Velocity Selector) */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  4 Đồ thị Động lực học & Cân bằng Lực Bộ chọn Vận tốc Thời gian thực
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      title: '1. Độ lệch thẳng đứng y(t) [m]',
                      dataKey: 'yMeters',
                      color: '#0284c7',
                    },
                    {
                      title: '2. Vận tốc thẳng đứng v_y(t) [m/s]',
                      dataKey: 'vyMps',
                      color: '#d97706',
                    },
                    {
                      title: '3. Hợp lực thẳng đứng F_net,y(t) = F_Ey + F_By [N]',
                      dataKey: 'fNetYNewtons',
                      color: '#9333ea',
                    },
                    {
                      title: '4. Động năng của hạt K(t) [J]',
                      dataKey: 'kineticEnergyJoules',
                      color: '#16a34a',
                    },
                  ].map((g, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="text-xs font-extrabold text-slate-800">
                        {g.title}
                      </div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={vsOutput.trajectory}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="timeSeconds"
                              tickFormatter={(v: number) => `${(v * 1000).toFixed(2)}ms`}
                              tick={{ fontSize: 10 }}
                            />
                            <YAxis tick={{ fontSize: 10 }} width={58} />
                            <Tooltip
                              formatter={(val: unknown) => [
                                Number(val).toExponential(3),
                                g.title,
                              ]}
                            />
                            <ReferenceLine
                              x={vsOutput.evaluatedPoint.timeSeconds}
                              stroke="#0f172a"
                              strokeDasharray="3 3"
                            />
                            <Line
                              type="monotone"
                              dataKey={g.dataKey}
                              stroke={g.color}
                              strokeWidth={2}
                              dot={false}
                              isAnimationActive={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* -----------------------------------------------------------------
              MODULE 3: CYCLOTRON PARTICLE ACCELERATOR SIMULATION
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_cyclotron_accelerator' && (
            <div className="space-y-6">
              {/* Phase Mode Selector */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                <div className="text-sm font-extrabold text-slate-900">
                  4 Chế độ Đồng bộ Pha Điện trường Xoay chiều tại Khe Hẹp (Gap Phase Scenarios)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                  {[
                    {
                      id: 'synchronized' as const,
                      badge: 'Đồng bộ cộng hưởng (φ = 0°)',
                      title: 'f_osc = f_c • ΔK = +|q|U tối đa mỗi lần qua khe',
                    },
                    {
                      id: 'offset_60' as const,
                      badge: 'Lệch pha một phần (φ = 60°)',
                      title: 'cos 60° = 0.5 • ΔK = +0.5|q|U mỗi lần qua khe',
                    },
                    {
                      id: 'reversed_180' as const,
                      badge: 'Ngược pha hoàn toàn (φ = 180°)',
                      title: 'Điện trường ngược chiều chuyển động làm hãm hạt (ΔK < 0)',
                    },
                    {
                      id: 'wrong_frequency' as const,
                      badge: 'Sai tần số (f_osc = 1.35 f_c)',
                      title: 'Trôi pha qua từng nửa vòng • Mất đồng bộ cộng hưởng',
                    },
                  ].map(pm => {
                    const isCurr = cycPhaseMode === pm.id;
                    return (
                      <button
                        key={pm.id}
                        onClick={() => {
                          setCycPlaying(false);
                          setCycPhaseMode(pm.id);
                          setCycActiveHalfTurn(8);
                        }}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                          isCurr
                            ? 'bg-sky-950 text-white border-sky-700'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-sky-400">
                          {pm.badge}
                        </div>
                        <div className="text-xs font-extrabold leading-snug">
                          {pm.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: Dual Dees Spiral SVG */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Hai Cực Chữ D (Dees) & Quỹ đạo Xoắn ốc Bán nguyệt Tăng tốc
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Tần số đồng bộ Cyclotron $f_c = \\frac{|q|B}{2\\pi m} = ${(
                            cycOutput.cyclotronFrequencyHz / 1e6
                          ).toFixed(2)}\\,\\text{MHz}$ • Chu kỳ $T = ${(
                            cycOutput.cyclotronPeriodSeconds * 1e9
                          ).toFixed(1)}\\,\\text{ns}$`}
                        />
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-extrabold">
                      Lần vượt khe: n = {cycOutput.evaluatedRecord.halfTurnIndex} /{' '}
                      {cycOutput.completedHalfTurns}
                    </span>
                  </div>

                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-3">
                    {(() => {
                      const svgW = 640;
                      const svgH = 380;
                      const cx = 320;
                      const cy = 190;
                      const deeSvgR = 152;
                      const gapHalfPx = 12;

                      const scaleMToPx = deeSvgR / cycOutput.deeRadiusMeters;
                      const visibleSpiral = cycOutput.spiralTrajectory.filter(
                        pt =>
                          pt.halfTurnIndex <= cycOutput.evaluatedRecord.halfTurnIndex
                      );
                      const spiralPointsStr = visibleSpiral
                        .map(
                          pt =>
                            `${(cx + pt.xMeters * scaleMToPx).toFixed(1)},${(
                              cy - pt.yMeters * scaleMToPx
                            ).toFixed(1)}`
                        )
                        .join(' ');

                      const lastPt =
                        visibleSpiral[visibleSpiral.length - 1] ??
                        cycOutput.spiralTrajectory[0];
                      const px = cx + lastPt.xMeters * scaleMToPx;
                      const py = cy - lastPt.yMeters * scaleMToPx;

                      return (
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-auto select-none"
                        >
                          {/* Left Dee (Dee 2) */}
                          <path
                            d={`M ${cx - gapHalfPx},${cy - deeSvgR} A ${deeSvgR},${deeSvgR} 0 0,0 ${
                              cx - gapHalfPx
                            },${cy + deeSvgR} Z`}
                            fill="#0f172a"
                            stroke="#38bdf8"
                            strokeWidth="2.5"
                          />
                          {/* Right Dee (Dee 1) */}
                          <path
                            d={`M ${cx + gapHalfPx},${cy - deeSvgR} A ${deeSvgR},${deeSvgR} 0 0,1 ${
                              cx + gapHalfPx
                            },${cy + deeSvgR} Z`}
                            fill="#0f172a"
                            stroke="#f59e0b"
                            strokeWidth="2.5"
                          />

                          {/* Gap Electric Field Indicator */}
                          <line
                            x1={cx - gapHalfPx + 2}
                            y1={cy}
                            x2={cx + gapHalfPx - 2}
                            y2={cy}
                            stroke="#f43f5e"
                            strokeWidth="2"
                          />

                          {/* Spiral Path */}
                          <polyline
                            fill="none"
                            stroke="#34d399"
                            strokeWidth="2.4"
                            points={spiralPointsStr}
                          />

                          {/* Current Particle */}
                          <circle
                            cx={px}
                            cy={py}
                            r={7}
                            fill="#f43f5e"
                            stroke="#ffffff"
                            strokeWidth="2"
                          />

                          <text
                            x={cx - deeSvgR - 10}
                            y={32}
                            fill="#38bdf8"
                            fontSize="12"
                            fontWeight="bold"
                          >
                            Cực D₂ (Trái)
                          </text>
                          <text
                            x={cx + deeSvgR - 75}
                            y={32}
                            fill="#f59e0b"
                            fontSize="12"
                            fontWeight="bold"
                          >
                            Cực D₁ (Phải)
                          </text>
                        </svg>
                      );
                    })()}
                  </div>

                  {/* Step & Playback Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          if (
                            cycActiveHalfTurn >=
                            cycOutput.halfTurnRecords.length - 1
                          ) {
                            setCycActiveHalfTurn(0);
                          }
                          setCycPlaying(p => !p);
                        }}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {cycPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{cycPlaying ? 'Tạm dừng' : 'Chạy gia tốc'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setCycPlaying(false);
                          setCycActiveHalfTurn(n =>
                            Math.min(cycOutput.halfTurnRecords.length - 1, n + 1)
                          );
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Bước +1 lần qua khe
                      </button>
                      <button
                        onClick={() => {
                          setCycPlaying(false);
                          setCycActiveHalfTurn(0);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Đặt lại (n = 0)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right 5 cols: Cyclotron Parameters & Readouts */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Thông số Máy gia tốc Cyclotron & Động năng Tức thời
                  </h3>

                  <div className="space-y-3 text-xs">
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Cảm ứng từ B ({cycMagneticTesla.toFixed(2)} T)
                      </span>
                      <input
                        type="range"
                        min={0.4}
                        max={2.0}
                        step={0.1}
                        value={cycMagneticTesla}
                        onChange={e => setCycMagneticTesla(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Hiệu điện thế xoay chiều ở khe U ({cycGapVoltageKv} kV)
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={120}
                        step={10}
                        value={cycGapVoltageKv}
                        onChange={e => setCycGapVoltageKv(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Bán kính cực chữ D: R_D ({(cycDeeRadiusMeters * 100).toFixed(0)} cm)
                      </span>
                      <input
                        type="range"
                        min={0.25}
                        max={0.75}
                        step={0.05}
                        value={cycDeeRadiusMeters}
                        onChange={e => setCycDeeRadiusMeters(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Động năng hiện tại K_n</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        {(
                          cycOutput.evaluatedRecord.kineticEnergyJoules /
                          (1000 * ELEMENTARY_CHARGE)
                        ).toFixed(1)}{' '}
                        keV
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Độ tăng mỗi lần qua khe ΔK_n</div>
                      <div className="font-mono font-extrabold text-emerald-700">
                        {(
                          cycOutput.evaluatedRecord.energyGainJoules /
                          (1000 * ELEMENTARY_CHARGE)
                        ).toFixed(1)}{' '}
                        keV
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Bán kính quỹ đạo r_n</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        {(cycOutput.evaluatedRecord.orbitRadiusMeters * 100).toFixed(2)} cm
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Động năng cực đại lý thuyết K_max</div>
                      <div className="font-mono font-extrabold text-amber-900">
                        {(
                          cycOutput.theoreticalMaxKineticEnergyJoules /
                          (1e6 * ELEMENTARY_CHARGE)
                        ).toFixed(2)}{' '}
                        MeV
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                    <span className="font-extrabold">Giới hạn phi tương đối tính (v ≪ c): </span>
                    Chu kỳ <MathRenderer content="$T = \frac{2\pi m}{|q|B}$" /> chỉ không đổi khi khối lượng nghỉ không bị hiệu chỉnh tương đối tính. Khi <MathRenderer content="$v \to c$" />, hệ số Lorentz <MathRenderer content="$\gamma = \frac{1}{\sqrt{1 - v^2/c^2}}$" /> tăng làm hạt trễ pha so với điện trường xoay chiều.
                  </div>
                </div>
              </div>

              {/* 4 Required Graphs for Cyclotron */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  4 Đồ thị Đặc trưng Máy gia tốc Cyclotron qua từng Nửa vòng (Half-Turns)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      title: '1. Tốc độ hạt v_n theo số lần vượt khe n [m/s]',
                      dataKey: 'speedMps',
                      color: '#0284c7',
                    },
                    {
                      title: '2. Động năng K_n theo số lần vượt khe n [J]',
                      dataKey: 'kineticEnergyJoules',
                      color: '#16a34a',
                    },
                    {
                      title: '3. Bán kính quỹ đạo r_n = mv_n/(|q|B) [m]',
                      dataKey: 'orbitRadiusMeters',
                      color: '#9333ea',
                    },
                    {
                      title: '4. Độ tăng động năng mỗi lần vượt khe ΔK_n [J]',
                      dataKey: 'energyGainJoules',
                      color: '#e11d48',
                    },
                  ].map((g, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="text-xs font-extrabold text-slate-800">
                        {g.title}
                      </div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={cycOutput.halfTurnRecords}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="halfTurnIndex" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} width={58} />
                            <Tooltip
                              formatter={(val: unknown) => [
                                Number(val).toExponential(3),
                                g.title,
                              ]}
                            />
                            <Line
                              type="stepAfter"
                              dataKey={g.dataKey}
                              stroke={g.color}
                              strokeWidth={2.5}
                              dot={{ r: 3 }}
                              isAnimationActive={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* -----------------------------------------------------------------
              MODULE 4: UNIFORM MAGNETIC FIELD — LORENTZ 3D TRAJECTORY
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_charged_particle_uniform_magnetic_field' && (
            <div className="space-y-6">
              {/* 7 Cases Selector (Part 7.3) */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                <div className="text-sm font-extrabold text-slate-900">
                  7 Trường hợp Khảo sát Lực Lorentz & Quỹ đạo Từ trường Đều (Cases A → G)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
                  {[
                    {
                      id: 'case_A_perpendicular_circle' as const,
                      badge: 'Case A (α = 90°)',
                      title: 'Quỹ đạo Tròn đều phẳng',
                    },
                    {
                      id: 'case_B_parallel_line' as const,
                      badge: 'Case B (α = 0°)',
                      title: 'Song song B (F_B = 0, Đi thẳng)',
                    },
                    {
                      id: 'case_C_oblique_helix' as const,
                      badge: 'Case C (0° < α < 90°)',
                      title: 'Quỹ đạo Xoắn ốc 3D (Helix)',
                    },
                    {
                      id: 'case_D_reverse_charge' as const,
                      badge: 'Case D (q → -q)',
                      title: 'Đổi dấu q → Đảo chiều quay',
                    },
                    {
                      id: 'case_E_high_B' as const,
                      badge: 'Case E (Tăng B)',
                      title: 'B tăng 2× → r và T giảm 2×',
                    },
                    {
                      id: 'case_F_high_mass' as const,
                      badge: 'Case F (Tăng m)',
                      title: 'm tăng 2× → r và T tăng 2×',
                    },
                    {
                      id: 'case_G_high_speed' as const,
                      badge: 'Case G (Tăng v)',
                      title: 'v tăng 2× → r tăng 2×, T KHÔNG ĐỔI',
                    },
                  ].map(c => {
                    const isCurr = mfCase === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => handleSelectMfCase(c.id)}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                          isCurr
                            ? 'bg-sky-950 text-white border-sky-700'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-sky-400">
                          {c.badge}
                        </div>
                        <div className="text-xs font-extrabold leading-snug">
                          {c.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: 2D / 3D Helical SVG */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Không gian Quỹ đạo Lực Lorentz 2D / 3D Phối cảnh Trực quan
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Góc bắn $\\alpha = (\\vec{v}, \\vec{B}) = ${mfOutput.pitchAngleDeg}^\\circ$ • Công của lực từ $W_B = 0\\,\\text{J}$ • Động năng $K = ${mfOutput.constantKineticEnergyJoules.toFixed(1)}\\,\\text{J} = \\text{const}$`}
                        />
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setMfViewMode('2d')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          mfViewMode === '2d'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Mặt phẳng 2D
                      </button>
                      <button
                        onClick={() => setMfViewMode('3d')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          mfViewMode === '3d'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Phối cảnh 3D Helix
                      </button>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-3">
                    {(() => {
                      const svgW = 640;
                      const svgH = 360;
                      const rRef = mfOutput.gyroradiusMeters ?? 2.0;
                      const scale2d = 85 / Math.max(0.5, rRef);

                      const ptsStr = mfOutput.trajectory
                        .map(pt => {
                          if (mfViewMode === '3d') {
                            return `${pt.projected2D.screenX.toFixed(1)},${pt.projected2D.screenY.toFixed(1)}`;
                          }
                          return `${(320 + pt.position.x * scale2d).toFixed(1)},${(
                            180 - pt.position.y * scale2d
                          ).toFixed(1)}`;
                        })
                        .join(' ');

                      const cur = mfOutput.evaluatedPoint;
                      const px =
                        mfViewMode === '3d'
                          ? cur.projected2D.screenX
                          : 320 + cur.position.x * scale2d;
                      const py =
                        mfViewMode === '3d'
                          ? cur.projected2D.screenY
                          : 180 - cur.position.y * scale2d;

                      return (
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-auto select-none"
                        >
                          {/* Coordinate axes */}
                          <line
                            x1={40}
                            y1={180}
                            x2={600}
                            y2={180}
                            stroke="#334155"
                            strokeDasharray="4 4"
                          />
                          <line
                            x1={320}
                            y1={20}
                            x2={320}
                            y2={340}
                            stroke="#334155"
                            strokeDasharray="4 4"
                          />

                          {/* Trajectory */}
                          <polyline
                            fill="none"
                            stroke="#38bdf8"
                            strokeWidth="2.8"
                            points={ptsStr}
                          />

                          {/* Particle */}
                          <circle
                            cx={px}
                            cy={py}
                            r={8}
                            fill={mfChargeC >= 0 ? '#ef4444' : '#3b82f6'}
                            stroke="#ffffff"
                            strokeWidth="2"
                          />

                          {/* Info overlay */}
                          <g transform="translate(18, 24)">
                            <text fill="#38bdf8" fontSize="11" fontWeight="bold">
                              Quỹ đạo:{' '}
                              {mfOutput.trajectoryType === 'circular'
                                ? 'Tròn đều (α = 90°)'
                                : mfOutput.trajectoryType === 'helical'
                                  ? 'Xoắn ốc 3D (Helix)'
                                  : 'Thẳng đều (F_B = 0)'}
                            </text>
                            <text y={16} fill="#34d399" fontSize="11" fontWeight="bold">
                              Bán kính r ={' '}
                              {mfOutput.gyroradiusMeters !== null
                                ? `${mfOutput.gyroradiusMeters.toFixed(2)} m`
                                : '∞'}
                            </text>
                            <text y={32} fill="#f59e0b" fontSize="11" fontWeight="bold">
                              Chu kỳ T ={' '}
                              {mfOutput.cyclotronPeriodSeconds !== null
                                ? `${mfOutput.cyclotronPeriodSeconds.toFixed(2)} s`
                                : '∞'}{' '}
                              • Bước xoắn p ={' '}
                              {mfOutput.helixPitchMeters !== null
                                ? `${mfOutput.helixPitchMeters.toFixed(2)} m`
                                : '0 m'}
                            </text>
                          </g>
                        </svg>
                      );
                    })()}
                  </div>

                  {/* Playback controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (mfProgress >= 1.0) setMfProgress(0);
                          setMfPlaying(p => !p);
                        }}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {mfPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{mfPlaying ? 'Tạm dừng' : 'Chạy mô phỏng 3D'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setMfPlaying(false);
                          setMfProgress(p => Math.min(1, p + 0.08));
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước tiến</span>
                      </button>
                      <button
                        onClick={() => {
                          setMfPlaying(false);
                          setMfProgress(0);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Đặt lại
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={mfProgress}
                      onChange={e => {
                        setMfPlaying(false);
                        setMfProgress(Number(e.target.value));
                      }}
                      className="w-48 accent-sky-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Right 5 cols: Controls & Results */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Thông số Hạt & Từ trường Đều (Lorentz 3D)
                  </h3>

                  <div className="space-y-3 text-xs">
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Góc bắn α = (v, B): {mfPitchAngleDeg}°
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={180}
                        step={15}
                        value={mfPitchAngleDeg}
                        onChange={e => setMfPitchAngleDeg(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Tốc độ ban đầu v ({mfSpeedMps.toFixed(1)} m/s)
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={16}
                        step={1}
                        value={mfSpeedMps}
                        onChange={e => setMfSpeedMps(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Cảm ứng từ B ({mfMagneticTesla.toFixed(1)} T)
                      </span>
                      <input
                        type="range"
                        min={0.5}
                        max={5.0}
                        step={0.5}
                        value={mfMagneticTesla}
                        onChange={e => setMfMagneticTesla(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện tích q ({mfChargeC.toFixed(1)} C) • Khối lượng m ({mfMassKg.toFixed(1)} kg)
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setMfChargeC(q => -q)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
                        >
                          Đảo dấu điện tích q ({mfChargeC >= 0 ? '+q' : '-q'})
                        </button>
                        <button
                          onClick={() => setMfMassKg(m => (m === 1 ? 2 : 1))}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
                        >
                          Đổi m = {mfMassKg === 1 ? '2.0 kg' : '1.0 kg'}
                        </button>
                      </div>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Thành phần v_∥ và v_⊥</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        v_∥ = {mfOutput.vParallelMps.toFixed(2)} • v_⊥ ={' '}
                        {mfOutput.vPerpendicularMps.toFixed(2)} m/s
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Độ lớn lực Lorentz |F_B|</div>
                      <div className="font-mono font-extrabold text-rose-700">
                        {mfOutput.magneticForceMagnitudeNewtons.toFixed(2)} N
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Bán kính r = mv·sinα / (|q|B)</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        {mfOutput.gyroradiusMeters !== null
                          ? `${mfOutput.gyroradiusMeters.toFixed(3)} m`
                          : '∞ (Đi thẳng)'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Chu kỳ T & Bước xoắn p</div>
                      <div className="font-mono font-extrabold text-emerald-900">
                        T ={' '}
                        {mfOutput.cyclotronPeriodSeconds !== null
                          ? `${mfOutput.cyclotronPeriodSeconds.toFixed(2)} s`
                          : '∞'}{' '}
                        • p ={' '}
                        {mfOutput.helixPitchMeters !== null
                          ? `${mfOutput.helixPitchMeters.toFixed(2)} m`
                          : '0'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Synchronized Graphs for Module 4 (Uniform Magnetic Field Lorentz 3D) */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  4 Đồ thị Động học & Bảo toàn Động năng trong Từ trường Đều (W_B = 0)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      title: '1. Vận tốc vuông góc v_⊥(t) [m/s]',
                      dataKey: 'vPerpMps',
                      color: '#0284c7',
                    },
                    {
                      title: '2. Vận tốc song song từ trường v_∥(t) [m/s]',
                      dataKey: 'vParallelMps',
                      color: '#7c3aed',
                    },
                    {
                      title: '3. Độ lớn lực Lorentz |F_B|(t) [N]',
                      dataKey: 'lorentzForceMagnitudeNewtons',
                      color: '#e11d48',
                    },
                    {
                      title: '4. Động năng bảo toàn K(t) = const [J]',
                      dataKey: 'kineticEnergyJoules',
                      color: '#16a34a',
                    },
                  ].map((g, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                    >
                      <div className="text-xs font-extrabold text-slate-800">
                        {g.title}
                      </div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={mfOutput.trajectory}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis
                              dataKey="timeSeconds"
                              tickFormatter={(v: number) => `${v.toFixed(1)}s`}
                              tick={{ fontSize: 10 }}
                            />
                            <YAxis tick={{ fontSize: 10 }} width={58} />
                            <Tooltip
                              formatter={(val: unknown) => [
                                Number(val).toFixed(3),
                                g.title,
                              ]}
                            />
                            <ReferenceLine
                              x={mfOutput.evaluatedPoint.timeSeconds}
                              stroke="#0f172a"
                              strokeDasharray="3 3"
                            />
                            <Line
                              type="monotone"
                              dataKey={g.dataKey}
                              stroke={g.color}
                              strokeWidth={2}
                              dot={false}
                              isAnimationActive={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          TAB 2: SELECTABLE PROBLEM VARIATIONS & KEY FORMULAS SUMMARY
         ===================================================================== */}
      {activeTab === 'variations' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Các Biến thể Bài toán Đặc trưng ({activeMeta.shortTitleVi})
                </h3>
                <p className="text-xs text-slate-600">
                  Chọn một biến thể để nạp thông số chuẩn vào bộ giải và quan sát sự thay đổi quỹ đạo.
                </p>
              </div>
              <button
                onClick={() => setActiveTab('simulation')}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                Mở màn hình Mô phỏng với biến thể đang chọn →
              </button>
            </div>

            {activeModuleId === 'problem_g11_charged_particle_uniform_electric_field' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {[
                  {
                    id: 'scenario_A_rest' as const,
                    badge: 'Biến thể 1 (Kịch bản A)',
                    title: 'Gia tốc dọc theo đường sức từ trạng thái nghỉ (v₀ = 0)',
                    formula: '$$v = \\sqrt{\\frac{2|q|U}{m}},\\quad W_E = \\Delta K = qE\\Delta y$$',
                  },
                  {
                    id: 'scenario_B_perpendicular' as const,
                    badge: 'Biến thể 2 (Kịch bản B)',
                    title: 'Bắn vuông góc đường sức (Ném ngang trong tụ phẳng)',
                    formula: '$$y(x) = \\frac{qE_y}{2mv_{0x}^2}x^2,\\quad \\tan\\alpha = \\frac{qE_y L}{mv_{0x}^2}$$',
                  },
                  {
                    id: 'scenario_C_oblique' as const,
                    badge: 'Biến thể 3 (Kịch bản C)',
                    title: 'Bắn xiên góc vào điện trường đều (Ném xiên)',
                    formula: '$$y(t) = v_{0y}t + \\frac{1}{2}\\frac{qE_y}{m}t^2,\\quad t_{\\text{đỉnh}} = -\\frac{mv_{0y}}{qE_y}$$',
                  },
                  {
                    id: 'scenario_D_negative' as const,
                    badge: 'Biến thể 4 (Kịch bản D)',
                    title: 'Hạt mang điện tích âm (q < 0) lệch ngược chiều E',
                    formula: '$$\\vec{F}_E = q\\vec{E}\\;(q < 0 \\Rightarrow \\vec{F}_E \\uparrow\\downarrow \\vec{E})$$',
                  },
                  {
                    id: 'scenario_E_exit_drift' as const,
                    badge: 'Biến thể 5 (Kịch bản E)',
                    title: 'Quỹ đạo thẳng đều sau khi bay ra khỏi hai bản tụ (x > L)',
                    formula: '$$y(x > L) = y(L) + (x - L)\\tan\\alpha_{\\text{exit}}$$',
                  },
                ].map(v => {
                  const isSelected = efScenario === v.id;
                  return (
                    <div
                      key={v.id}
                      onClick={() => handleSelectEfScenario(v.id)}
                      className={`p-4 rounded-xl border transition cursor-pointer space-y-2.5 ${
                        isSelected
                          ? 'bg-sky-950 text-white border-sky-600 shadow-xs'
                          : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-white hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={isSelected ? 'text-sky-300' : 'text-sky-700'}>
                          {v.badge}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isSelected ? '✓ Đang nạp' : 'Chọn biến thể'}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold">{v.title}</div>
                      <div className="p-2 rounded-lg bg-white text-slate-900 border border-slate-200 text-xs">
                        <MathRenderer content={v.formula} block />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeModuleId === 'problem_g12_velocity_selector' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {[
                  {
                    id: 'scenario_A_balanced' as const,
                    badge: 'Biến thể 1 (Case A)',
                    title: 'Cân bằng lực điện - từ hoàn hảo (v = E/B)',
                    formula: '$$F_E = F_B \\iff |q|E = |q|vB \\iff v = \\frac{E}{B}$$',
                  },
                  {
                    id: 'scenario_B_fast' as const,
                    badge: 'Biến thể 2 (Case B)',
                    title: 'Hạt bay nhanh hơn vận tốc chọn lọc (v > E/B)',
                    formula: '$$|F_B| = |q|vB > |q|E = |F_E| \\Rightarrow \\text{Lệch về phía } \\vec{F}_B$$',
                  },
                  {
                    id: 'scenario_C_slow' as const,
                    badge: 'Biến thể 3 (Case C)',
                    title: 'Hạt bay chậm hơn vận tốc chọn lọc (v < E/B)',
                    formula: '$$|F_E| = |q|E > |q|vB = |F_B| \\Rightarrow \\text{Lệch về phía } \\vec{F}_E$$',
                  },
                  {
                    id: 'scenario_D_negative_charge' as const,
                    badge: 'Biến thể 4 (Case D)',
                    title: 'Đổi dấu điện tích sang âm (q < 0) ở tốc độ v = E/B',
                    formula: '$$\\vec{F}_E \\text{ và } \\vec{F}_B \\text{ cùng đảo chiều} \\Rightarrow \\vec{F}_{\\text{net}} = \\vec{0}$$',
                  },
                  {
                    id: 'scenario_E_reversed_B' as const,
                    badge: 'Biến thể 5 (Case E)',
                    title: 'Đảo chiều từ trường B làm hai lực cùng chiều',
                    formula: '$$\\vec{F}_E \\uparrow\\uparrow \\vec{F}_B \\Rightarrow |F_{\\text{net}}| = |q|(E + vB) \\neq 0$$',
                  },
                ].map(v => {
                  const isSelected = vsScenario === v.id;
                  return (
                    <div
                      key={v.id}
                      onClick={() => handleSelectVsScenario(v.id)}
                      className={`p-4 rounded-xl border transition cursor-pointer space-y-2.5 ${
                        isSelected
                          ? 'bg-sky-950 text-white border-sky-600 shadow-xs'
                          : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-white hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={isSelected ? 'text-sky-300' : 'text-sky-700'}>
                          {v.badge}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isSelected ? '✓ Đang nạp' : 'Chọn biến thể'}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold">{v.title}</div>
                      <div className="p-2 rounded-lg bg-white text-slate-900 border border-slate-200 text-xs">
                        <MathRenderer content={v.formula} block />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeModuleId === 'problem_g12_cyclotron_accelerator' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {[
                  {
                    id: 'synchronized' as const,
                    badge: 'Biến thể 1 (Đồng bộ φ = 0°)',
                    title: 'Cộng hưởng chuẩn f_osc = f_c: Tăng tốc tối đa mỗi lần vượt khe',
                    formula: '$$f_{\\text{osc}} = f_c = \\frac{|q|B}{2\\pi m},\\quad \\Delta K = |q|U,\\quad K_n = K_0 + n|q|U$$',
                  },
                  {
                    id: 'offset_60' as const,
                    badge: 'Biến thể 2 (Lệch pha φ = 60°)',
                    title: 'Hạt vượt khe khi điện trường lệch pha 60° so với đỉnh',
                    formula: '$$\\Delta K = |q|U\\cos 60^\\circ = 0.5|q|U$$',
                  },
                  {
                    id: 'reversed_180' as const,
                    badge: 'Biến thể 3 (Ngược pha φ = 180°)',
                    title: 'Điện trường ngược pha hoàn toàn gây hãm hạt',
                    formula: '$$\\Delta K = |q|U\\cos 180^\\circ = -|q|U < 0$$',
                  },
                  {
                    id: 'wrong_frequency' as const,
                    badge: 'Biến thể 4 (Sai tần số f_osc ≠ f_c)',
                    title: 'Trôi pha tích lũy làm hạt lúc tăng tốc lúc bị hãm',
                    formula: '$$\\phi_n = \\phi_0 + n\\pi\\left(\\frac{f_{\\text{osc}}}{f_c} - 1\\right)$$',
                  },
                ].map(v => {
                  const isSelected = cycPhaseMode === v.id;
                  return (
                    <div
                      key={v.id}
                      onClick={() => {
                        setCycPlaying(false);
                        setCycPhaseMode(v.id);
                        setCycActiveHalfTurn(8);
                      }}
                      className={`p-4 rounded-xl border transition cursor-pointer space-y-2.5 ${
                        isSelected
                          ? 'bg-sky-950 text-white border-sky-600 shadow-xs'
                          : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-white hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={isSelected ? 'text-sky-300' : 'text-sky-700'}>
                          {v.badge}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isSelected ? '✓ Đang nạp' : 'Chọn biến thể'}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold">{v.title}</div>
                      <div className="p-2 rounded-lg bg-white text-slate-900 border border-slate-200 text-xs">
                        <MathRenderer content={v.formula} block />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeModuleId === 'problem_g12_charged_particle_uniform_magnetic_field' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {[
                  {
                    id: 'case_A_perpendicular_circle' as const,
                    badge: 'Biến thể 1 (Case A: α = 90°)',
                    title: 'Bắn vuông góc với B: Quỹ đạo tròn đều phẳng',
                    formula: '$$r = \\frac{mv}{|q|B},\\quad T = \\frac{2\\pi m}{|q|B},\\quad p = 0$$',
                  },
                  {
                    id: 'case_B_parallel_line' as const,
                    badge: 'Biến thể 2 (Case B: α = 0°)',
                    title: 'Bắn song song với B: Lực Lorentz bằng 0, đi thẳng đều',
                    formula: '$$\\sin 0^\\circ = 0 \\Rightarrow |\\vec{F}_B| = 0,\\quad r \\to \\infty$$',
                  },
                  {
                    id: 'case_C_oblique_helix' as const,
                    badge: 'Biến thể 3 (Case C: 0° < α < 90°)',
                    title: 'Bắn xiên góc α = 60°: Quỹ đạo đường xoắn ốc 3D (Helix)',
                    formula: '$$r = \\frac{mv\\sin\\alpha}{|q|B},\\quad p = v\\cos\\alpha \\cdot \\frac{2\\pi m}{|q|B}$$',
                  },
                  {
                    id: 'case_D_reverse_charge' as const,
                    badge: 'Biến thể 4 (Case D: q → -q)',
                    title: 'Đổi dấu điện tích làm đảo chiều quay quỹ đạo tròn',
                    formula: '$$\\vec{F}_B = q(\\vec{v}\\times\\vec{B}) \\Rightarrow \\text{Đảo chiều quy tắc bàn tay trái}$$',
                  },
                  {
                    id: 'case_G_high_speed' as const,
                    badge: 'Biến thể 5 (Case G: Tăng gấp đôi tốc độ v)',
                    title: 'Tăng tốc độ v lên 2 lần: Bán kính r tăng 2 lần, chu kỳ T không đổi',
                    formula: '$$r \\propto v,\\quad T = \\frac{2\\pi m}{|q|B} \\text{ độc lập với } v$$',
                  },
                ].map(v => {
                  const isSelected = mfCase === v.id;
                  return (
                    <div
                      key={v.id}
                      onClick={() => handleSelectMfCase(v.id)}
                      className={`p-4 rounded-xl border transition cursor-pointer space-y-2.5 ${
                        isSelected
                          ? 'bg-sky-950 text-white border-sky-600 shadow-xs'
                          : 'bg-slate-50 text-slate-900 border-slate-200 hover:bg-white hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={isSelected ? 'text-sky-300' : 'text-sky-700'}>
                          {v.badge}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] ${
                            isSelected
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isSelected ? '✓ Đang nạp' : 'Chọn biến thể'}
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold">{v.title}</div>
                      <div className="p-2 rounded-lg bg-white text-slate-900 border border-slate-200 text-xs">
                        <MathRenderer content={v.formula} block />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              Hệ thống Công thức Trọng tâm 4 Mô-đun Hạt mang điện trong Điện – Từ trường
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-extrabold text-sky-900">
                  1. Hạt mang điện trong Điện trường đều (Quỹ đạo Parabol)
                </div>
                <MathRenderer
                  content="$$a_x = 0,\quad a_y = \frac{qE_y}{m},\quad y(x) = \frac{qE_y}{2mv_{0x}^2}x^2,\quad \Delta K = W_E = qE_y\Delta y$$"
                  block
                />
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-extrabold text-sky-900">
                  2. Bộ chọn vận tốc (Trường Điện – Từ vuông góc)
                </div>
                <MathRenderer
                  content="$$\vec{F} = q(\vec{E} + \vec{v}\times\vec{B}) = \vec{0} \iff |q|E = |q|vB \iff v_{\text{selected}} = \frac{E}{B}$$"
                  block
                />
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-extrabold text-sky-900">
                  3. Máy gia tốc hạt Cyclotron (Phi tương đối tính)
                </div>
                <MathRenderer
                  content="$$T = \frac{2\pi m}{|q|B},\quad f_c = \frac{|q|B}{2\pi m},\quad \Delta K_{\text{1 khe}} = |q|U\cos\phi,\quad K_{\max} = \frac{q^2 B^2 R_D^2}{2m}$$"
                  block
                />
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="text-xs font-extrabold text-sky-900">
                  4. Lực Lorentz & Quỹ đạo Xoắn ốc 3D trong Từ trường đều
                </div>
                <MathRenderer
                  content="$$|\vec{F}_B| = |q|vB\sin\alpha,\quad r = \frac{mv\sin\alpha}{|q|B},\quad p = v\cos\alpha \cdot \frac{2\pi m}{|q|B},\quad W_B = 0$$"
                  block
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: THPTQG EXAM PRACTICE (8 QUESTIONS PER MODULE Across Modes A, B, C)
         ===================================================================== */}
      {activeTab === 'practice' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Ngân hàng {practiceBank.totalQuestionCount} Câu hỏi Luyện thi THPTQG ({activeMeta.shortTitleVi})
              </h3>
              <p className="text-xs text-slate-600">
                Đầy đủ 3 định dạng câu hỏi: Phần I (Trắc nghiệm 4 lựa chọn), Phần II (Đúng/Sai 4 mệnh đề), Phần III (Trả lời ngắn tính toán).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'modeA' as const, label: 'Phần I: Trắc nghiệm (Mode A)' },
                { id: 'modeB' as const, label: 'Phần II: Đúng / Sai 4 ý (Mode B)' },
                { id: 'modeC' as const, label: 'Phần III: Trả lời ngắn (Mode C)' },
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

          {practiceMode === 'modeA' && (
            <div className="space-y-4">
              {practiceBank.modeA.map(q => {
                const chosen = mcqSelections[q.id];
                const isCorrect = chosen === q.correctOptionId;
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-xs mr-2">
                        Câu {q.questionNumber}
                      </span>
                      <MathRenderer content={q.promptVi} />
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
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : 'bg-rose-50 border-rose-200 text-rose-950'
                        }`}
                      >
                        <div className="font-extrabold">
                          {isCorrect
                            ? `✓ Chính xác! Đáp án đúng là ${q.correctOptionId}.`
                            : `✗ Chưa đúng. Đáp án chuẩn là ${q.correctOptionId}.`}
                        </div>
                        <MathRenderer content={q.explanationVi} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {practiceMode === 'modeB' && (
            <div className="space-y-5">
              {practiceBank.modeB.map(q => {
                const userMap = tfSelections[q.id] ?? {};
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-xs mr-2">
                        Câu Đúng/Sai #{q.questionNumber}
                      </span>
                      <MathRenderer content={q.stemVi} />
                    </div>
                    <div className="space-y-2.5">
                      {q.statements.map(st => {
                        const userVal = userMap[st.statementId];
                        const hasAns = userVal !== undefined;
                        const ok = hasAns && userVal === st.isTrue;
                        return (
                          <div
                            key={st.statementId}
                            className="p-3 rounded-xl bg-white border border-slate-200 space-y-2"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="text-xs text-slate-800">
                                <span className="font-mono font-extrabold mr-1.5">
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
                                  className={`px-3 py-1 rounded-lg text-xs font-extrabold border cursor-pointer ${
                                    userVal === true
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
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
                                  className={`px-3 py-1 rounded-lg text-xs font-extrabold border cursor-pointer ${
                                    userVal === false
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  Sai
                                </button>
                              </div>
                            </div>
                            {hasAns && (
                              <div
                                className={`p-2 rounded-lg text-xs border ${
                                  ok
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                    : 'bg-rose-50 border-rose-200 text-rose-950'
                                }`}
                              >
                                <span className="font-extrabold mr-1">
                                  {ok
                                    ? '✓ Chính xác!'
                                    : `✗ Đáp án đúng: ${st.isTrue ? 'Đúng' : 'Sai'}.`}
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

          {practiceMode === 'modeC' && (
            <div className="space-y-4">
              {practiceBank.modeC.map(q => {
                const raw = shortAnswerInputs[q.id] ?? '';
                const sub = shortAnswerSubmitted[q.id] ?? false;
                const val = validateSlidingRodShortAnswer(
                  raw,
                  q.expectedValue,
                  q.tolerance
                );
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                      <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-xs mr-2">
                        Câu trả lời ngắn #{q.questionNumber}
                      </span>
                      <MathRenderer content={q.promptVi} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={raw}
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
                        placeholder={`Nhập đáp số (${q.unit})...`}
                        className="w-56 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold"
                      />
                      <span className="text-xs font-mono font-bold text-slate-600 bg-slate-200/80 px-2.5 py-2 rounded-xl">
                        Đơn vị: {q.unit} (±{q.tolerance})
                      </span>
                      <button
                        onClick={() =>
                          setShortAnswerSubmitted(prev => ({
                            ...prev,
                            [q.id]: true,
                          }))
                        }
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Kiểm tra
                      </button>
                    </div>
                    {sub && (
                      <div
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          val.isCorrect
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : 'bg-rose-50 border-rose-200 text-rose-950'
                        }`}
                      >
                        <div className="font-extrabold">
                          {val.isCorrect
                            ? `✓ Chính xác! Đáp số chuẩn: ${q.expectedValue} ${q.unit}.`
                            : `✗ Chưa chính xác. Đáp số chuẩn: ${q.expectedValue} ${q.unit}.`}
                        </div>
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

      {/* =====================================================================
          TAB 4: 8-STEP GUIDED SOLUTION & COMMON MISTAKES
         ===================================================================== */}
      {activeTab === 'solutions' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                  Quy trình Giải bài toán 8 Bước Chuẩn Phương pháp luận Vật lý
                </h3>
                <p className="text-xs text-slate-600">
                  Đồng bộ trực tiếp với thông số đang thiết lập trong mô phỏng tương tác.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setRevealedStepCount(c =>
                      Math.min(guidedSolution.steps.length, c + 1)
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold cursor-pointer"
                >
                  Mở từng bước ({revealedStepCount}/{guidedSolution.steps.length})
                </button>
                <button
                  onClick={() => setRevealedStepCount(guidedSolution.steps.length)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Hiện đủ 8 bước
                </button>
                <button
                  onClick={() => setRevealedStepCount(1)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Thu gọn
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

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Các Sai lầm Thường gặp cần Tránh trong Đề thi THPTQG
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
                  <div className="text-xs text-rose-900">
                    <span className="font-bold">Nguyên nhân sai: </span>
                    {cm.whyWrongVi}
                  </div>
                  <div className="text-xs text-emerald-900 pt-1 border-t border-amber-200/70">
                    <span className="font-bold">Nguyên tắc chuẩn: </span>
                    {cm.correctPrincipleVi}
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
