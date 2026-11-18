import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  FastForward,
  Layers,
  Magnet,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Target,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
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
import { MathRenderer, enhanceMathTree } from '../common/MathRenderer';
import {
  ACProblemModuleId,
  GeneratorRotationDirection,
  SeriesRLCScenarioId,
  calculateACGeneratorOutput,
  calculateProblemACPowerAndFactor,
  calculateProblemElectricalResonance,
  calculateProblemSeriesRLCCircuit,
  calculateTransformerOutput,
  generateACProblemGuidedSolution,
  generateACProblemPracticeQuestions,
  validateSlidingRodShortAnswer,
} from './physicsEngine';

export interface ACProblemLabWorkspacesProps {
  activeModuleId: ACProblemModuleId;
  onSelectModule: (moduleId: ACProblemModuleId) => void;
  onOpenCanonicalExperiment?: (experimentId: string) => void;
}

type SubViewTabId = 'simulation' | 'variations' | 'practice' | 'solutions';

const AC_PROBLEM_MODULE_TABS: {
  id: ACProblemModuleId;
  code: string;
  shortTitleVi: string;
  titleVi: string;
  titleEn: string;
  knttRefVi: string;
  canonicalExpId: string;
  canonicalExpLabelVi: string;
}[] = [
  {
    id: 'problem_g12_series_rlc_circuit',
    code: 'THPTQG-12.AC1',
    shortTitleVi: '1. Mạch RLC mắc nối tiếp',
    titleVi: 'Mạch điện xoay chiều RLC mắc nối tiếp (Giản đồ Fresnel & Đồ thị tức thời)',
    titleEn: 'Series RLC AC Circuit — Waveforms & Phasor Diagram',
    knttRefVi: 'Vật lí 12 KNTT • Chuyên đề 1: Dòng điện xoay chiều & Đề thi THPTQG',
    canonicalExpId: 'exp_planned_g12_ac_rlc_circuit',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #32 (Mạch RLC nối tiếp)',
  },
  {
    id: 'problem_g12_electrical_resonance',
    code: 'THPTQG-12.AC2',
    shortTitleVi: '2. Cộng hưởng điện RLC',
    titleVi: 'Hiện tượng cộng hưởng điện trong mạch RLC nối tiếp (Quét tần số & Hệ số Q)',
    titleEn: 'Electrical Resonance in a Series RLC Circuit',
    knttRefVi: 'Vật lí 12 KNTT • Chuyên đề 1 & Chương I: Dao động cưỡng bức – Cộng hưởng điện',
    canonicalExpId: 'exp_planned_g12_ac_rlc_circuit',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #32 (Cộng hưởng RLC)',
  },
  {
    id: 'problem_g12_ac_power_power_factor',
    code: 'THPTQG-12.AC3',
    shortTitleVi: '3. Công suất & Hệ số cos φ',
    titleVi: 'Công suất điện xoay chiều, Tam giác công suất & Bù hệ số công suất cos φ',
    titleEn: 'AC Power, Power Triangle & Parallel Capacitor Power Factor Correction',
    knttRefVi: 'Vật lí 12 KNTT • Chuyên đề 1: Công suất dòng điện xoay chiều & Hệ số công suất',
    canonicalExpId: 'exp_planned_g12_ac_rlc_circuit',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #32 (Công suất RLC)',
  },
  {
    id: 'problem_g12_transformer_power_transmission',
    code: 'THPTQG-12.AC4',
    shortTitleVi: '4. Máy biến áp & Truyền tải',
    titleVi: 'Máy biến áp và Bài toán truyền tải điện năng đi xa giảm hao phí',
    titleEn: 'Transformers and High-Voltage Electrical Power Transmission',
    knttRefVi: 'Vật lí 12 KNTT • Chuyên đề 1 (Bài 2 & 3) • Chương III: Ứng dụng cảm ứng điện từ',
    canonicalExpId: 'spec_12_1_ac_applications',
    canonicalExpLabelVi: 'Mở Chuyên đề 12.1 (Máy biến áp & Truyền tải)',
  },
  {
    id: 'problem_g12_ac_generator',
    code: 'THPTQG-12.AC5',
    shortTitleVi: '5. Máy phát điện xoay chiều',
    titleVi: 'Máy phát điện xoay chiều — Khung dây quay đều trong từ trường & Định luật Faraday',
    titleEn: 'AC Generator — Rotating Coil in Uniform Magnetic Field',
    knttRefVi: 'Vật lí 12 KNTT • Chương III • Bài 16 & Bài 17: Từ thông & Máy phát điện xoay chiều',
    canonicalExpId: 'exp_planned_g12_faraday_induction',
    canonicalExpLabelVi: 'Mở TN Cốt lõi #31 (Cảm ứng điện từ & Máy phát AC)',
  },
];

export const ACProblemLabWorkspaces: React.FC<ACProblemLabWorkspacesProps> = ({
  activeModuleId,
  onSelectModule,
  onOpenCanonicalExperiment,
}) => {
  const [activeTab, setActiveTab] = useState<SubViewTabId>('simulation');

  // ---------------------------------------------------------------------------
  // MODULE 1 STATE: SERIES RLC CIRCUIT (problem_g12_series_rlc_circuit)
  // ---------------------------------------------------------------------------
  const [rlcScenario, setRlcScenario] = useState<SeriesRLCScenarioId>(
    'rlc_inductive_standard'
  );
  const [rlcRmsVoltageV, setRlcRmsVoltageV] = useState<number>(200);
  const [rlcFrequencyHz, setRlcFrequencyHz] = useState<number>(50);
  const [rlcResistanceOhms, setRlcResistanceOhms] = useState<number>(60);
  const [rlcInductanceH, setRlcInductanceH] = useState<number>(0.382); // ~120 Ω at 50 Hz
  const [rlcCapacitanceMicroF, setRlcCapacitanceMicroF] = useState<number>(79.58); // ~40 Ω at 50 Hz
  const [rlcBypassCapacitor, setRlcBypassCapacitor] = useState<boolean>(false);
  const [rlcVoltagePhaseDeg, setRlcVoltagePhaseDeg] = useState<number>(0);
  const [rlcTimeScale, setRlcTimeScale] = useState<number>(1.0);
  const [rlcProgress, setRlcProgress] = useState<number>(0.15);
  const [rlcPlaying, setRlcPlaying] = useState<boolean>(false);

  const handleSelectRlcScenario = (sc: SeriesRLCScenarioId) => {
    setRlcPlaying(false);
    setRlcScenario(sc);
    setRlcProgress(0.15);
    if (sc === 'rlc_inductive_standard') {
      setRlcRmsVoltageV(200);
      setRlcFrequencyHz(50);
      setRlcResistanceOhms(60);
      setRlcInductanceH(0.382); // X_L ≈ 120 Ω
      setRlcCapacitanceMicroF(79.58); // X_C ≈ 40 Ω
      setRlcBypassCapacitor(false);
    } else if (sc === 'rlc_capacitive_dominant') {
      setRlcRmsVoltageV(200);
      setRlcFrequencyHz(50);
      setRlcResistanceOhms(60);
      setRlcInductanceH(0.1273); // X_L ≈ 40 Ω
      setRlcCapacitanceMicroF(26.53); // X_C ≈ 120 Ω
      setRlcBypassCapacitor(false);
    } else if (sc === 'rlc_resonance_matched') {
      setRlcRmsVoltageV(200);
      setRlcFrequencyHz(50);
      setRlcResistanceOhms(50);
      setRlcInductanceH(0.3183); // X_L ≈ 100 Ω
      setRlcCapacitanceMicroF(31.83); // X_C ≈ 100 Ω
      setRlcBypassCapacitor(false);
    } else if (sc === 'rlc_pure_resistive') {
      setRlcRmsVoltageV(200);
      setRlcFrequencyHz(50);
      setRlcResistanceOhms(100);
      setRlcInductanceH(0);
      setRlcCapacitanceMicroF(0);
      setRlcBypassCapacitor(true);
    } else if (sc === 'rlc_high_q_overvoltage') {
      setRlcRmsVoltageV(120);
      setRlcFrequencyHz(50);
      setRlcResistanceOhms(20);
      setRlcInductanceH(0.4775); // X_L ≈ 150 Ω
      setRlcCapacitanceMicroF(21.22); // X_C ≈ 150 Ω
      setRlcBypassCapacitor(false);
    }
  };

  const rlcOutput = useMemo(() => {
    const period = 1 / Math.max(1, rlcFrequencyHz);
    return calculateProblemSeriesRLCCircuit({
      scenarioId: rlcScenario,
      rmsVoltageV: rlcRmsVoltageV,
      frequencyHz: rlcFrequencyHz,
      resistanceOhms: rlcResistanceOhms,
      inductanceHenries: rlcInductanceH,
      capacitanceFarads: rlcBypassCapacitor ? 0 : rlcCapacitanceMicroF * 1e-6,
      bypassCapacitor: rlcBypassCapacitor,
      voltagePhaseRad: (rlcVoltagePhaseDeg * Math.PI) / 180,
      evaluatedTimeSeconds: rlcProgress * 2 * period,
      timeScaleMultiplier: rlcTimeScale,
    });
  }, [
    rlcScenario,
    rlcRmsVoltageV,
    rlcFrequencyHz,
    rlcResistanceOhms,
    rlcInductanceH,
    rlcCapacitanceMicroF,
    rlcBypassCapacitor,
    rlcVoltagePhaseDeg,
    rlcProgress,
    rlcTimeScale,
  ]);

  // ---------------------------------------------------------------------------
  // MODULE 2 STATE: ELECTRICAL RESONANCE (problem_g12_electrical_resonance)
  // ---------------------------------------------------------------------------
  const [resVoltageV, setResVoltageV] = useState<number>(120);
  const [resFrequencyHz, setResFrequencyHz] = useState<number>(50);
  const [resResistanceOhms, setResResistanceOhms] = useState<number>(30);
  const [resInductanceH, setResInductanceH] = useState<number>(0.31831); // 1/π H -> X_L(50Hz)=100 Ω
  const [resCapacitanceMicroF, setResCapacitanceMicroF] = useState<number>(31.831); // 100/π μF -> f_0 = 50 Hz
  const [resProgress, setResProgress] = useState<number>(0.1);
  const [resPlaying, setResPlaying] = useState<boolean>(false);

  const resOutput = useMemo(() => {
    const period = 1 / Math.max(1, resFrequencyHz);
    return calculateProblemElectricalResonance({
      rmsVoltageV: resVoltageV,
      frequencyHz: resFrequencyHz,
      resistanceOhms: resResistanceOhms,
      inductanceHenries: resInductanceH,
      capacitanceFarads: resCapacitanceMicroF * 1e-6,
      evaluatedTimeSeconds: resProgress * 2 * period,
    });
  }, [
    resVoltageV,
    resFrequencyHz,
    resResistanceOhms,
    resInductanceH,
    resCapacitanceMicroF,
    resProgress,
  ]);

  // ---------------------------------------------------------------------------
  // MODULE 3 STATE: AC POWER & POWER FACTOR (problem_g12_ac_power_power_factor)
  // ---------------------------------------------------------------------------
  const [pwrVoltageV, setPwrVoltageV] = useState<number>(200);
  const [pwrFrequencyHz, setPwrFrequencyHz] = useState<number>(50);
  const [pwrResistanceOhms, setPwrResistanceOhms] = useState<number>(60);
  const [pwrInductanceH, setPwrInductanceH] = useState<number>(0.25465); // X_L = 80 Ω at 50 Hz
  const [pwrCapacitanceMicroF, setPwrCapacitanceMicroF] = useState<number>(0);
  const [pwrBypassSeriesC, setPwrBypassSeriesC] = useState<boolean>(true);
  const [pwrTargetCosPhi, setPwrTargetCosPhi] = useState<number>(0.95);

  const pwrOutput = useMemo(() => {
    return calculateProblemACPowerAndFactor({
      rmsVoltageV: pwrVoltageV,
      frequencyHz: pwrFrequencyHz,
      resistanceOhms: pwrResistanceOhms,
      inductanceHenries: pwrInductanceH,
      capacitanceFarads: pwrBypassSeriesC ? 0 : pwrCapacitanceMicroF * 1e-6,
      bypassSeriesCapacitor: pwrBypassSeriesC,
      targetPowerFactorCosPhi: pwrTargetCosPhi,
    });
  }, [
    pwrVoltageV,
    pwrFrequencyHz,
    pwrResistanceOhms,
    pwrInductanceH,
    pwrCapacitanceMicroF,
    pwrBypassSeriesC,
    pwrTargetCosPhi,
  ]);

  // ---------------------------------------------------------------------------
  // MODULE 4 STATE: TRANSFORMER & POWER TRANSMISSION
  // ---------------------------------------------------------------------------
  const [txPrimaryN1, setTxPrimaryN1] = useState<number>(500);
  const [txSecondaryN2, setTxSecondaryN2] = useState<number>(2000);
  const [txPrimaryVoltageV, setTxPrimaryVoltageV] = useState<number>(220);
  const [txLoadResistanceOhms, setTxLoadResistanceOhms] = useState<number>(110);
  const [txIsIdeal, setTxIsIdeal] = useState<boolean>(true);
  const [txEfficiencyPercent, setTxEfficiencyPercent] = useState<number>(95);
  const [txPowerKw, setTxPowerKw] = useState<number>(1000);
  const [txVoltageKv, setTxVoltageKv] = useState<number>(22);
  const [txCosPhi, setTxCosPhi] = useState<number>(0.9);
  const [txLineResistanceOhms, setTxLineResistanceOhms] = useState<number>(15);

  const txOutput = useMemo(() => {
    return calculateTransformerOutput({
      primaryTurnsN1: txPrimaryN1,
      secondaryTurnsN2: txSecondaryN2,
      primaryRmsVoltageV: txPrimaryVoltageV,
      loadResistanceOhms: txLoadResistanceOhms,
      loadPowerFactorCosPhi: 1.0,
      isIdealTransformer: txIsIdeal,
      transformerEfficiencyPercent: txIsIdeal ? 100 : txEfficiencyPercent,
      transmittedActivePowerKw: txPowerKw,
      transmissionRmsVoltageKv: txVoltageKv,
      transmissionPowerFactorCosPhi: txCosPhi,
      totalLineResistanceOhms: txLineResistanceOhms,
    });
  }, [
    txPrimaryN1,
    txSecondaryN2,
    txPrimaryVoltageV,
    txLoadResistanceOhms,
    txIsIdeal,
    txEfficiencyPercent,
    txPowerKw,
    txVoltageKv,
    txCosPhi,
    txLineResistanceOhms,
  ]);

  // ---------------------------------------------------------------------------
  // MODULE 5 STATE: AC GENERATOR (problem_g12_ac_generator)
  // ---------------------------------------------------------------------------
  const [genTurnsN, setGenTurnsN] = useState<number>(200);
  const [genFieldB, setGenFieldB] = useState<number>(0.5);
  const [genAreaM2, setGenAreaM2] = useState<number>(0.02);
  const [genSpeedRpm, setGenSpeedRpm] = useState<number>(3000); // 50 Hz
  const [genDirection, setGenDirection] =
    useState<GeneratorRotationDirection>('counter_clockwise');
  const [genInitialPhaseDeg, setGenInitialPhaseDeg] = useState<number>(0);
  const [genLoadResistanceOhms, setGenLoadResistanceOhms] = useState<number>(50);
  const [genProgress, setGenProgress] = useState<number>(0.125); // T/4 -> max EMF
  const [genPlaying, setGenPlaying] = useState<boolean>(false);

  const genOutput = useMemo(() => {
    const f = Math.max(0.5, genSpeedRpm / 60);
    const period = 1 / f;
    return calculateACGeneratorOutput({
      turnsN: genTurnsN,
      magneticFieldTesla: genFieldB,
      coilAreaM2: genAreaM2,
      rotationalSpeedRpm: genSpeedRpm,
      rotationDirection: genDirection,
      initialPhaseRad: (genInitialPhaseDeg * Math.PI) / 180,
      loadResistanceOhms: genLoadResistanceOhms,
      evaluatedTimeSeconds: genProgress * 2 * period,
    });
  }, [
    genTurnsN,
    genFieldB,
    genAreaM2,
    genSpeedRpm,
    genDirection,
    genInitialPhaseDeg,
    genLoadResistanceOhms,
    genProgress,
  ]);

  // ---------------------------------------------------------------------------
  // SHARED PRACTICE & GUIDED SOLUTION STATE
  // ---------------------------------------------------------------------------
  const [practiceMode, setPracticeMode] = useState<'modeA' | 'modeB' | 'modeC'>('modeA');
  const [mcqSelections, setMcqSelections] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>(
    {}
  );
  const [tfSelections, setTfSelections] = useState<
    Record<string, Partial<Record<'a' | 'b' | 'c' | 'd', boolean>>>
  >({});
  const [shortAnswerInputs, setShortAnswerInputs] = useState<Record<string, string>>({});
  const [shortAnswerSubmitted, setShortAnswerSubmitted] = useState<
    Record<string, boolean>
  >({});
  const [revealedStepCount, setRevealedStepCount] = useState<number>(4);

  // Playback timer for animated modules (1, 2, 5)
  useEffect(() => {
    const anyPlaying = rlcPlaying || resPlaying || genPlaying;
    if (!anyPlaying) return;

    const timer = window.setInterval(() => {
      if (rlcPlaying) {
        setRlcProgress(p => {
          const next = p + 0.015 * rlcTimeScale;
          if (next >= 1.0) {
            setRlcPlaying(false);
            return 1.0;
          }
          return next;
        });
      }
      if (resPlaying) {
        setResProgress(p => {
          const next = p + 0.015;
          if (next >= 1.0) {
            setResPlaying(false);
            return 1.0;
          }
          return next;
        });
      }
      if (genPlaying) {
        setGenProgress(p => {
          const next = p + 0.015;
          if (next >= 1.0) {
            setGenPlaying(false);
            return 1.0;
          }
          return next;
        });
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [rlcPlaying, rlcTimeScale, resPlaying, genPlaying]);

  const practiceBank = useMemo(
    () => generateACProblemPracticeQuestions(activeModuleId),
    [activeModuleId]
  );

  const guidedSolution = useMemo(
    () =>
      generateACProblemGuidedSolution(activeModuleId, {
        rlcOutput,
        resonanceOutput: resOutput,
        powerOutput: pwrOutput,
        transformerOutput: txOutput,
        generatorOutput: genOutput,
      }),
    [activeModuleId, rlcOutput, resOutput, pwrOutput, txOutput, genOutput]
  );

  const activeMeta =
    AC_PROBLEM_MODULE_TABS.find(m => m.id === activeModuleId) ??
    AC_PROBLEM_MODULE_TABS[0];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* =====================================================================
          INTERCONNECTED 5-MODULE AC & ELECTROMAGNETIC GROUP BANNER
         ===================================================================== */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-semibold">
              <span className="font-mono font-bold text-slate-900">
                ID: {activeMeta.id}
              </span>
              <span aria-hidden="true">·</span>
              <span>MẠCH ĐIỆN XOAY CHIỀU VÀ ỨNG DỤNG ĐIỆN TỪ</span>
              <span aria-hidden="true">·</span>
              <span>{activeMeta.knttRefVi}</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {activeMeta.titleVi}
            </h2>
          </div>

          {onOpenCanonicalExperiment && (
            <button
              onClick={() => onOpenCanonicalExperiment(activeMeta.canonicalExpId)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5 shrink-0"
            >
              <Zap className="w-3.5 h-3.5 text-sky-600" />
              <span>{activeMeta.canonicalExpLabelVi}</span>
            </button>
          )}
        </div>

        {/* Quick Switcher across the 5 AC Problem Modules */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
          {AC_PROBLEM_MODULE_TABS.map(item => {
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
                    <span className="text-emerald-300 text-[10px]">Đang chọn</span>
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
              subtitleVi: 'Sơ đồ mạch, Giản đồ & Đồ thị đồng bộ',
              icon: Sliders,
            },
            {
              id: 'variations' as const,
              titleVi: '2. Biến thể Bài toán',
              subtitleVi: 'Problem Variations & Nạp kịch bản',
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
              titleVi: '4. Hướng dẫn Giải 8 Bước',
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
          TAB 1: INTERACTIVE SIMULATION FOR EACH OF THE 5 AC MODULES
         ===================================================================== */}
      {activeTab === 'simulation' && (
        <>
          {/* -----------------------------------------------------------------
              MODULE 1: SERIES RLC CIRCUIT (problem_g12_series_rlc_circuit)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_series_rlc_circuit' && (
            <div className="space-y-6">
              {/* Quick Preset Bar */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
                <div className="text-sm font-extrabold text-slate-900">
                  5 Chế độ Đặc trưng Mạch RLC mắc nối tiếp (Nhấn để nạp thông số)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
                  {[
                    {
                      id: 'rlc_inductive_standard' as const,
                      title: '1. Mạch có tính Cảm kháng (X_L > X_C)',
                      desc: 'u sớm pha hơn i (φ > 0, U_L > U_C)',
                    },
                    {
                      id: 'rlc_capacitive_dominant' as const,
                      title: '2. Mạch có tính Dung kháng (X_L < X_C)',
                      desc: 'u trễ pha hơn i (φ < 0, U_C > U_L)',
                    },
                    {
                      id: 'rlc_resonance_matched' as const,
                      title: '3. Cộng hưởng điện (X_L = X_C)',
                      desc: 'Z = R cực tiểu, φ = 0°, u và i cùng pha',
                    },
                    {
                      id: 'rlc_pure_resistive' as const,
                      title: '4. Mạch thuần Điện trở R (L = 0, C nối tắt)',
                      desc: 'X_L = X_C = 0, cos φ = 1, P = U²/R',
                    },
                    {
                      id: 'rlc_high_q_overvoltage' as const,
                      title: '5. Quá áp cộng hưởng Q cao (U_L = U_C > U)',
                      desc: 'R nhỏ (20 Ω), X_L = X_C = 150 Ω → U_L = 900 V > U',
                    },
                  ].map(sc => {
                    const isCurr = rlcScenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        onClick={() => handleSelectRlcScenario(sc.id)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                          isCurr
                            ? 'bg-sky-950 text-white border-sky-700'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-white'
                        }`}
                      >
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

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: Circuit Schematic + Fresnel Phasor Diagram SVG */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Sơ đồ Mạch RLC Nối tiếp & Giản đồ Vectơ Quay Fresnel Đồng bộ
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Quy ước pha: $u(t) = U_0\\cos(\\omega t)$, $i(t) = I_0\\cos(\\omega t - \\varphi)$ với $\\tan\\varphi = \\frac{X_L - X_C}{R} = ${rlcOutput.tanPhi.toFixed(3)} \\implies \\varphi = ${rlcOutput.phaseDeg.toFixed(1)}^\\circ$`}
                        />
                      </p>
                    </div>
                  </div>

                  {/* SVG Canvas: Top = Series RLC Schematic, Bottom = Fresnel Phasor Diagram */}
                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-3">
                    {(() => {
                      const svgW = 680;
                      const svgH = 380;
                      const phasorCx = 460;
                      const phasorCy = 245;
                      const maxV = Math.max(
                        rlcOutput.rmsVoltageV,
                        rlcOutput.rmsVoltageResistorV,
                        rlcOutput.rmsVoltageInductorV,
                        rlcOutput.rmsVoltageCapacitorV,
                        10
                      );
                      const scalePxPerV = 105 / maxV;
                      const urPx = rlcOutput.rmsVoltageResistorV * scalePxPerV;
                      const ulPx = rlcOutput.rmsVoltageInductorV * scalePxPerV;
                      const ucPx = rlcOutput.rmsVoltageCapacitorV * scalePxPerV;
                      const uNetYPx =
                        (rlcOutput.rmsVoltageInductorV -
                          rlcOutput.rmsVoltageCapacitorV) *
                        scalePxPerV;

                      return (
                        <svg
                          viewBox={`0 0 ${svgW} ${svgH}`}
                          className="w-full h-auto select-none"
                        >
                          <defs>
                            <marker
                              id="rlc-arr-ur"
                              markerWidth="7"
                              markerHeight="7"
                              refX="5"
                              refY="3.5"
                              orient="auto"
                            >
                              <path d="M0,0 L7,3.5 L0,7 Z" fill="#38bdf8" />
                            </marker>
                            <marker
                              id="rlc-arr-ul"
                              markerWidth="7"
                              markerHeight="7"
                              refX="5"
                              refY="3.5"
                              orient="auto"
                            >
                              <path d="M0,0 L7,3.5 L0,7 Z" fill="#f59e0b" />
                            </marker>
                            <marker
                              id="rlc-arr-uc"
                              markerWidth="7"
                              markerHeight="7"
                              refX="5"
                              refY="3.5"
                              orient="auto"
                            >
                              <path d="M0,0 L7,3.5 L0,7 Z" fill="#a855f7" />
                            </marker>
                            <marker
                              id="rlc-arr-u"
                              markerWidth="8"
                              markerHeight="8"
                              refX="6"
                              refY="4"
                              orient="auto"
                            >
                              <path d="M0,0 L8,4 L0,8 Z" fill="#34d399" />
                            </marker>
                          </defs>

                          {/* TOP SECTION: SERIES RLC CIRCUIT SCHEMATIC */}
                          <rect
                            x={20}
                            y={14}
                            width={640}
                            height={105}
                            rx={10}
                            fill="#0f172a"
                            stroke="#1e293b"
                          />
                          {/* Top wire with R, L, C */}
                          <line
                            x1={70}
                            y1={46}
                            x2={145}
                            y2={46}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          {/* Resistor R */}
                          <rect
                            x={145}
                            y={34}
                            width={80}
                            height={24}
                            rx={4}
                            fill="#0284c7"
                            stroke="#38bdf8"
                            strokeWidth="2"
                          />
                          <text
                            x={185}
                            y={50}
                            fill="#ffffff"
                            fontSize="11"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            R = {rlcOutput.resistanceOhms} Ω
                          </text>
                          <text
                            x={185}
                            y={27}
                            fill="#38bdf8"
                            fontSize="10"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            U_R = {rlcOutput.rmsVoltageResistorV.toFixed(1)} V
                          </text>

                          <line
                            x1={225}
                            y1={46}
                            x2={285}
                            y2={46}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          {/* Inductor L */}
                          <path
                            d="M285,46 Q297,22 310,46 Q322,22 335,46 Q347,22 360,46 Q372,22 385,46"
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="2.5"
                          />
                          <text
                            x={335}
                            y={64}
                            fill="#fcd34d"
                            fontSize="11"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            X_L = {rlcOutput.inductiveReactanceOhms.toFixed(1)} Ω
                          </text>
                          <text
                            x={335}
                            y={25}
                            fill="#f59e0b"
                            fontSize="10"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            U_L = {rlcOutput.rmsVoltageInductorV.toFixed(1)} V
                          </text>

                          <line
                            x1={385}
                            y1={46}
                            x2={465}
                            y2={46}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          {/* Capacitor C */}
                          <line
                            x1={465}
                            y1={30}
                            x2={465}
                            y2={62}
                            stroke="#a855f7"
                            strokeWidth="3"
                          />
                          <line
                            x1={481}
                            y1={30}
                            x2={481}
                            y2={62}
                            stroke="#a855f7"
                            strokeWidth="3"
                          />
                          <text
                            x={473}
                            y={78}
                            fill="#d8b4fe"
                            fontSize="11"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            X_C = {rlcOutput.capacitiveReactanceOhms.toFixed(1)} Ω
                          </text>
                          <text
                            x={473}
                            y={24}
                            fill="#c084fc"
                            fontSize="10"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            U_C = {rlcOutput.rmsVoltageCapacitorV.toFixed(1)} V
                          </text>

                          <line
                            x1={481}
                            y1={46}
                            x2={590}
                            y2={46}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          {/* Return loop and AC Source */}
                          <line
                            x1={70}
                            y1={46}
                            x2={70}
                            y2={98}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          <line
                            x1={590}
                            y1={46}
                            x2={590}
                            y2={98}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          <line
                            x1={70}
                            y1={98}
                            x2={305}
                            y2={98}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          <line
                            x1={355}
                            y1={98}
                            x2={590}
                            y2={98}
                            stroke="#94a3b8"
                            strokeWidth="2"
                          />
                          <circle
                            cx={330}
                            cy={98}
                            r={16}
                            fill="#064e3b"
                            stroke="#34d399"
                            strokeWidth="2"
                          />
                          <text
                            x={330}
                            y={102}
                            fill="#34d399"
                            fontSize="13"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            ~
                          </text>
                          <text
                            x={455}
                            y={112}
                            fill="#34d399"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            Nguồn U = {rlcOutput.rmsVoltageV.toFixed(0)} V • f ={' '}
                            {rlcOutput.frequencyHz.toFixed(0)} Hz • I ={' '}
                            {rlcOutput.rmsCurrentAmps.toFixed(2)} A
                          </text>

                          {/* BOTTOM LEFT: INSTANTANEOUS VALUES SUMMARY BOX */}
                          <rect
                            x={20}
                            y={132}
                            width={270}
                            height={232}
                            rx={10}
                            fill="#0f172a"
                            stroke="#1e293b"
                          />
                          <text
                            x={34}
                            y={156}
                            fill="#f8fafc"
                            fontSize="12"
                            fontWeight="bold"
                          >
                            Trạng thái Tức thời & Kiểm chứng Fresnel
                          </text>
                          <text x={34} y={180} fill="#94a3b8" fontSize="11">
                            Thời điểm t = {rlcOutput.evaluatedPoint.timeMs.toFixed(2)} ms
                          </text>
                          <text x={34} y={200} fill="#34d399" fontSize="11" fontWeight="bold">
                            u(t) = {rlcOutput.evaluatedPoint.uSourceV.toFixed(1)} V
                          </text>
                          <text x={34} y={220} fill="#38bdf8" fontSize="11" fontWeight="bold">
                            i(t) = {rlcOutput.evaluatedPoint.iCircuitAmps.toFixed(2)} A
                          </text>
                          <text x={34} y={244} fill="#cbd5e1" fontSize="11">
                            u_R(t) = {rlcOutput.evaluatedPoint.uResistorV.toFixed(1)} V
                          </text>
                          <text x={34} y={264} fill="#fcd34d" fontSize="11">
                            u_L(t) = {rlcOutput.evaluatedPoint.uInductorV.toFixed(1)} V
                          </text>
                          <text x={34} y={284} fill="#d8b4fe" fontSize="11">
                            u_C(t) = {rlcOutput.evaluatedPoint.uCapacitorV.toFixed(1)} V
                          </text>
                          <text x={34} y={312} fill="#34d399" fontSize="11" fontWeight="bold">
                            √(U_R² + (U_L - U_C)²) = {rlcOutput.phasorVoltageSumV.toFixed(2)} V
                          </text>
                          <text x={34} y={332} fill="#94a3b8" fontSize="10">
                            Sai số vectơ Fresnel:{' '}
                            {rlcOutput.phasorVoltageResidualV.toExponential(1)} V
                          </text>
                          <text x={34} y={352} fill="#f43f5e" fontSize="11" fontWeight="bold">
                            Góc lệch pha φ = {rlcOutput.phaseDeg.toFixed(2)}° (
                            {rlcOutput.regime === 'inductive'
                              ? 'Cảm kháng'
                              : rlcOutput.regime === 'capacitive'
                                ? 'Dung kháng'
                                : 'Cộng hưởng'}
                            )
                          </text>

                          {/* BOTTOM RIGHT: SYNCHRONIZED FRESNEL PHASOR DIAGRAM */}
                          <rect
                            x={304}
                            y={132}
                            width={356}
                            height={232}
                            rx={10}
                            fill="#0f172a"
                            stroke="#1e293b"
                          />
                          <text
                            x={318}
                            y={154}
                            fill="#f8fafc"
                            fontSize="12"
                            fontWeight="bold"
                          >
                            Giản đồ Vectơ Fresnel (Trục chuẩn I nằm ngang)
                          </text>

                          {/* Reference axes */}
                          <line
                            x1={phasorCx - 125}
                            y1={phasorCy}
                            x2={phasorCx + 155}
                            y2={phasorCy}
                            stroke="#334155"
                            strokeDasharray="4 4"
                          />
                          <line
                            x1={phasorCx}
                            y1={phasorCy - 105}
                            x2={phasorCx}
                            y2={phasorCy + 105}
                            stroke="#334155"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={phasorCx + 135}
                            y={phasorCy + 15}
                            fill="#94a3b8"
                            fontSize="10"
                            fontWeight="bold"
                          >
                            Trục dòng I →
                          </text>

                          {/* U_R vector along +x */}
                          {urPx > 2 && (
                            <line
                              x1={phasorCx}
                              y1={phasorCy}
                              x2={phasorCx + urPx}
                              y2={phasorCy}
                              stroke="#38bdf8"
                              strokeWidth="3"
                              markerEnd="url(#rlc-arr-ur)"
                            />
                          )}
                          {/* U_L vector along -y (upward in SVG = +90 deg) */}
                          {ulPx > 2 && (
                            <line
                              x1={phasorCx}
                              y1={phasorCy}
                              x2={phasorCx}
                              y2={phasorCy - ulPx}
                              stroke="#f59e0b"
                              strokeWidth="2.5"
                              markerEnd="url(#rlc-arr-ul)"
                            />
                          )}
                          {/* U_C vector along +y (downward in SVG = -90 deg) */}
                          {ucPx > 2 && (
                            <line
                              x1={phasorCx}
                              y1={phasorCy}
                              x2={phasorCx}
                              y2={phasorCy + ucPx}
                              stroke="#a855f7"
                              strokeWidth="2.5"
                              markerEnd="url(#rlc-arr-uc)"
                            />
                          )}

                          {/* Parallelogram projection dashed lines */}
                          <line
                            x1={phasorCx + urPx}
                            y1={phasorCy}
                            x2={phasorCx + urPx}
                            y2={phasorCy - uNetYPx}
                            stroke="#475569"
                            strokeDasharray="3 3"
                          />
                          <line
                            x1={phasorCx}
                            y1={phasorCy - uNetYPx}
                            x2={phasorCx + urPx}
                            y2={phasorCy - uNetYPx}
                            stroke="#475569"
                            strokeDasharray="3 3"
                          />

                          {/* Total Voltage Vector U */}
                          <line
                            x1={phasorCx}
                            y1={phasorCy}
                            x2={phasorCx + urPx}
                            y2={phasorCy - uNetYPx}
                            stroke="#34d399"
                            strokeWidth="3"
                            markerEnd="url(#rlc-arr-u)"
                          />

                          {/* Labels on Phasor */}
                          <text
                            x={phasorCx + urPx / 2}
                            y={phasorCy + 16}
                            fill="#38bdf8"
                            fontSize="10"
                            fontWeight="bold"
                          >
                            U_R
                          </text>
                          {ulPx > 8 && (
                            <text
                              x={phasorCx - 26}
                              y={phasorCy - ulPx + 6}
                              fill="#f59e0b"
                              fontSize="10"
                              fontWeight="bold"
                            >
                              U_L
                            </text>
                          )}
                          {ucPx > 8 && (
                            <text
                              x={phasorCx - 26}
                              y={phasorCy + ucPx}
                              fill="#c084fc"
                              fontSize="10"
                              fontWeight="bold"
                            >
                              U_C
                            </text>
                          )}
                          <text
                            x={phasorCx + urPx + 8}
                            y={phasorCy - uNetYPx}
                            fill="#34d399"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            U ({rlcOutput.rmsVoltageV.toFixed(0)}V)
                          </text>
                        </svg>
                      );
                    })()}
                  </div>

                  {/* Playback & Time Scale Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          if (rlcProgress >= 1.0) setRlcProgress(0);
                          setRlcPlaying(p => !p);
                        }}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {rlcPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{rlcPlaying ? 'Tạm dừng' : 'Chạy sóng tức thời'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setRlcPlaying(false);
                          setRlcProgress(p => Math.min(1, p + 0.05));
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước tiến</span>
                      </button>
                      <button
                        onClick={() => {
                          setRlcPlaying(false);
                          setRlcProgress(0);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Đặt lại (t = 0)</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-600">Tốc độ mô phỏng:</span>
                      {[0.5, 1.0, 2.0].map(spd => (
                        <button
                          key={spd}
                          onClick={() => setRlcTimeScale(spd)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                            rlcTimeScale === spd
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right 5 cols: Parameter Controls & Calculated RMS / Peak Readouts */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Thông số Mạch RLC & Đại lượng Hiệu dụng / Cực đại
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện trở R ({rlcResistanceOhms} Ω)
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={200}
                        step={5}
                        value={rlcResistanceOhms}
                        onChange={e => setRlcResistanceOhms(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Độ tự cảm L ({rlcInductanceH.toFixed(3)} H)
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={1.0}
                        step={0.02}
                        value={rlcInductanceH}
                        onChange={e => setRlcInductanceH(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện dung C ({rlcBypassCapacitor ? 'Nối tắt (X_C=0)' : `${rlcCapacitanceMicroF.toFixed(1)} μF`})
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={120}
                        step={2}
                        disabled={rlcBypassCapacitor}
                        value={rlcCapacitanceMicroF}
                        onChange={e => setRlcCapacitanceMicroF(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện áp hiệu dụng U ({rlcRmsVoltageV} V)
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={400}
                        step={10}
                        value={rlcRmsVoltageV}
                        onChange={e => setRlcRmsVoltageV(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Tần số dòng điện f ({rlcFrequencyHz} Hz • ω ={' '}
                        {rlcOutput.angularFrequencyRadPerSec.toFixed(1)} rad/s)
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={120}
                        step={2}
                        value={rlcFrequencyHz}
                        onChange={e => setRlcFrequencyHz(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Pha ban đầu điện áp φ_u ({rlcVoltagePhaseDeg}°)
                      </span>
                      <input
                        type="range"
                        min={-90}
                        max={90}
                        step={15}
                        value={rlcVoltagePhaseDeg}
                        onChange={e => setRlcVoltagePhaseDeg(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <div className="sm:col-span-2 flex items-center justify-between pt-1">
                      <span className="font-bold text-slate-700">
                        Chế độ tụ điện C trong mạch:
                      </span>
                      <button
                        onClick={() => setRlcBypassCapacitor(b => !b)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          rlcBypassCapacitor
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {rlcBypassCapacitor
                          ? 'Đang nối tắt tụ C (X_C = 0 Ω)'
                          : 'Đang mắc tụ C nối tiếp'}
                      </button>
                    </div>
                  </div>

                  {/* Readouts Grid */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Cảm kháng X_L & Dung kháng X_C</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        X_L = {rlcOutput.inductiveReactanceOhms.toFixed(1)} Ω • X_C ={' '}
                        {rlcOutput.capacitiveReactanceOhms.toFixed(1)} Ω
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Tổng trở Z = √(R² + (X_L - X_C)²)</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        Z = {rlcOutput.impedanceOhms.toFixed(2)} Ω
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Dòng hiệu dụng I & Cực đại I_max</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        I = {rlcOutput.rmsCurrentAmps.toFixed(2)} A • I_max ={' '}
                        {rlcOutput.peakCurrentAmps.toFixed(2)} A
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Điện áp nguồn U & Cực đại U_max</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        U = {rlcOutput.rmsVoltageV.toFixed(1)} V • U_max ={' '}
                        {rlcOutput.peakVoltageV.toFixed(1)} V
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Độ lệch pha φ (u so với i)</div>
                      <div className="font-mono font-extrabold text-rose-700">
                        φ = {rlcOutput.phaseDeg.toFixed(2)}° (cos φ ={' '}
                        {rlcOutput.powerFactorCosPhi.toFixed(3)})
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Điện áp hiệu dụng U_R, U_L, U_C</div>
                      <div className="font-mono font-extrabold text-emerald-900">
                        {rlcOutput.rmsVoltageResistorV.toFixed(0)}V •{' '}
                        {rlcOutput.rmsVoltageInductorV.toFixed(0)}V •{' '}
                        {rlcOutput.rmsVoltageCapacitorV.toFixed(0)}V
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Synchronized Waveform Graphs */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Đồ thị Sóng Điện áp – Dòng điện Tức thời & Các Điện áp Thành phần
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      1. Điện áp nguồn u(t) [V] và Dòng điện tức thời i(t)×25 [A quy đổi]
                    </div>
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={rlcOutput.waveform.map(pt => ({
                            ...pt,
                            scaledCurrent: pt.iCircuitAmps * 25,
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="timeMs"
                            tickFormatter={(v: number) => `${v.toFixed(0)}ms`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <ReferenceLine
                            x={rlcOutput.evaluatedPoint.timeMs}
                            stroke="#0f172a"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="uSourceV"
                            name="u(t) [V]"
                            stroke="#16a34a"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="scaledCurrent"
                            name="25 × i(t) [A]"
                            stroke="#0284c7"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      2. Điện áp tức thời trên từng phần tử u_R(t), u_L(t), u_C(t) [V]
                    </div>
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={rlcOutput.waveform}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="timeMs"
                            tickFormatter={(v: number) => `${v.toFixed(0)}ms`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <ReferenceLine
                            x={rlcOutput.evaluatedPoint.timeMs}
                            stroke="#0f172a"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="uResistorV"
                            name="u_R(t) [V]"
                            stroke="#0284c7"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="uInductorV"
                            name="u_L(t) [V]"
                            stroke="#d97706"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="uCapacitorV"
                            name="u_C(t) [V]"
                            stroke="#9333ea"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      3. So sánh Điện trở – Cảm kháng – Dung kháng – Tổng trở (R, X_L, X_C, Z) [Ω]
                    </div>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            { name: 'R [Ω]', val: Number(rlcOutput.resistanceOhms.toFixed(1)) },
                            {
                              name: 'X_L [Ω]',
                              val: Number(rlcOutput.inductiveReactanceOhms.toFixed(1)),
                            },
                            {
                              name: 'X_C [Ω]',
                              val: Number(rlcOutput.capacitiveReactanceOhms.toFixed(1)),
                            },
                            { name: 'Z [Ω]', val: Number(rlcOutput.impedanceOhms.toFixed(1)) },
                          ]}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Bar
                            dataKey="val"
                            name="Giá trị [Ω]"
                            fill="#0284c7"
                            radius={[6, 6, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      4. So sánh Điện áp Hiệu dụng (U_R, U_L, U_C, U) vs. Cực đại (U_0R, U_0L, U_0C, U_0) [V]
                    </div>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            {
                              name: 'Trên R',
                              rms: Number(rlcOutput.rmsVoltageResistorV.toFixed(1)),
                              peak: Number(rlcOutput.peakVoltageResistorV.toFixed(1)),
                            },
                            {
                              name: 'Trên L',
                              rms: Number(rlcOutput.rmsVoltageInductorV.toFixed(1)),
                              peak: Number(rlcOutput.peakVoltageInductorV.toFixed(1)),
                            },
                            {
                              name: 'Trên C',
                              rms: Number(rlcOutput.rmsVoltageCapacitorV.toFixed(1)),
                              peak: Number(rlcOutput.peakVoltageCapacitorV.toFixed(1)),
                            },
                            {
                              name: 'Toàn mạch',
                              rms: Number(rlcOutput.rmsVoltageV.toFixed(1)),
                              peak: Number(rlcOutput.peakVoltageV.toFixed(1)),
                            },
                          ]}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <Bar
                            dataKey="rms"
                            name="Hiệu dụng U [V]"
                            fill="#0284c7"
                            radius={[4, 4, 0, 0]}
                            isAnimationActive={false}
                          />
                          <Bar
                            dataKey="peak"
                            name="Cực đại U₀ = U√2 [V]"
                            fill="#16a34a"
                            radius={[4, 4, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* -----------------------------------------------------------------
              MODULE 2: ELECTRICAL RESONANCE (problem_g12_electrical_resonance)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_electrical_resonance' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: Resonance Detector, Voltage Comparison & Instantaneous Waveform */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Khảo sát Cộng hưởng Điện & Phân bố Điện áp U_R, U_L, U_C
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Tần số cộng hưởng lý thuyết $f_0 = \\frac{1}{2\\pi\\sqrt{LC}} = ${resOutput.resonanceFrequencyHz.toFixed(2)}\\,\\text{Hz}$ ($\\omega_0 = ${resOutput.resonanceAngularFrequencyRadPerSec.toFixed(1)}\\,\\text{rad/s}$) • Hệ số phẩm chất $Q = \\frac{1}{R}\\sqrt{\\frac{L}{C}} = ${resOutput.qualityFactorQ.toFixed(2)}$`}
                        />
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                        resOutput.isAtResonance
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {resOutput.isAtResonance
                        ? '✓ ĐANG CỘNG HƯỞNG ĐIỆN (X_L = X_C, φ = 0°)'
                        : resOutput.frequencyRatioToResonance < 1
                          ? 'Miền dưới cộng hưởng (f < f₀ • Dung kháng)'
                          : 'Miền trên cộng hưởng (f > f₀ • Cảm kháng)'}
                    </span>
                  </div>

                  {/* Resonance Voltage Comparison Bar Diagram SVG */}
                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-4">
                    {(() => {
                      const c = resOutput.circuitAtCurrentFrequency;
                      const maxBarV = Math.max(
                        c.rmsVoltageV,
                        c.rmsVoltageResistorV,
                        c.rmsVoltageInductorV,
                        c.rmsVoltageCapacitorV,
                        resOutput.resonantVoltageInductorV,
                        50
                      );
                      const barScale = 190 / maxBarV;
                      const bars = [
                        { label: 'Nguồn U', val: c.rmsVoltageV, color: '#34d399' },
                        { label: 'Điện trở U_R', val: c.rmsVoltageResistorV, color: '#38bdf8' },
                        { label: 'Cuộn cảm U_L', val: c.rmsVoltageInductorV, color: '#f59e0b' },
                        { label: 'Tụ điện U_C', val: c.rmsVoltageCapacitorV, color: '#a855f7' },
                      ];

                      return (
                        <svg viewBox="0 0 640 250" className="w-full h-auto select-none">
                          <text
                            x={20}
                            y={24}
                            fill="#f8fafc"
                            fontSize="12"
                            fontWeight="bold"
                          >
                            So sánh Điện áp Hiệu dụng tại f = {c.frequencyHz.toFixed(1)} Hz vs. Điểm Cộng hưởng f₀ ={' '}
                            {resOutput.resonanceFrequencyHz.toFixed(1)} Hz
                          </text>

                          {bars.map((b, i) => {
                            const bx = 55 + i * 145;
                            const bh = Math.max(4, b.val * barScale);
                            const by = 215 - bh;
                            return (
                              <g key={b.label}>
                                <rect
                                  x={bx}
                                  y={by}
                                  width={75}
                                  height={bh}
                                  rx={6}
                                  fill={b.color}
                                />
                                <text
                                  x={bx + 37.5}
                                  y={by - 8}
                                  fill="#ffffff"
                                  fontSize="11"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  {b.val.toFixed(1)} V
                                </text>
                                <text
                                  x={bx + 37.5}
                                  y={234}
                                  fill="#cbd5e1"
                                  fontSize="11"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  {b.label}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      );
                    })()}
                  </div>

                  {/* Scientific Overvoltage Note */}
                  <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 leading-relaxed">
                    <span className="font-extrabold">Lưu ý khoa học quan trọng tại cộng hưởng: </span>
                    Khi <MathRenderer content="$f = f_0$" />, chỉ có{' '}
                    <MathRenderer content={`$U_R = I_{\\max}R = U = ${resOutput.resonantVoltageResistorV.toFixed(1)}\\,\\text{V}$`} />
                    . Trong khi đó điện áp hiệu dụng trên cuộn cảm và tụ điện bằng{' '}
                    <MathRenderer content={`$U_L = U_C = I_{\\max}X_L = Q \\cdot U = ${resOutput.resonantVoltageInductorV.toFixed(1)}\\,\\text{V}$`} />
                    {resOutput.exceedsSourceVoltageAtResonance
                      ? ' (LỚN HƠN điện áp nguồn U — hiện tượng quá áp cộng hưởng!), nhưng do hai vectơ U_L và U_C ngược pha 180° nên chúng tự triệt tiêu nhau hoàn toàn (U_LC = |U_L - U_C| = 0 V).'
                      : ' và hai vectơ U_L, U_C luôn ngược pha 180° nên triệt tiêu nhau hoàn toàn.'}
                  </div>
                  {/* Playback Controls for Resonance Waveforms */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          if (resProgress >= 1.0) setResProgress(0);
                          setResPlaying(p => !p);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {resPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{resPlaying ? 'Tạm dừng' : 'Chạy mô phỏng'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setResPlaying(false);
                          setResProgress(p => Math.min(1, p + 0.05));
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước tiến</span>
                      </button>
                      <button
                        onClick={() => {
                          setResPlaying(false);
                          setResProgress(0);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Đặt lại (t = 0)</span>
                      </button>
                    </div>
                    <span className="text-[11px] font-mono text-slate-600">
                      t = {resOutput.circuitAtCurrentFrequency.evaluatedPoint.timeMs.toFixed(2)} ms • u(t) ={' '}
                      {resOutput.circuitAtCurrentFrequency.evaluatedPoint.uSourceV.toFixed(1)} V • i(t) ={' '}
                      {resOutput.circuitAtCurrentFrequency.evaluatedPoint.iCircuitAmps.toFixed(2)} A
                    </span>
                  </div>
                </div>

                {/* Right 5 cols: Resonance Parameter Sliders */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Điều khiển Tần số & Thông số Cộng hưởng
                    </h3>
                    <button
                      onClick={() =>
                        setResFrequencyHz(
                          Number(resOutput.resonanceFrequencyHz.toFixed(2))
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Đặt đúng f = f₀ ({resOutput.resonanceFrequencyHz.toFixed(1)} Hz)
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện áp hiệu dụng nguồn U ({resVoltageV} V)
                      </span>
                      <input
                        type="range"
                        min={40}
                        max={300}
                        step={10}
                        value={resVoltageV}
                        onChange={e => setResVoltageV(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Tần số nguồn f ({resFrequencyHz.toFixed(1)} Hz • f/f₀ ={' '}
                        {resOutput.frequencyRatioToResonance.toFixed(2)})
                      </span>
                      <input
                        type="range"
                        min={15}
                        max={110}
                        step={0.5}
                        value={resFrequencyHz}
                        onChange={e => setResFrequencyHz(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện trở R ({resResistanceOhms} Ω — điều chỉnh độ nhọn cộng hưởng)
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={120}
                        step={5}
                        value={resResistanceOhms}
                        onChange={e => setResResistanceOhms(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Độ tự cảm L ({resInductanceH.toFixed(3)} H)
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={0.8}
                        step={0.02}
                        value={resInductanceH}
                        onChange={e => setResInductanceH(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện dung C ({resCapacitanceMicroF.toFixed(1)} μF)
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={80}
                        step={1}
                        value={resCapacitanceMicroF}
                        onChange={e => setResCapacitanceMicroF(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Tần số cộng hưởng f₀</div>
                      <div className="font-mono font-extrabold text-emerald-800">
                        f₀ = {resOutput.resonanceFrequencyHz.toFixed(2)} Hz
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Tổng trở cực tiểu Z_min = R</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        Z_min = {resOutput.minImpedanceAtResonanceOhms.toFixed(1)} Ω (Hiện tại:{' '}
                        {resOutput.circuitAtCurrentFrequency.impedanceOhms.toFixed(1)} Ω)
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Dòng cực đại I_max = U / R</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        I_max = {resOutput.maxRmsCurrentAtResonanceAmps.toFixed(2)} A (Hiện tại:{' '}
                        {resOutput.circuitAtCurrentFrequency.rmsCurrentAmps.toFixed(2)} A)
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Công suất cực đại P_max = U²/R</div>
                      <div className="font-mono font-extrabold text-amber-900">
                        P_max = {resOutput.maxActivePowerAtResonanceWatts.toFixed(0)} W
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Required Frequency Sweep Graphs with Resonance Marker f_0 */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  4 Đồ thị Quét Tần số Đặc trưng (Đường thẳng đứng nét đứt đánh dấu f₀ ={' '}
                  {resOutput.resonanceFrequencyHz.toFixed(2)} Hz)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Graph 1: I vs f */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      1. Đường cong cộng hưởng dòng điện I(f) [A] (So sánh độ nhọn theo R)
                    </div>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={resOutput.frequencySweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="frequencyHz"
                            type="number"
                            domain={['dataMin', 'dataMax']}
                            tickFormatter={(v: number) => `${v.toFixed(0)}Hz`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={48} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <ReferenceLine
                            x={resOutput.resonanceFrequencyHz}
                            stroke="#16a34a"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            label={{ value: 'f₀', fill: '#16a34a', fontSize: 11 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="rmsCurrentAmps"
                            name={`I(f) với R=${resResistanceOhms}Ω`}
                            stroke="#0284c7"
                            strokeWidth={2.5}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="rmsCurrentHighROhmsAmps"
                            name={`I(f) với 2R=${resResistanceOhms * 2}Ω`}
                            stroke="#94a3b8"
                            strokeWidth={1.6}
                            strokeDasharray="3 3"
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 2: Z vs f */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      2. Tổng trở Z(f) [Ω] theo tần số (Đạt cực tiểu Z_min = R tại f₀)
                    </div>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={resOutput.frequencySweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="frequencyHz"
                            type="number"
                            domain={['dataMin', 'dataMax']}
                            tickFormatter={(v: number) => `${v.toFixed(0)}Hz`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={48} />
                          <Tooltip />
                          <ReferenceLine
                            x={resOutput.resonanceFrequencyHz}
                            stroke="#16a34a"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            label={{ value: 'f₀', fill: '#16a34a', fontSize: 11 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="impedanceOhms"
                            name="Z(f) [Ω]"
                            stroke="#e11d48"
                            strokeWidth={2.5}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 3: X_L and X_C vs f */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      3. Cảm kháng X_L(f) và Dung kháng X_C(f) [Ω] (Giao nhau tại f₀)
                    </div>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={resOutput.frequencySweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="frequencyHz"
                            type="number"
                            domain={['dataMin', 'dataMax']}
                            tickFormatter={(v: number) => `${v.toFixed(0)}Hz`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={48} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <ReferenceLine
                            x={resOutput.resonanceFrequencyHz}
                            stroke="#16a34a"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            label={{ value: 'f₀', fill: '#16a34a', fontSize: 11 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="inductiveReactanceOhms"
                            name="X_L = 2πfL [Ω]"
                            stroke="#d97706"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="capacitiveReactanceOhms"
                            name="X_C = 1/(2πfC) [Ω]"
                            stroke="#9333ea"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 4: Phase angle phi vs f */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      4. Độ lệch pha φ(f) [độ] theo tần số (Đổi dấu qua 0° tại f₀)
                    </div>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={resOutput.frequencySweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="frequencyHz"
                            type="number"
                            domain={['dataMin', 'dataMax']}
                            tickFormatter={(v: number) => `${v.toFixed(0)}Hz`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis domain={[-90, 90]} tick={{ fontSize: 10 }} width={48} />
                          <Tooltip />
                          <ReferenceLine
                            x={resOutput.resonanceFrequencyHz}
                            stroke="#16a34a"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            label={{ value: 'f₀', fill: '#16a34a', fontSize: 11 }}
                          />
                          <ReferenceLine y={0} stroke="#64748b" strokeDasharray="3 3" />
                          <Line
                            type="monotone"
                            dataKey="phaseDeg"
                            name="φ(f) [°]"
                            stroke="#0d9488"
                            strokeWidth={2.5}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 5: Active Power P(f) vs f */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 md:col-span-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      5. Công suất tiêu thụ P(f) [W] theo tần số (Đạt cực đại P_max = U²/R ={' '}
                      {resOutput.maxActivePowerAtResonanceWatts.toFixed(0)} W tại f₀)
                    </div>
                    <div className="h-48 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={resOutput.frequencySweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="frequencyHz"
                            type="number"
                            domain={['dataMin', 'dataMax']}
                            tickFormatter={(v: number) => `${v.toFixed(0)}Hz`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <ReferenceLine
                            x={resOutput.resonanceFrequencyHz}
                            stroke="#16a34a"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            label={{ value: 'f₀ (P_max)', fill: '#16a34a', fontSize: 11 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="activePowerWatts"
                            name="P(f) [W]"
                            stroke="#16a34a"
                            strokeWidth={2.5}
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
              MODULE 3: AC POWER & POWER FACTOR (problem_g12_ac_power_power_factor)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_ac_power_power_factor' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: Power Triangle SVG & Parallel Capacitor Correction Schematic */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Tam giác Công suất (P • Q • S) & Sơ đồ Mắc Tụ Bù Song song
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Kiểm chứng hằng đẳng thức: $S = \\sqrt{P^2 + Q^2} = ${pwrOutput.apparentPowerVA.toFixed(1)}\\,\\text{VA}$ (Sai số: $${pwrOutput.powerTriangleResidualVA.toExponential(1)}\\,\\text{VA}$) • Quy ước dấu: $Q > 0$ (cảm kháng), $Q < 0$ (dung kháng)`}
                        />
                      </p>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-4">
                    {(() => {
                      const ox = 70;
                      const oy = 148;
                      const maxS = Math.max(pwrOutput.apparentPowerVA, 100);
                      const scale = 96 / maxS;
                      const pPx = Math.min(265, pwrOutput.activePowerWatts * scale);
                      const qInitPx = Math.max(
                        -102,
                        Math.min(102, pwrOutput.reactivePowerVar * scale)
                      );
                      const qCorrPx = Math.max(
                        -102,
                        Math.min(102, pwrOutput.correctedReactivePowerVar * scale)
                      );

                      return (
                        <svg viewBox="0 0 640 275" className="w-full h-auto select-none">
                          <text
                            x={24}
                            y={24}
                            fill="#f8fafc"
                            fontSize="12"
                            fontWeight="bold"
                          >
                            Tam giác Công suất Trước khi bù (Vàng) & Sau khi bù Tụ song song (Xanh lá)
                          </text>

                          {/* Horizontal Active Power P vector */}
                          <line
                            x1={ox}
                            y1={oy}
                            x2={ox + pPx}
                            y2={oy}
                            stroke="#38bdf8"
                            strokeWidth="3.5"
                          />
                          <text
                            x={ox + pPx / 2}
                            y={qInitPx >= 0 ? oy + 18 : oy - 10}
                            fill="#38bdf8"
                            fontSize="11"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            P = {pwrOutput.activePowerWatts.toFixed(0)} W
                          </text>

                          {/* Initial Reactive Power Q1 */}
                          <line
                            x1={ox + pPx}
                            y1={oy}
                            x2={ox + pPx}
                            y2={oy - qInitPx}
                            stroke="#f59e0b"
                            strokeWidth="3"
                            strokeDasharray="4 3"
                          />
                          {/* Initial Apparent Power S1 */}
                          <line
                            x1={ox}
                            y1={oy}
                            x2={ox + pPx}
                            y2={oy - qInitPx}
                            stroke="#f59e0b"
                            strokeWidth="2.5"
                          />
                          <text
                            x={ox + pPx + 8}
                            y={oy - qInitPx / 2 + 4}
                            fill="#fbbf24"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            Q₁ = {pwrOutput.reactivePowerVar >= 0 ? '+' : ''}
                            {pwrOutput.reactivePowerVar.toFixed(0)} var
                          </text>
                          <text
                            x={Math.max(24, ox + pPx / 2 - 30)}
                            y={
                              qInitPx >= 0
                                ? Math.max(42, oy - qInitPx / 2 - 8)
                                : Math.min(258, oy - qInitPx / 2 + 16)
                            }
                            fill="#fbbf24"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            S₁ = {pwrOutput.apparentPowerVA.toFixed(0)} VA (cos φ₁ ={' '}
                            {pwrOutput.initialPowerFactorCosPhi.toFixed(2)})
                          </text>

                          {/* Corrected Q2 and S2 when feasible */}
                          {pwrOutput.isCompensationFeasible && (
                            <>
                              <line
                                x1={ox + pPx}
                                y1={oy}
                                x2={ox + pPx}
                                y2={oy - qCorrPx}
                                stroke="#34d399"
                                strokeWidth="3"
                              />
                              <line
                                x1={ox}
                                y1={oy}
                                x2={ox + pPx}
                                y2={oy - qCorrPx}
                                stroke="#34d399"
                                strokeWidth="3"
                              />
                              <text
                                x={ox + pPx / 2 + 6}
                                y={oy - qCorrPx / 2 + 12}
                                fill="#34d399"
                                fontSize="11"
                                fontWeight="bold"
                              >
                                S₂ = {pwrOutput.correctedApparentPowerVA.toFixed(0)} VA (cos φ₂ ={' '}
                                {pwrOutput.correctedPowerFactorCosPhi.toFixed(2)})
                              </text>
                            </>
                          )}

                          {/* Right box: Parallel Capacitor Compensation Assumptions */}
                          <rect
                            x={395}
                            y={42}
                            width={225}
                            height={205}
                            rx={10}
                            fill="#0f172a"
                            stroke="#1e293b"
                          />
                          <text
                            x={408}
                            y={64}
                            fill="#38bdf8"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            Bù Công suất Phản kháng (Song song)
                          </text>
                          <text x={408} y={86} fill="#cbd5e1" fontSize="10">
                            • Điện áp nguồn U = {pwrOutput.rmsVoltageV} V cố định
                          </text>
                          <text x={408} y={104} fill="#cbd5e1" fontSize="10">
                            • P_tải = {pwrOutput.activePowerWatts.toFixed(1)} W giữ nguyên
                          </text>
                          <text x={408} y={126} fill="#fbbf24" fontSize="11" fontWeight="bold">
                            Dòng trước bù: I₁ = {pwrOutput.initialRmsCurrentAmps.toFixed(2)} A
                          </text>
                          <text x={408} y={146} fill="#34d399" fontSize="11" fontWeight="bold">
                            Dòng sau bù: I₂ = {pwrOutput.correctedLineRmsCurrentAmps.toFixed(2)} A
                          </text>
                          <text x={408} y={170} fill="#f8fafc" fontSize="11" fontWeight="bold">
                            Q_c = {pwrOutput.requiredCompensationReactivePowerVar.toFixed(1)} var
                          </text>
                          <text x={408} y={192} fill="#34d399" fontSize="12" fontWeight="bold">
                            C_bù ={' '}
                            {pwrOutput.requiredParallelCapacitanceMicroFarads !== null
                              ? `${pwrOutput.requiredParallelCapacitanceMicroFarads.toFixed(2)} μF`
                              : 'Không cần / K.khả thi'}
                          </text>
                          <text x={408} y={216} fill="#94a3b8" fontSize="10">
                            Giảm dòng đường dây: -{pwrOutput.currentReductionPercent.toFixed(1)}%
                          </text>
                        </svg>
                      );
                    })()}
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                    <span className="font-bold text-slate-900">Trạng thái bù tụ song song: </span>
                    {pwrOutput.compensationStatusMessageVi}
                  </div>
                </div>

                {/* Right 5 cols: Controls & Before/After Comparison */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Thông số Tải Xoay chiều & Mục tiêu Bù Hệ số Công suất
                  </h3>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setPwrResistanceOhms(60);
                        setPwrInductanceH(0.25465);
                        setPwrBypassSeriesC(true);
                        setPwrTargetCosPhi(0.95);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Tải Cảm kháng (Q &gt; 0)
                    </button>
                    <button
                      onClick={() => {
                        setPwrResistanceOhms(80);
                        setPwrInductanceH(0);
                        setPwrBypassSeriesC(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Tải Thuần trở (Q = 0, cos φ = 1)
                    </button>
                    <button
                      onClick={() => {
                        setPwrResistanceOhms(60);
                        setPwrInductanceH(0);
                        setPwrBypassSeriesC(false);
                        setPwrCapacitanceMicroF(39.79); // X_C ≈ 80 Ω
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Tải Dung kháng (Q &lt; 0)
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện áp hiệu dụng U ({pwrVoltageV} V)
                      </span>
                      <input
                        type="range"
                        min={100}
                        max={380}
                        step={10}
                        value={pwrVoltageV}
                        onChange={e => setPwrVoltageV(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện trở tải R ({pwrResistanceOhms} Ω)
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={150}
                        step={5}
                        value={pwrResistanceOhms}
                        onChange={e => setPwrResistanceOhms(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Tần số dòng điện f ({pwrFrequencyHz} Hz)
                      </span>
                      <input
                        type="range"
                        min={25}
                        max={100}
                        step={5}
                        value={pwrFrequencyHz}
                        onChange={e => setPwrFrequencyHz(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Độ tự cảm tải L ({pwrInductanceH.toFixed(3)} H → X_L ={' '}
                        {pwrOutput.inductiveReactanceOhms.toFixed(1)} Ω)
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={0.6}
                        step={0.02}
                        value={pwrInductanceH}
                        onChange={e => setPwrInductanceH(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Tụ điện nối tiếp trong tải C (
                        {pwrBypassSeriesC
                          ? 'Đang nối tắt (X_C = 0 Ω)'
                          : `${pwrCapacitanceMicroF.toFixed(1)} μF → X_C = ${pwrOutput.capacitiveReactanceOhms.toFixed(1)} Ω`}
                        )
                      </span>
                      <input
                        type="range"
                        min={15}
                        max={120}
                        step={1}
                        disabled={pwrBypassSeriesC}
                        value={pwrCapacitanceMicroF || 40}
                        onChange={e => {
                          setPwrBypassSeriesC(false);
                          setPwrCapacitanceMicroF(Number(e.target.value));
                        }}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-bold text-slate-700">
                        Hệ số công suất mục tiêu sau bù cos φ_target ({pwrTargetCosPhi.toFixed(2)})
                      </span>
                      <input
                        type="range"
                        min={0.75}
                        max={1.0}
                        step={0.01}
                        value={pwrTargetCosPhi}
                        onChange={e => setPwrTargetCosPhi(Number(e.target.value))}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Công suất tác dụng P</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        P = {pwrOutput.activePowerWatts.toFixed(1)} W
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Công suất phản kháng Q (có dấu)</div>
                      <div className="font-mono font-extrabold text-amber-900">
                        Q = {pwrOutput.reactivePowerVar >= 0 ? '+' : ''}
                        {pwrOutput.reactivePowerVar.toFixed(1)} var
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Công suất biểu kiến S = UI</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        S = {pwrOutput.apparentPowerVA.toFixed(1)} VA
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Điện dung tụ bù song song C</div>
                      <div className="font-mono font-extrabold text-emerald-800">
                        {pwrOutput.requiredParallelCapacitanceMicroFarads !== null
                          ? `${pwrOutput.requiredParallelCapacitanceMicroFarads.toFixed(2)} μF`
                          : 'Không bù (0 μF)'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Required Graphs for AC Power & Power Factor */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  4 Đồ thị Phân tích Công suất & Hiệu quả Bù Hệ số Công suất
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      1. Công suất tác dụng P(φ) [W] theo góc lệch pha φ
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={pwrOutput.phaseAngleSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="phaseDeg" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <ReferenceLine
                            x={pwrOutput.initialPhaseDeg}
                            stroke="#d97706"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="activePowerWatts"
                            name="P(φ) [W]"
                            stroke="#0284c7"
                            strokeWidth={2.4}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      2. Hệ số công suất cos φ theo góc lệch pha φ [độ]
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={pwrOutput.phaseAngleSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="phaseDeg" tick={{ fontSize: 10 }} />
                          <YAxis domain={[0, 1]} tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="powerFactorCosPhi"
                            name="cos(φ)"
                            stroke="#16a34a"
                            strokeWidth={2.4}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      3. So sánh Cường độ dòng điện Trước và Sau khi bù [A]
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            {
                              stage: 'Trước khi bù',
                              currentAmps: Number(pwrOutput.initialRmsCurrentAmps.toFixed(3)),
                            },
                            {
                              stage: 'Sau khi bù tụ',
                              currentAmps: Number(
                                pwrOutput.correctedLineRmsCurrentAmps.toFixed(3)
                              ),
                            },
                          ]}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Bar
                            dataKey="currentAmps"
                            name="Dòng hiệu dụng I [A]"
                            fill="#0284c7"
                            radius={[6, 6, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      4. Các thành phần Tam giác Công suất (P, |Q|, S) Trước & Sau bù
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={[
                            {
                              metric: 'P [W]',
                              before: Math.round(pwrOutput.activePowerWatts),
                              after: Math.round(pwrOutput.activePowerWatts),
                            },
                            {
                              metric: '|Q| [var]',
                              before: Math.round(Math.abs(pwrOutput.reactivePowerVar)),
                              after: Math.round(Math.abs(pwrOutput.correctedReactivePowerVar)),
                            },
                            {
                              metric: 'S [VA]',
                              before: Math.round(pwrOutput.apparentPowerVA),
                              after: Math.round(pwrOutput.correctedApparentPowerVA),
                            },
                          ]}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <Bar
                            dataKey="before"
                            name="Trước bù"
                            fill="#f59e0b"
                            radius={[4, 4, 0, 0]}
                            isAnimationActive={false}
                          />
                          <Bar
                            dataKey="after"
                            name="Sau bù"
                            fill="#16a34a"
                            radius={[4, 4, 0, 0]}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* -----------------------------------------------------------------
              MODULE 4: TRANSFORMER & POWER TRANSMISSION
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_transformer_power_transmission' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: Transformer Core + High-Voltage Transmission Line SVG */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Sơ đồ Lõi Thép Máy Biến Áp & Đường dây Truyền tải Điện năng Đi xa
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Tỉ số biến áp $k = \\frac{N_2}{N_1} = ${txOutput.turnsRatioN2OverN1.toFixed(2)}$ (${
                            txOutput.transformerMode === 'step_up'
                              ? 'Máy tăng áp'
                              : txOutput.transformerMode === 'step_down'
                                ? 'Máy hạ áp'
                                : 'Biến áp cách ly 1:1'
                          }) • Điện áp hiệu dụng đầu đường dây truyền tải: $U_{\\text{tx}} = ${txOutput.transmissionRmsVoltageKv.toFixed(1)}\\,\\text{kV}$`}
                        />
                      </p>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-4">
                    <svg viewBox="0 0 660 280" className="w-full h-auto select-none">
                      {/* LEFT: LAMINATED IRON CORE TRANSFORMER */}
                      <rect
                        x={40}
                        y={45}
                        width={200}
                        height={185}
                        rx={8}
                        fill="#1e293b"
                        stroke="#64748b"
                        strokeWidth="3"
                      />
                      <rect
                        x={78}
                        y={82}
                        width={124}
                        height={110}
                        rx={4}
                        fill="#020617"
                        stroke="#475569"
                        strokeWidth="2"
                      />
                      <text
                        x={140}
                        y={66}
                        fill="#cbd5e1"
                        fontSize="11"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        Lõi thép kỹ thuật điện (η = {txOutput.transformerEfficiencyPercent.toFixed(0)}%)
                      </text>

                      {/* Primary Coil N1 */}
                      <path
                        d="M35,95 L82,95 M35,115 L82,115 M35,135 L82,135 M35,155 L82,155 M35,175 L82,175"
                        stroke="#38bdf8"
                        strokeWidth="3.5"
                      />
                      <text x={42} y={248} fill="#38bdf8" fontSize="11" fontWeight="bold">
                        Sơ cấp: N₁ = {txOutput.primaryTurnsN1} vòng
                      </text>
                      <text x={42} y={265} fill="#93c5fd" fontSize="11">
                        U₁ = {txOutput.primaryRmsVoltageV.toFixed(0)} V • I₁ ={' '}
                        {txOutput.actualPrimaryRmsCurrentAmps.toFixed(2)} A
                      </text>

                      {/* Secondary Coil N2 */}
                      <path
                        d="M198,90 L245,90 M198,108 L245,108 M198,126 L245,126 M198,144 L245,144 M198,162 L245,162 M198,180 L245,180"
                        stroke="#f59e0b"
                        strokeWidth="3.5"
                      />
                      <text x={180} y={248} fill="#fbbf24" fontSize="11" fontWeight="bold">
                        Thứ cấp: N₂ = {txOutput.secondaryTurnsN2} vòng
                      </text>
                      <text x={180} y={265} fill="#fde68a" fontSize="11">
                        U₂ = {txOutput.secondaryRmsVoltageV.toFixed(0)} V • I₂ ={' '}
                        {txOutput.secondaryRmsCurrentAmps.toFixed(2)} A
                      </text>

                      {/* RIGHT: LONG-DISTANCE TRANSMISSION LINE */}
                      <rect
                        x={290}
                        y={45}
                        width={345}
                        height={185}
                        rx={10}
                        fill="#0f172a"
                        stroke="#1e293b"
                      />
                      <text x={306} y={70} fill="#f8fafc" fontSize="12" fontWeight="bold">
                        Đường dây Truyền tải Đi xa (U_tx là điện áp hiệu dụng đầu phát)
                      </text>
                      <line
                        x1={310}
                        y1={105}
                        x2={615}
                        y2={105}
                        stroke="#f43f5e"
                        strokeWidth="3"
                      />
                      <rect
                        x={420}
                        y={92}
                        width={90}
                        height={26}
                        rx={4}
                        fill="#881337"
                        stroke="#fb7185"
                        strokeWidth="2"
                      />
                      <text
                        x={465}
                        y={109}
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        R_dây = {txOutput.totalLineResistanceOhms} Ω
                      </text>

                      <text x={306} y={145} fill="#38bdf8" fontSize="11" fontWeight="bold">
                        • Công suất truyền P = {txOutput.transmittedActivePowerKw.toFixed(0)} kW (cos φ ={' '}
                        {txOutput.transmissionPowerFactorCosPhi.toFixed(2)})
                      </text>
                      <text x={306} y={166} fill="#fbbf24" fontSize="11" fontWeight="bold">
                        • Dòng điện trên dây I = P / (U·cos φ) ={' '}
                        {txOutput.lineRmsCurrentAmps.toFixed(2)} A
                      </text>
                      <text x={306} y={187} fill="#fb7185" fontSize="11" fontWeight="bold">
                        • Công suất hao phí P_loss = I²·R_line ={' '}
                        {txOutput.linePowerLossKw.toFixed(2)} kW
                      </text>
                      <text x={306} y={208} fill="#34d399" fontSize="11" fontWeight="bold">
                        • Hiệu suất truyền tải η = P / (P + P_loss) ={' '}
                        {txOutput.efficiencyPoverPplusPlossPercent.toFixed(2)}%
                      </text>
                    </svg>
                  </div>
                </div>

                {/* Right 5 cols: Transformer & Transmission Parameter Sliders */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Thông số Máy Biến Áp & Đường dây Truyền tải
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Số vòng sơ cấp N₁ ({txPrimaryN1} vòng)
                      </span>
                      <input
                        type="range"
                        min={100}
                        max={2000}
                        step={100}
                        value={txPrimaryN1}
                        onChange={e => setTxPrimaryN1(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Số vòng thứ cấp N₂ ({txSecondaryN2} vòng)
                      </span>
                      <input
                        type="range"
                        min={100}
                        max={4000}
                        step={100}
                        value={txSecondaryN2}
                        onChange={e => setTxSecondaryN2(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện áp sơ cấp U₁ ({txPrimaryVoltageV} V)
                      </span>
                      <input
                        type="range"
                        min={100}
                        max={500}
                        step={10}
                        value={txPrimaryVoltageV}
                        onChange={e => setTxPrimaryVoltageV(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện trở tải thứ cấp R_load ({txLoadResistanceOhms} Ω)
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={400}
                        step={10}
                        value={txLoadResistanceOhms}
                        onChange={e => setTxLoadResistanceOhms(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                  </div>

                  {/* Ideal vs Non-Ideal Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setTxIsIdeal(true)}
                        className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                          txIsIdeal
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        MBA Lý tưởng (η = 100%)
                      </button>
                      <button
                        onClick={() => setTxIsIdeal(false)}
                        className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                          !txIsIdeal
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        MBA Thực tế (η = {txEfficiencyPercent}%)
                      </button>
                    </div>
                    {!txIsIdeal && (
                      <input
                        type="range"
                        min={70}
                        max={99}
                        step={1}
                        value={txEfficiencyPercent}
                        onChange={e => setTxEfficiencyPercent(Number(e.target.value))}
                        className="w-32 accent-amber-600"
                      />
                    )}
                  </div>

                  {/* Transmission Line Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Công suất truyền P ({txPowerKw} kW)
                      </span>
                      <input
                        type="range"
                        min={200}
                        max={5000}
                        step={100}
                        value={txPowerKw}
                        onChange={e => setTxPowerKw(Number(e.target.value))}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện áp truyền tải U_tx ({txVoltageKv} kV)
                      </span>
                      <input
                        type="range"
                        min={6}
                        max={220}
                        step={2}
                        value={txVoltageKv}
                        onChange={e => setTxVoltageKv(Number(e.target.value))}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Tổng điện trở dây R_line ({txLineResistanceOhms} Ω)
                      </span>
                      <input
                        type="range"
                        min={2}
                        max={50}
                        step={1}
                        value={txLineResistanceOhms}
                        onChange={e => setTxLineResistanceOhms(Number(e.target.value))}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Hệ số công suất truyền tải cos φ ({txCosPhi.toFixed(2)})
                      </span>
                      <input
                        type="range"
                        min={0.7}
                        max={1.0}
                        step={0.05}
                        value={txCosPhi}
                        onChange={e => setTxCosPhi(Number(e.target.value))}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* 5 Required Graphs for Transformer & Power Transmission */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  5 Đồ thị Đặc tuyến Máy Biến Áp & Truyền tải Điện năng Đi xa
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      1. Điện áp thứ cấp U₂ [V] theo tỉ số vòng dây k = N₂/N₁
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={txOutput.ratioSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="turnsRatioK" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="secondaryVoltageV"
                            name="U₂ [V]"
                            stroke="#0284c7"
                            strokeWidth={2.3}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      2. Dòng điện I₁ và I₂ [A] theo tỉ số máy biến áp k = N₂/N₁
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={txOutput.ratioSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="turnsRatioK" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <Line
                            type="monotone"
                            dataKey="secondaryCurrentAmps"
                            name="I₂ [A]"
                            stroke="#d97706"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          <Line
                            type="monotone"
                            dataKey="primaryCurrentActualAmps"
                            name="I₁ thực tế [A]"
                            stroke="#9333ea"
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      3. Dòng điện đường dây I_line [A] theo điện áp truyền tải U [kV]
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={txOutput.transmissionVoltageSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="transmissionVoltageKv" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="lineCurrentAmps"
                            name="I_line [A]"
                            stroke="#0d9488"
                            strokeWidth={2.3}
                            dot={{ r: 2.5 }}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      4. Công suất hao phí P_loss [kW] theo điện áp truyền tải U [kV]
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={txOutput.transmissionVoltageSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="transmissionVoltageKv" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="powerLossKw"
                            name="P_loss [kW]"
                            stroke="#e11d48"
                            strokeWidth={2.4}
                            dot={{ r: 2.5 }}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 md:col-span-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      5. Hiệu suất truyền tải η = P / (P + P_loss) [%] theo điện áp truyền tải U [kV]
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={txOutput.transmissionVoltageSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="transmissionVoltageKv"
                            tickFormatter={(v: number) => `${v}kV`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="efficiencyFormulaPoverPplusPlossPercent"
                            name="Hiệu suất η [%]"
                            stroke="#16a34a"
                            strokeWidth={2.5}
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
              MODULE 5: AC GENERATOR (problem_g12_ac_generator)
             ----------------------------------------------------------------- */}
          {activeModuleId === 'problem_g12_ac_generator' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Left 7 cols: Rotating Coil Generator SVG */}
                <div className="xl:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Khung Dây Quay Đều trong Từ Trường Đều, Vành Khuyên & Chổi Quét
                      </h3>
                      <p className="text-xs text-slate-500">
                        <MathRenderer
                          content={`Tốc độ quay $n = ${genOutput.rotationalSpeedRpm.toFixed(0)}\\,\\text{rpm} \\iff f = \\frac{n}{60} = ${genOutput.electricalFrequencyHz.toFixed(1)}\\,\\text{Hz} \\iff \\omega = ${genOutput.angularVelocityRadPerSec.toFixed(1)}\\,\\text{rad/s}$ • Kiểm chứng Faraday $|e(t) - (-\\frac{d\\Phi}{dt})|_{\\max} = ${genOutput.maxFaradayLawNumericalErrorVolts.toExponential(2)}\\,\\text{V}$`}
                        />
                      </p>
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto bg-slate-950 rounded-xl border border-slate-800 p-4">
                    {(() => {
                      const cx = 240;
                      const cy = 145;
                      const halfW = 78;
                      const theta = genOutput.evaluatedPoint.angleRad;
                      const projX = halfW * Math.sin(theta);
                      const depthY = 28 * Math.cos(theta);
                      const normX = 48 * Math.cos(theta);
                      const normY = -48 * Math.sin(theta);

                      return (
                        <svg viewBox="0 0 650 295" className="w-full h-auto select-none">
                          {/* Magnetic Poles N and S */}
                          <rect
                            x={22}
                            y={50}
                            width={58}
                            height={190}
                            rx={8}
                            fill="#dc2626"
                          />
                          <text
                            x={51}
                            y={152}
                            fill="#ffffff"
                            fontSize="26"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            N
                          </text>

                          <rect
                            x={400}
                            y={50}
                            width={58}
                            height={190}
                            rx={8}
                            fill="#2563eb"
                          />
                          <text
                            x={429}
                            y={152}
                            fill="#ffffff"
                            fontSize="26"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            S
                          </text>

                          {/* Uniform Magnetic Field Lines B (from N to S) */}
                          {[78, 112, 145, 178, 212].map(ly => (
                            <line
                              key={ly}
                              x1={84}
                              y1={ly}
                              x2={396}
                              y2={ly}
                              stroke="#38bdf8"
                              strokeWidth="1.4"
                              strokeDasharray="6 4"
                              opacity={0.45}
                            />
                          ))}

                          {/* Rotation Axis */}
                          <line
                            x1={cx}
                            y1={28}
                            x2={cx}
                            y2={270}
                            stroke="#64748b"
                            strokeWidth="2"
                            strokeDasharray="4 4"
                          />

                          {/* Rotating Rectangular Coil */}
                          <polygon
                            points={`${cx - projX},${cy - 55 - depthY} ${cx + projX},${cy - 55 + depthY} ${cx + projX},${cy + 55 + depthY} ${cx - projX},${cy + 55 - depthY}`}
                            fill="rgba(245, 158, 11, 0.22)"
                            stroke="#f59e0b"
                            strokeWidth="3.5"
                          />

                          {/* Coil Normal Vector n */}
                          <line
                            x1={cx}
                            y1={cy}
                            x2={cx + normX}
                            y2={cy + normY}
                            stroke="#34d399"
                            strokeWidth="2.5"
                          />
                          <circle cx={cx + normX} cy={cy + normY} r={3.5} fill="#34d399" />

                          {/* Slip Rings & Carbon Brushes */}
                          <ellipse
                            cx={cx}
                            cy={232}
                            rx={22}
                            ry={7}
                            fill="none"
                            stroke="#fbbf24"
                            strokeWidth="2.5"
                          />
                          <ellipse
                            cx={cx}
                            cy={248}
                            rx={22}
                            ry={7}
                            fill="none"
                            stroke="#fbbf24"
                            strokeWidth="2.5"
                          />
                          <rect x={cx - 32} y={228} width={10} height={8} fill="#94a3b8" />
                          <rect x={cx + 22} y={244} width={10} height={8} fill="#94a3b8" />
                          <text
                            x={cx}
                            y={278}
                            fill="#cbd5e1"
                            fontSize="10"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            Vành khuyên & Chổi quét đưa điện ra tải R = {genOutput.loadResistanceOhms} Ω
                          </text>

                          {/* Right Readout Card inside SVG */}
                          <rect
                            x={472}
                            y={32}
                            width={162}
                            height={230}
                            rx={10}
                            fill="#0f172a"
                            stroke="#1e293b"
                          />
                          <text
                            x={484}
                            y={56}
                            fill="#f8fafc"
                            fontSize="11"
                            fontWeight="bold"
                          >
                            Trạng thái Khung Dây
                          </text>
                          <text x={484} y={78} fill="#94a3b8" fontSize="10">
                            Góc θ(t) = {(genOutput.evaluatedPoint.angleDeg % 360).toFixed(1)}°
                          </text>
                          <text x={484} y={100} fill="#38bdf8" fontSize="11" fontWeight="bold">
                            Φ(t) = {genOutput.evaluatedPoint.magneticFluxWb.toFixed(3)} Wb
                          </text>
                          <text x={484} y={122} fill="#f43f5e" fontSize="11" fontWeight="bold">
                            e(t) = {genOutput.evaluatedPoint.inducedEmfVolts.toFixed(1)} V
                          </text>
                          <text x={484} y={144} fill="#34d399" fontSize="11" fontWeight="bold">
                            -dΦ/dt ={' '}
                            {genOutput.evaluatedPoint.numericalMinusDPhiDtVolts.toFixed(1)} V
                          </text>
                          <text x={484} y={172} fill="#fbbf24" fontSize="11" fontWeight="bold">
                            E_max = {genOutput.peakEmfVolts.toFixed(1)} V
                          </text>
                          <text x={484} y={194} fill="#fbbf24" fontSize="11" fontWeight="bold">
                            E_rms = {genOutput.rmsEmfVolts.toFixed(1)} V
                          </text>
                          <text x={484} y={218} fill="#cbd5e1" fontSize="10">
                            Chiều quay:{' '}
                            {genOutput.rotationDirection === 'counter_clockwise'
                              ? 'Ngược kim ĐH (+ω)'
                              : 'Cùng kim ĐH (-ω)'}
                          </text>
                        </svg>
                      );
                    })()}
                  </div>

                  {/* Playback Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (genProgress >= 1.0) setGenProgress(0);
                          setGenPlaying(p => !p);
                        }}
                        className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {genPlaying ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{genPlaying ? 'Tạm dừng' : 'Quay khung dây'}</span>
                      </button>
                      <button
                        onClick={() => {
                          setGenPlaying(false);
                          setGenProgress(p => Math.min(1, p + 0.0625));
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        <span>Bước tiến</span>
                      </button>
                      <button
                        onClick={() => {
                          setGenPlaying(false);
                          setGenProgress(0);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Đặt lại (t = 0)
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={genProgress}
                      onChange={e => {
                        setGenPlaying(false);
                        setGenProgress(Number(e.target.value));
                      }}
                      className="w-48 accent-sky-600 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Right 5 cols: Generator Controls */}
                <div className="xl:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                    Thông số Cấu tạo Rôto – Stato Máy phát điện Xoay chiều
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Số vòng dây N ({genTurnsN} vòng)
                      </span>
                      <input
                        type="range"
                        min={50}
                        max={500}
                        step={25}
                        value={genTurnsN}
                        onChange={e => setGenTurnsN(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Cảm ứng từ B ({genFieldB.toFixed(2)} T)
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={1.5}
                        step={0.05}
                        value={genFieldB}
                        onChange={e => setGenFieldB(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Diện tích vòng dây A ({(genAreaM2 * 10000).toFixed(0)} cm² ={' '}
                        {genAreaM2.toFixed(3)} m²)
                      </span>
                      <input
                        type="range"
                        min={0.005}
                        max={0.05}
                        step={0.005}
                        value={genAreaM2}
                        onChange={e => setGenAreaM2(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Tốc độ quay n ({genSpeedRpm} rpm → f ={' '}
                        {genOutput.electricalFrequencyHz.toFixed(1)} Hz)
                      </span>
                      <input
                        type="range"
                        min={600}
                        max={3600}
                        step={300}
                        value={genSpeedRpm}
                        onChange={e => setGenSpeedRpm(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Góc pha ban đầu θ₀ ({genInitialPhaseDeg}°)
                      </span>
                      <input
                        type="range"
                        min={-90}
                        max={90}
                        step={15}
                        value={genInitialPhaseDeg}
                        onChange={e => setGenInitialPhaseDeg(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">
                        Điện trở tải ngoài R_load ({genLoadResistanceOhms} Ω)
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={200}
                        step={10}
                        value={genLoadResistanceOhms}
                        onChange={e => setGenLoadResistanceOhms(Number(e.target.value))}
                        className="w-full accent-sky-600"
                      />
                    </label>
                    <div className="space-y-1 sm:col-span-2">
                      <span className="font-bold text-slate-700 block">
                        Chiều quay khung dây (Đảo chiều quay giữ nguyên góc θ hiện tại → đổi dấu e(t)):
                      </span>
                      <button
                        onClick={() => {
                          setGenPlaying(false);
                          // Preserve current spatial coil angle theta when reversing rotation direction
                          // theta = dirSign * 4*pi * progress + theta0 => newProgress = (1 - (progress % 0.5)) % 0.5
                          setGenProgress(p => {
                            const halfPeriodProg = p % 0.5;
                            return halfPeriodProg === 0 ? 0 : Number((0.5 - halfPeriodProg).toFixed(4));
                          });
                          setGenDirection(d =>
                            d === 'counter_clockwise' ? 'clockwise' : 'counter_clockwise'
                          );
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900 text-white font-bold cursor-pointer"
                      >
                        {genDirection === 'counter_clockwise'
                          ? '↺ Ngược chiều kim đồng hồ (+ω)'
                          : '↻ Cùng chiều kim đồng hồ (-ω)'}
                      </button>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <span className="font-bold text-slate-700 block">
                        Kiểm tra nhanh tại 4 góc đặc biệt θ = 0°, 90°, 180°, 270° (với θ₀ = 0°):
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { deg: 0, progCcw: 0, progCw: 0, label: 'θ = 0° (Φ_max)' },
                          { deg: 90, progCcw: 0.125, progCw: 0.375, label: 'θ = 90° (|e|_max)' },
                          { deg: 180, progCcw: 0.25, progCw: 0.25, label: 'θ = 180° (-Φ_max)' },
                          { deg: 270, progCcw: 0.375, progCw: 0.125, label: 'θ = 270° (-|e|_max)' },
                        ].map(item => (
                          <button
                            key={item.deg}
                            onClick={() => {
                              setGenPlaying(false);
                              setGenInitialPhaseDeg(0);
                              setGenProgress(
                                genDirection === 'counter_clockwise'
                                  ? item.progCcw
                                  : item.progCw
                              );
                            }}
                            className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 border border-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Từ thông cực đại Φ_max = NBA</div>
                      <div className="font-mono font-extrabold text-slate-900">
                        Φ_max = {genOutput.peakTotalFluxLinkageWb.toFixed(3)} Wb
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Suất điện động cực đại E_max</div>
                      <div className="font-mono font-extrabold text-rose-700">
                        E_max = {genOutput.peakEmfVolts.toFixed(2)} V
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Suất điện động hiệu dụng E_rms</div>
                      <div className="font-mono font-extrabold text-sky-900">
                        E_rms = {genOutput.rmsEmfVolts.toFixed(2)} V
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-slate-500">Dòng hiệu dụng qua tải I_rms</div>
                      <div className="font-mono font-extrabold text-emerald-800">
                        I_rms = {genOutput.rmsCurrentAmps.toFixed(2)} A
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Required Graphs for AC Generator */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  4 Đồ thị Đặc trưng Máy phát điện Xoay chiều & Định luật Faraday e(t) = -dΦ/dt
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      1. Từ thông gửi qua khung dây Φ(t) [Wb] theo thời gian
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={genOutput.waveform}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="timeMs"
                            tickFormatter={(v: number) => `${v.toFixed(0)}ms`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <ReferenceLine
                            x={genOutput.evaluatedPoint.timeMs}
                            stroke="#0f172a"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="magneticFluxWb"
                            name="Φ(t) [Wb]"
                            stroke="#0284c7"
                            strokeWidth={2.4}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      2. Suất điện động cảm ứng e(t) = -dΦ/dt [V] theo thời gian
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={genOutput.waveform}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="timeMs"
                            tickFormatter={(v: number) => `${v.toFixed(0)}ms`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <ReferenceLine
                            x={genOutput.evaluatedPoint.timeMs}
                            stroke="#0f172a"
                            strokeDasharray="3 3"
                          />
                          <Line
                            type="monotone"
                            dataKey="inducedEmfVolts"
                            name="e(t) [V]"
                            stroke="#e11d48"
                            strokeWidth={2.4}
                            dot={false}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      3. Suất điện động cực đại E_max [V] theo tốc độ góc ω [rad/s]
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={genOutput.omegaSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis
                            dataKey="omegaRadPerSec"
                            tickFormatter={(v: number) => `${v.toFixed(0)}`}
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="peakEmfVolts"
                            name="E_max [V]"
                            stroke="#d97706"
                            strokeWidth={2.4}
                            dot={{ r: 2.5 }}
                            isAnimationActive={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      4. Suất điện động hiệu dụng E_rms [V] theo số vòng dây N
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={genOutput.turnsSweep}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="turnsN" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={52} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="rmsEmfVolts"
                            name="E_rms [V]"
                            stroke="#16a34a"
                            strokeWidth={2.4}
                            dot={{ r: 2.5 }}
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
        </>
      )}

      {/* =====================================================================
          TAB 2: SELECTABLE PROBLEM VARIATIONS FOR EACH MODULE
         ===================================================================== */}
      {activeTab === 'variations' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Các Biến thể Bài toán Đặc trưng ({activeMeta.shortTitleVi})
              </h3>
              <p className="text-xs text-slate-600">
                Nhấn chọn một kịch bản để nạp trực tiếp bộ thông số vào bộ giải và mở màn hình mô phỏng.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('simulation')}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
            >
              Mở Mô phỏng với kịch bản đang chọn →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(activeModuleId === 'problem_g12_series_rlc_circuit'
              ? [
                  {
                    title: 'Biến thể 1.1: Mạch RLC có tính Cảm kháng (X_L > X_C)',
                    desc: 'R = 60 Ω, X_L ≈ 120 Ω, X_C ≈ 40 Ω, U = 200 V → Z = 100 Ω, I = 2 A, điện áp sớm pha hơn dòng điện (φ = +53.13°).',
                    formula: '$$Z = \\sqrt{R^2 + (X_L - X_C)^2} = 100\\,\\Omega,\\quad \\tan\\varphi = \\frac{120 - 40}{60} = \\frac{4}{3} > 0$$',
                    onApply: () => {
                      handleSelectRlcScenario('rlc_inductive_standard');
                      setActiveTab('simulation');
                    },
                  },
                  {
                    title: 'Biến thể 1.2: Mạch RLC có tính Dung kháng (X_L < X_C)',
                    desc: 'R = 60 Ω, X_L ≈ 40 Ω, X_C ≈ 120 Ω, U = 200 V → Z = 100 Ω, I = 2 A, điện áp trễ pha hơn dòng điện (φ = -53.13°).',
                    formula: '$$X_L < X_C \\implies \\varphi = \\operatorname{atan2}(X_L - X_C, R) < 0\\;(\\text{dòng } i \\text{ sớm pha hơn } u)$$',
                    onApply: () => {
                      handleSelectRlcScenario('rlc_capacitive_dominant');
                      setActiveTab('simulation');
                    },
                  },
                  {
                    title: 'Biến thể 1.3: Mạch Thuần Điện trở R (L = 0, C nối tắt)',
                    desc: 'R = 100 Ω, X_L = 0 Ω, X_C = 0 Ω, U = 200 V → Z = R = 100 Ω, I = 2 A, u(t) và i(t) hoàn toàn cùng pha (φ = 0°).',
                    formula: '$$X_L = X_C = 0 \\implies Z = R,\\quad \\varphi = 0^\\circ,\\quad \\cos\\varphi = 1$$',
                    onApply: () => {
                      handleSelectRlcScenario('rlc_pure_resistive');
                      setActiveTab('simulation');
                    },
                  },
                  {
                    title: 'Biến thể 1.4: Mạch RLC Cộng hưởng & Quá áp trên L, C',
                    desc: 'R = 20 Ω, X_L = X_C = 150 Ω, U = 120 V → Z_min = 20 Ω, I_max = 6 A, U_L = U_C = 900 V > U nhưng tự triệt tiêu.',
                    formula: '$$U_R = U = 120\\,\\text{V},\\quad U_L = U_C = I_{\\max}X_L = 900\\,\\text{V},\\quad \\vec{U}_L + \\vec{U}_C = \\vec{0}$$',
                    onApply: () => {
                      handleSelectRlcScenario('rlc_high_q_overvoltage');
                      setActiveTab('simulation');
                    },
                  },
                ]
              : activeModuleId === 'problem_g12_electrical_resonance'
                ? [
                    {
                      title: 'Biến thể 2.1: Tại Đỉnh Cộng hưởng Điện (f = f₀ = 50 Hz)',
                      desc: 'L = 1/π H, C = 100/π μF, R = 30 Ω, U = 120 V → X_L = X_C = 100 Ω, Z_min = 30 Ω, I_max = 4 A, P_max = 480 W.',
                      formula: '$$f = f_0 = \\frac{1}{2\\pi\\sqrt{LC}} = 50\\,\\text{Hz} \\implies Z_{\\min} = R,\\; I_{\\max} = \\frac{U}{R}$$',
                      onApply: () => {
                        setResVoltageV(120);
                        setResResistanceOhms(30);
                        setResInductanceH(0.31831);
                        setResCapacitanceMicroF(31.831);
                        setResFrequencyHz(50);
                        setActiveTab('simulation');
                      },
                    },
                    {
                      title: 'Biến thể 2.2: Miền Tần số Thấp Dưới Cộng hưởng (f = 25 Hz < f₀)',
                      desc: 'Tại f = 25 Hz < f₀: X_L = 50 Ω < X_C = 200 Ω → Mạch có tính dung kháng mạnh, φ < 0°, dòng điện giảm nhỏ.',
                      formula: '$$f < f_0 \\implies X_L < X_C \\implies \\varphi < 0^\\circ,\\quad I < I_{\\max}$$',
                      onApply: () => {
                        setResVoltageV(120);
                        setResResistanceOhms(30);
                        setResInductanceH(0.31831);
                        setResCapacitanceMicroF(31.831);
                        setResFrequencyHz(25);
                        setActiveTab('simulation');
                      },
                    },
                    {
                      title: 'Biến thể 2.3: Miền Tần số Cao Trên Cộng hưởng (f = 90 Hz > f₀)',
                      desc: 'Tại f = 90 Hz > f₀: X_L = 180 Ω > X_C = 55.6 Ω → Mạch có tính cảm kháng mạnh, φ > 0°, dòng điện suy giảm.',
                      formula: '$$f > f_0 \\implies X_L > X_C \\implies \\varphi > 0^\\circ,\\quad I < I_{\\max}$$',
                      onApply: () => {
                        setResVoltageV(120);
                        setResResistanceOhms(30);
                        setResInductanceH(0.31831);
                        setResCapacitanceMicroF(31.831);
                        setResFrequencyHz(90);
                        setActiveTab('simulation');
                      },
                    },
                    {
                      title: 'Biến thể 2.4: Cộng hưởng Nhọn Hệ số Phẩm chất Q cao (R = 10 Ω)',
                      desc: 'Giảm điện trở R xuống 10 Ω → Hệ số phẩm chất Q = 10, đỉnh cộng hưởng cực nhọn, U_L = U_C = 10U = 1200 V.',
                      formula: '$$Q = \\frac{1}{R}\\sqrt{\\frac{L}{C}} = 10 \\implies U_L = U_C = Q \\cdot U = 1200\\,\\text{V}$$',
                      onApply: () => {
                        setResVoltageV(120);
                        setResResistanceOhms(10);
                        setResInductanceH(0.31831);
                        setResCapacitanceMicroF(31.831);
                        setResFrequencyHz(50);
                        setActiveTab('simulation');
                      },
                    },
                  ]
                : activeModuleId === 'problem_g12_ac_power_power_factor'
                  ? [
                      {
                        title: 'Biến thể 3.1: Động cơ Cảm kháng & Bù Tụ Song song lên cos φ = 0.95',
                        desc: 'U = 200 V, R = 60 Ω, X_L = 80 Ω → cos φ₁ = 0.60, P = 240 W, Q₁ = +320 var; bù tụ song song nâng cos φ₂ = 0.95.',
                        formula: '$$Q_c = P(\\tan\\varphi_1 - \\tan\\varphi_2),\\quad C_{\\text{bù}} = \\frac{Q_c}{\\omega U^2}$$',
                        onApply: () => {
                          setPwrVoltageV(200);
                          setPwrFrequencyHz(50);
                          setPwrResistanceOhms(60);
                          setPwrInductanceH(0.25465);
                          setPwrBypassSeriesC(true);
                          setPwrTargetCosPhi(0.95);
                          setActiveTab('simulation');
                        },
                      },
                      {
                        title: 'Biến thể 3.2: Bù Hoàn toàn Công suất Phản kháng (cos φ₂ = 1.00)',
                        desc: 'Bù toàn bộ Q₁ = +320 var bằng tụ C_bù ≈ 25.46 μF để đưa cos φ₂ = 1.00, giảm dòng đường dây từ 2.0 A xuống 1.2 A.',
                        formula: '$$\\cos\\varphi_2 = 1 \\implies Q_c = Q_1 = 320\\,\\text{var},\\quad I_{\\text{line,min}} = \\frac{P}{U} = 1{,}2\\,\\text{A}$$',
                        onApply: () => {
                          setPwrVoltageV(200);
                          setPwrFrequencyHz(50);
                          setPwrResistanceOhms(60);
                          setPwrInductanceH(0.25465);
                          setPwrBypassSeriesC(true);
                          setPwrTargetCosPhi(1.0);
                          setActiveTab('simulation');
                        },
                      },
                      {
                        title: 'Biến thể 3.3: Tải Thuần Điện trở (cos φ = 1, Q = 0 var)',
                        desc: 'U = 200 V, R = 80 Ω, L = 0, C nối tắt → cos φ = 1.00, P = S = 500 W, Q = 0 var (không cần tụ bù).',
                        formula: '$$\\varphi = 0^\\circ \\implies \\cos\\varphi = 1,\\quad Q = 0\\,\\text{var},\\quad P = S = \\frac{U^2}{R}$$',
                        onApply: () => {
                          setPwrVoltageV(200);
                          setPwrFrequencyHz(50);
                          setPwrResistanceOhms(80);
                          setPwrInductanceH(0);
                          setPwrBypassSeriesC(true);
                          setPwrTargetCosPhi(0.95);
                          setActiveTab('simulation');
                        },
                      },
                      {
                        title: 'Biến thể 3.4: Tải Dung kháng (Q < 0 var — Từ chối bù tụ âm)',
                        desc: 'U = 200 V, R = 60 Ω, X_C ≈ 80 Ω → Q = -320 var < 0; hệ thống tự động cảnh báo không dùng tụ bù cho tải dung kháng.',
                        formula: '$$Q = UI\\sin\\varphi = -320\\,\\text{var} < 0 \\implies C_{\\text{bù}} = \\text{null}$$',
                        onApply: () => {
                          setPwrVoltageV(200);
                          setPwrFrequencyHz(50);
                          setPwrResistanceOhms(60);
                          setPwrInductanceH(0);
                          setPwrBypassSeriesC(false);
                          setPwrCapacitanceMicroF(39.79);
                          setActiveTab('simulation');
                        },
                      },
                    ]
                  : activeModuleId === 'problem_g12_transformer_power_transmission'
                    ? [
                        {
                          title: 'Biến thể 4.1: Máy Tăng Áp Lý tưởng (k = N₂/N₁ = 5, η = 100%)',
                          desc: 'N₁ = 500 vòng, N₂ = 2500 vòng, U₁ = 220 V → U₂ = 1100 V; bảo toàn công suất P₁ = P₂ và I₁/I₂ = N₂/N₁ = 5.',
                          formula: '$$\\frac{U_2}{U_1} = \\frac{N_2}{N_1} = 5,\\quad \\frac{I_1}{I_2} = \\frac{N_2}{N_1} = 5,\\quad P_1 = P_2$$',
                          onApply: () => {
                            setTxPrimaryN1(500);
                            setTxSecondaryN2(2500);
                            setTxPrimaryVoltageV(220);
                            setTxLoadResistanceOhms(110);
                            setTxIsIdeal(true);
                            setActiveTab('simulation');
                          },
                        },
                        {
                          title: 'Biến thể 4.2: Máy Hạ Áp Thực tế có Tổn hao (η = 90% < 100%)',
                          desc: 'N₁ = 1000 vòng, N₂ = 200 vòng (k = 0.2), U₁ = 220 V → U₂ = 44 V, P₁ = P₂ / 0.90, dòng sơ cấp thực tế I₁ > I₁_ideal.',
                          formula: '$$\\eta = \\frac{P_2}{P_1} = 0{,}90 \\implies P_1 = \\frac{P_2}{0{,}90},\\quad I_1 = \\frac{I_{1,\\text{ideal}}}{0{,}90}$$',
                          onApply: () => {
                            setTxPrimaryN1(1000);
                            setTxSecondaryN2(200);
                            setTxPrimaryVoltageV(220);
                            setTxLoadResistanceOhms(44);
                            setTxIsIdeal(false);
                            setTxEfficiencyPercent(90);
                            setActiveTab('simulation');
                          },
                        },
                        {
                          title: 'Biến thể 4.3: Truyền tải Điện năng ở Điện áp Trung thế (U = 20 kV)',
                          desc: 'Truyền P = 1000 kW ở U = 20 kV, cos φ = 1.0 trên đường dây R_line = 20 Ω → I = 50 A, hao phí P_loss = 50 kW.',
                          formula: '$$I = \\frac{P}{U\\cos\\varphi} = 50\\,\\text{A},\\quad P_{\\text{loss}} = I^2 R_{\\text{line}} = 50\\,\\text{kW}$$',
                          onApply: () => {
                            setTxPowerKw(1000);
                            setTxVoltageKv(20);
                            setTxCosPhi(1.0);
                            setTxLineResistanceOhms(20);
                            setActiveTab('simulation');
                          },
                        },
                        {
                          title: 'Biến thể 4.4: Nâng Điện áp Truyền tải Cao thế gấp 10 lần (U = 200 kV)',
                          desc: 'Cùng P = 1000 kW, R_line = 20 Ω nhưng nâng U lên 200 kV (tăng 10 lần) → I giảm còn 5 A, P_loss giảm 100 lần chỉ còn 0.5 kW!',
                          formula: '$$U\' = 10U \\implies I\' = \\frac{I}{10} = 5\\,\\text{A} \\implies P\'_{\\text{loss}} = \\frac{P_{\\text{loss}}}{100} = 0{,}5\\,\\text{kW}$$',
                          onApply: () => {
                            setTxPowerKw(1000);
                            setTxVoltageKv(200);
                            setTxCosPhi(1.0);
                            setTxLineResistanceOhms(20);
                            setActiveTab('simulation');
                          },
                        },
                      ]
                    : [
                        {
                          title: 'Biến thể 5.1: Máy phát Chuẩn Lưới điện Quốc gia 50 Hz (n = 3000 rpm)',
                          desc: 'N = 200 vòng, B = 0.5 T, A = 0.02 m², n = 3000 rpm → f = 50 Hz, ω = 100π rad/s, Φ_max = 2 Wb, E_max ≈ 628.3 V.',
                          formula: '$$f = \\frac{n}{60} = 50\\,\\text{Hz},\\quad E_{\\max} = NBA\\omega = 200\\pi\\,\\text{V},\\quad E_{\\text{rms}} = \\frac{E_{\\max}}{\\sqrt{2}}$$',
                          onApply: () => {
                            setGenTurnsN(200);
                            setGenFieldB(0.5);
                            setGenAreaM2(0.02);
                            setGenSpeedRpm(3000);
                            setGenDirection('counter_clockwise');
                            setGenInitialPhaseDeg(0);
                            setGenProgress(0.125);
                            setActiveTab('simulation');
                          },
                        },
                        {
                          title: 'Biến thể 5.2: Khung dây ở Vị trí Từ thông Cực đại (θ = 0° → e = 0 V)',
                          desc: 'Mặt phẳng khung vuông góc với đường sức từ (θ = 0°): từ thông đạt cực đại Φ = +NBA = 2.0 Wb nhưng tốc độ biến thiên bằng 0 (e = 0 V).',
                          formula: '$$\\theta = 0^\\circ \\implies \\Phi = +\\Phi_{\\max} = 2{,}0\\,\\text{Wb},\\quad e = -\\frac{d\\Phi}{dt} = 0\\,\\text{V}$$',
                          onApply: () => {
                            setGenTurnsN(200);
                            setGenFieldB(0.5);
                            setGenAreaM2(0.02);
                            setGenSpeedRpm(3000);
                            setGenInitialPhaseDeg(0);
                            setGenProgress(0);
                            setActiveTab('simulation');
                          },
                        },
                        {
                          title: 'Biến thể 5.3: Đảo Chiều Quay Khung Dây (Cùng chiều KĐH -ω tại θ = 90°)',
                          desc: 'Tại vị trí mặt phẳng khung song song với B (θ = 90°), đảo chiều quay sang cùng chiều kim đồng hồ làm suất điện động đổi dấu thành e = -E_max.',
                          formula: '$$\\theta = 90^\\circ,\\; \\text{clockwise } (-\\omega) \\implies \\Phi = 0,\\quad e = -E_{\\max} \\approx -628{,}3\\,\\text{V}$$',
                          onApply: () => {
                            setGenTurnsN(200);
                            setGenFieldB(0.5);
                            setGenAreaM2(0.02);
                            setGenSpeedRpm(3000);
                            setGenDirection('clockwise');
                            setGenInitialPhaseDeg(0);
                            setGenProgress(0.375);
                            setActiveTab('simulation');
                          },
                        },
                        {
                          title: 'Biến thể 5.4: Tăng Gấp Đôi Tốc độ Quay hoặc Số Vòng Dây',
                          desc: 'Tăng số vòng dây lên N = 400 vòng ở n = 3600 rpm (f = 60 Hz) → Từ thông cực đại và biên độ suất điện động tăng tỉ lệ thuận.',
                          formula: '$$E_{\\max} = NBA\\omega \\propto N,\\, B,\\, A,\\, \\omega$$',
                          onApply: () => {
                            setGenTurnsN(400);
                            setGenFieldB(0.5);
                            setGenAreaM2(0.02);
                            setGenSpeedRpm(3600);
                            setGenDirection('counter_clockwise');
                            setGenInitialPhaseDeg(0);
                            setGenProgress(0.125);
                            setActiveTab('simulation');
                          },
                        },
                      ]
            ).map((v, idx) => (
              <div
                key={idx}
                onClick={v.onApply}
                className="p-4 rounded-xl bg-slate-50 hover:bg-white border border-slate-200 hover:border-sky-400 transition cursor-pointer space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                    {v.title}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{v.desc}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs">
                  <MathRenderer content={v.formula} block />
                </div>
                <div className="text-xs font-extrabold text-sky-700">
                  Nhấn để nạp thông số vào Mô phỏng →
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: THPTQG EXAM PRACTICE (8 VERIFIED QUESTIONS PER MODULE)
         ===================================================================== */}
      {activeTab === 'practice' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Ngân hàng {practiceBank.totalQuestionCount} Câu hỏi Luyện thi THPTQG ({activeMeta.shortTitleVi})
              </h3>
              <p className="text-xs text-slate-600">
                Đầy đủ 3 định dạng đề thi mới: Phần I (3 câu Trắc nghiệm ABCD), Phần II (2 câu Đúng/Sai 4 ý), Phần III (3 câu Trả lời ngắn tính toán).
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
                      <span className="font-mono font-extrabold text-sky-800 mr-2">
                        Câu {q.questionNumber}:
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
                      <span className="font-mono font-extrabold text-sky-800 mr-2">
                        Câu Đúng/Sai #{q.questionNumber}:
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
                      <span className="font-mono font-extrabold text-sky-800 mr-2">
                        Câu trả lời ngắn #{q.questionNumber}:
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
                        placeholder={`Nhập đáp số (${q.unit || 'số'})...`}
                        className="w-56 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-bold"
                      />
                      <span className="text-xs font-mono font-bold text-slate-600 bg-slate-200/80 px-2.5 py-2 rounded-xl">
                        Đơn vị: {q.unit || 'Không đơn vị'} (±{q.tolerance})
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
                  Quy trình Giải bài toán 8 Bước Chuẩn Phương pháp luận Vật lý ({activeMeta.shortTitleVi})
                </h3>
                <p className="text-xs text-slate-600">
                  Đồng bộ trực tiếp với bộ thông số đang chạy trong màn hình mô phỏng tương tác.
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
