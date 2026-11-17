import React, { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Sliders,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  BookOpen,
  Radio,
  Volume2,
  Zap,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceDot,
} from 'recharts';
import {
  calculateHarmonicOscillation,
  calculateSoundWaveAndResonance,
  calculateElectromagneticWaveAndPhoton,
  calculateRCCircuitTransient,
  AcousticMediumId,
  AcousticBoundaryCondition,
  EMSpectrumBandId,
} from './physicsEngine';
import {
  PhysicsExperimentId,
  PhysicsExperimentIdOrAlias,
  TargetCorePhysicsExperimentId,
  DifficultyLevel,
  resolveCanonicalExperimentId,
} from './physicsCatalog';
import {
  DampedForcedResonanceLab,
  UniformElectricFieldDeflectionLab,
  MeasureEmfInternalResistanceLab,
} from './Grade11KNTTPracticalSimulations';
import { MathRenderer, renderSvgMathText, enhanceMathTree } from '../common/MathRenderer';

interface Grade11ExpansionSimProps {
  experimentId:
    | TargetCorePhysicsExperimentId
    | PhysicsExperimentId
    | PhysicsExperimentIdOrAlias
    | string;
}

const SvgArrow: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  label?: string;
  strokeWidth?: number;
  dashed?: boolean;
}> = ({ x1, y1, x2, y2, color, label, strokeWidth = 2.5, dashed = false }) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return null;
  const angle = Math.atan2(dy, dx);
  const headLen = Math.min(10, Math.max(6, len * 0.25));
  const p1x = x2 - headLen * Math.cos(angle - Math.PI / 6);
  const p1y = y2 - headLen * Math.sin(angle - Math.PI / 6);
  const p2x = x2 - headLen * Math.cos(angle + Math.PI / 6);
  const p2y = y2 - headLen * Math.sin(angle + Math.PI / 6);

  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={dashed ? '4 3' : undefined}
      />
      <polygon points={`${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`} fill={color} />
      {label && (
        <text
          x={x2 + 14 * Math.cos(angle)}
          y={y2 + 14 * Math.sin(angle) - 4}
          fill={color}
          fontSize="11"
          fontWeight="700"
          textAnchor="middle"
        >
          {renderSvgMathText(label)}
        </text>
      )}
    </g>
  );
};

interface PedagogicalQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const PedagogicalInquiryDeck: React.FC<{
  difficultyMode: DifficultyLevel;
  onSelectDifficulty: (d: DifficultyLevel) => void;
  hypothesisPrompt: string;
  hypothesisOptions: string[];
  recommendedHypothesisIndex: number;
  questions: PedagogicalQuestion[];
  conclusionSummary: string[];
}> = ({
  difficultyMode,
  onSelectDifficulty,
  hypothesisPrompt,
  hypothesisOptions,
  recommendedHypothesisIndex,
  questions,
  conclusionSummary,
}) => {
  const [selectedHypothesis, setSelectedHypothesis] = useState<number | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <h4 className="text-sm font-bold text-slate-900">
             Tiến trình Khoa học: Dự đoán — Kiểm nghiệm — Phân tích — Kết luận (Lớp 11)
          </h4>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { id: 'introductory', label: 'Cơ bản (Guided)' },
              { id: 'intermediate', label: 'Thực hành chuẩn' },
              { id: 'advanced', label: 'Nâng cao' },
            ] as { id: DifficultyLevel; label: string }[]
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectDifficulty(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                difficultyMode === tab.id
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Hypothesis */}
      <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-4 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
          1. Dự đoán trước thí nghiệm (Hypothesis)
        </div>
        <p className="text-xs font-medium text-slate-800"><MathRenderer content={hypothesisPrompt} /></p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
          {hypothesisOptions.map((opt, idx) => {
            const isChosen = selectedHypothesis === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedHypothesis(idx)}
                className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                  isChosen
                    ? 'bg-indigo-600 text-white border-indigo-700 font-semibold'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                }`}
              >
                <MathRenderer content={opt} />
              </button>
            );
          })}
        </div>
        {selectedHypothesis !== null && (
          <div className="text-xs text-indigo-900 bg-white/90 rounded-lg px-3 py-2 border border-indigo-200">
            {selectedHypothesis === recommendedHypothesisIndex ? (
              <span className="font-semibold text-emerald-700">
                ✓ Dự đoán phù hợp quy luật Vật lý! Hãy chạy mô phỏng và đối chiếu đồ thị để kiểm chứng định lượng.
              </span>
            ) : (
              <span className="font-semibold text-amber-700">
                ⚡ Bạn đã ghi nhận giả thuyết. Hãy thay đổi thanh trượt và quan sát đồ thị thực nghiệm để kiểm tra lại dự đoán!
              </span>
            )}
          </div>
        )}
      </div>

      {/* 2. Post-Experiment Analysis Questions */}
      <div className="space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-sky-600" />
          2. Câu hỏi Phân tích Định lượng sau Thí nghiệm
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {questions.map((q, qIdx) => {
            const chosen = selectedAnswers[q.id];
            const isAnswered = chosen !== undefined;
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5"
              >
                <p className="text-xs font-bold text-slate-800">
                  Câu {qIdx + 1}: <MathRenderer content={q.question} />
                </p>
                <div className="space-y-1.5">
                  {q.options.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() =>
                        setSelectedAnswers(prev => ({ ...prev, [q.id]: oIdx }))
                      }
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs border transition-all ${
                        chosen === oIdx
                          ? oIdx === q.correctIndex
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                            : 'bg-rose-50 border-rose-400 text-rose-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {String.fromCharCode(65 + oIdx)}. <MathRenderer content={opt} />
                    </button>
                  ))}
                </div>
                {isAnswered && (
                  <div
                    className={`text-xs p-2.5 rounded-lg border ${
                      isCorrect
                        ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50/80 border-amber-200 text-amber-900'
                    }`}
                  >
                    <span className="font-bold">
                      {isCorrect ? 'Chính xác! ' : 'Giải thích: '}
                    </span>
                    <MathRenderer content={q.explanation} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Scientific Conclusion */}
      <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-1.5">
        <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-emerald-700" />
          3. Kết luận Khoa học Trọng tâm (GDPT 2018 — Vật lý 11)
        </div>
        <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
          {conclusionSummary.map((line, i) => (
            <li key={i}><MathRenderer content={line} /></li>
          ))}
        </ul>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT #27: HARMONIC OSCILLATIONS (MASS-SPRING & SIMPLE PENDULUM)
// ============================================================================
const HarmonicOscillationsLab: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [oscillatorType, setOscillatorType] = useState<'spring' | 'pendulum'>('spring');
  const [massKg, setMassKg] = useState<number>(1.0);
  const [springConstantK, setSpringConstantK] = useState<number>(40);
  const [pendulumLengthM, setPendulumLengthM] = useState<number>(1.0);
  const [gravityMps2, setGravityMps2] = useState<number>(9.8);
  const [amplitudeCm, setAmplitudeCm] = useState<number>(10);
  const [initialPhaseDeg, setInitialPhaseDeg] = useState<number>(0);
  const [enableDamping, setEnableDamping] = useState<boolean>(false);
  const [dampingCoeffB, setDampingCoeffB] = useState<number>(0.25);
  const [simSpeed, setSimSpeed] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [timeSeconds, setTimeSeconds] = useState<number>(0);
  const [snapshots, setSnapshots] = useState<
    {
      id: number;
      model: string;
      t: number;
      xCm: number;
      vMps: number;
      aMps2: number;
      epJ: number;
      ekJ: number;
      etotJ: number;
    }[]
  >([]);

  const initialPhaseRad = (initialPhaseDeg * Math.PI) / 180;
  const amplitudeMeters = amplitudeCm / 100;

  const state = useMemo(
    () =>
      calculateHarmonicOscillation({
        oscillatorType,
        massKg,
        springConstantNPerM: springConstantK,
        pendulumLengthMeters: pendulumLengthM,
        gravityMps2,
        amplitudeMeters,
        initialPhaseRad,
        timeSeconds,
        enableDamping,
        dampingCoeffNsPerM: dampingCoeffB,
      }),
    [
      oscillatorType,
      massKg,
      springConstantK,
      pendulumLengthM,
      gravityMps2,
      amplitudeMeters,
      initialPhaseRad,
      timeSeconds,
      enableDamping,
      dampingCoeffB,
    ]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setTimeSeconds(prev => {
        const next = prev + 0.03 * simSpeed;
        return next > 20 ? 0 : next;
      });
    }, 30);
    return () => clearInterval(interval);
  }, [isPlaying, simSpeed]);

  const timeSeriesData = useMemo(() => {
    const maxT = Math.min(12, Math.max(3, state.periodSeconds * 2.5));
    const steps = 80;
    const arr = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * maxT;
      const pt = calculateHarmonicOscillation({
        oscillatorType,
        massKg,
        springConstantNPerM: springConstantK,
        pendulumLengthMeters: pendulumLengthM,
        gravityMps2,
        amplitudeMeters,
        initialPhaseRad,
        timeSeconds: t,
        enableDamping,
        dampingCoeffNsPerM: dampingCoeffB,
      });
      arr.push({
        t: Number(t.toFixed(2)),
        xCm: Number(pt.displacementCm.toFixed(3)),
        vCmPs: Number((pt.velocityMps * 100).toFixed(2)),
        aMps2: Number(pt.accelerationMps2.toFixed(3)),
        Ep: Number(pt.potentialEnergyJ.toFixed(4)),
        Ek: Number(pt.kineticEnergyJ.toFixed(4)),
        Etotal: Number(pt.totalMechanicalEnergyJ.toFixed(4)),
      });
    }
    return arr;
  }, [
    oscillatorType,
    massKg,
    springConstantK,
    pendulumLengthM,
    gravityMps2,
    amplitudeMeters,
    initialPhaseRad,
    enableDamping,
    dampingCoeffB,
    state.periodSeconds,
  ]);

  const handleReset = () => {
    setIsPlaying(false);
    setTimeSeconds(0);
    setOscillatorType('spring');
    setMassKg(1.0);
    setSpringConstantK(40);
    setPendulumLengthM(1.0);
    setGravityMps2(9.8);
    setAmplitudeCm(10);
    setInitialPhaseDeg(0);
    setEnableDamping(false);
    setDampingCoeffB(0.25);
    setSimSpeed(1.0);
  };

  const handleRecordSnapshot = () => {
    setSnapshots(prev => [
      ...prev,
      {
        id: prev.length + 1,
        model: oscillatorType === 'spring' ? 'Con lắc lò xo' : 'Con lắc đơn',
        t: state.timeSeconds,
        xCm: state.displacementCm,
        vMps: state.velocityMps,
        aMps2: state.accelerationMps2,
        epJ: state.potentialEnergyJ,
        ekJ: state.kineticEnergyJ,
        etotJ: state.totalMechanicalEnergyJ,
      },
    ]);
  };

  // SVG coordinates for oscillator canvas
  const eqX = 290;
  const pxPerCm = 7.5;
  const massX = eqX + state.displacementCm * pxPerCm;
  const ampPx = state.amplitudeCm * pxPerCm;

  // Build spring coils from x = 60 to massX - 24
  const springPath = useMemo(() => {
    const startX = 60;
    const endX = Math.max(95, massX - 24);
    const coils = 12;
    const span = endX - startX;
    const step = span / (coils * 2);
    let d = `M ${startX} 125 `;
    for (let i = 1; i <= coils * 2; i++) {
      const cx = startX + i * step;
      const cy = i % 2 === 1 ? 107 : 143;
      d += `L ${cx.toFixed(1)} ${cy} `;
    }
    d += `L ${endX.toFixed(1)} 125`;
    return d;
  }, [massX]);

  // Simple pendulum angle for SVG rendering
  const pendAngleRad =
    oscillatorType === 'pendulum'
      ? state.displacementMeters / Math.max(0.1, state.pendulumLengthMeters)
      : 0;
  const pivotX = 290;
  const pivotY = 32;
  const rodPx = Math.min(165, Math.max(85, state.pendulumLengthMeters * 115));
  const bobX = pivotX + rodPx * Math.sin(pendAngleRad);
  const bobY = pivotY + rodPx * Math.cos(pendAngleRad);

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Top Presets & Model Selector */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1">
            Mô hình Dao động:
          </span>
          <button
            type="button"
            onClick={() => {
              setOscillatorType('spring');
              setTimeSeconds(0);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              oscillatorType === 'spring'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Con lắc lò xo (ω = √(k/m))
          </button>
          <button
            type="button"
            onClick={() => {
              setOscillatorType('pendulum');
              setAmplitudeCm(12);
              setPendulumLengthM(1.0);
              setTimeSeconds(0);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              oscillatorType === 'pendulum'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Con lắc đơn (ω = √(g/L))
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-500">Cấu hình mẫu:</span>
          <button
            type="button"
            onClick={() => {
              setOscillatorType('spring');
              setMassKg(1.0);
              setSpringConstantK(100);
              setAmplitudeCm(10);
              setInitialPhaseDeg(0);
              setEnableDamping(false);
              setTimeSeconds(0);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-sky-50 hover:text-sky-700"
          >
            Lò xo chuẩn (m=1kg, k=100N/m)
          </button>
          <button
            type="button"
            onClick={() => {
              setOscillatorType('pendulum');
              setPendulumLengthM(0.98);
              setGravityMps2(9.8);
              setAmplitudeCm(10);
              setInitialPhaseDeg(0);
              setEnableDamping(false);
              setTimeSeconds(0);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
          >
            Con lắc giây (L=0.98m, T≈2.0s)
          </button>
          <button
            type="button"
            onClick={() => {
              setEnableDamping(prev => !prev);
              setTimeSeconds(0);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
              enableDamping
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {enableDamping ? '⚡ Đang bật Tắt dần (b > 0)' : 'So sánh Dao động tắt dần'}
          </button>
        </div>
      </div>

      {/* Main Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Zone: Interactive SVG Stage + Readouts */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  {oscillatorType === 'spring'
                    ? 'Mô phỏng Con lắc lò xo ngang — Vectơ v(t) & a(t)'
                    : 'Mô phỏng Con lắc đơn — Xấp xỉ góc nhỏ α₀ ≤ 10°'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {oscillatorType === 'pendulum' && (
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                      state.isSmallAngleApproximationValid
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {state.isSmallAngleApproximationValid
                      ? `● Góc nhỏ hợp lệ: α₀ = ${(state.pendulumAngularAmplitudeDeg ?? 0).toFixed(1)}° ≤ 10°`
                      : `▲ Cảnh báo góc lớn: α₀ = ${(state.pendulumAngularAmplitudeDeg ?? 0).toFixed(1)}° > 10° (lệch khỏi SHM lý tưởng)`}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-md bg-slate-800 text-sky-300 font-mono text-xs">
                  t = {state.timeSeconds.toFixed(2)} s
                </span>
              </div>
            </div>

            <svg viewBox="0 0 560 250" className="w-full h-auto bg-slate-950/70 rounded-xl border border-slate-800">
              {/* Coordinate Grid */}
              <defs>
                <pattern id="shmGrid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path
                    d="M 28 0 L 0 0 0 28"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="0.8"
                  />
                </pattern>
              </defs>
              <rect width="560" height="250" fill="url(#shmGrid)" />

              {oscillatorType === 'spring' ? (
                <>
                  {/* Track & Fixed Left Wall */}
                  <line x1="50" y1="152" x2="520" y2="152" stroke="#475569" strokeWidth="3" />
                  <rect x="44" y="85" width="16" height="68" fill="#334155" rx="2" />
                  {/* Equilibrium & Turning Point Markers (-A, O, +A) */}
                  <line
                    x1={eqX}
                    y1="55"
                    x2={eqX}
                    y2="185"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  <text x={eqX} y="46" fill="#38bdf8" fontSize="11" fontWeight="700" textAnchor="middle">
                    VTCB O (x = 0)
                  </text>

                  <line
                    x1={eqX - ampPx}
                    y1="75"
                    x2={eqX - ampPx}
                    y2="180"
                    stroke="#fb7185"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={eqX - ampPx}
                    y="196"
                    fill="#fb7185"
                    fontSize="10"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    -A ({-state.amplitudeCm.toFixed(1)} cm)
                  </text>

                  <line
                    x1={eqX + ampPx}
                    y1="75"
                    x2={eqX + ampPx}
                    y2="180"
                    stroke="#fb7185"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={eqX + ampPx}
                    y="196"
                    fill="#fb7185"
                    fontSize="10"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    +A (+{state.amplitudeCm.toFixed(1)} cm)
                  </text>

                  {/* Spring Coils */}
                  <path
                    d={springPath}
                    fill="none"
                    stroke="#94a3b8"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Oscillating Mass Block */}
                  <rect
                    x={massX - 24}
                    y="101"
                    width="48"
                    height="48"
                    rx="8"
                    fill="#0284c7"
                    stroke="#bae6fd"
                    strokeWidth="2"
                  />
                  <text
                    x={massX}
                    y="129"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="800"
                    textAnchor="middle"
                  >
                    {state.massKg.toFixed(1)}kg
                  </text>

                  {/* Velocity Vector v(t) (Emerald) */}
                  <SvgArrow
                    x1={massX}
                    y1={86}
                    x2={massX + state.velocityMps * 65}
                    y2={86}
                    color="#34d399"
                    label="v"
                  />

                  {/* Acceleration / Restoring Force Vector a(t) (Amber) */}
                  <SvgArrow
                    x1={massX}
                    y1={66}
                    x2={massX + state.accelerationMps2 * 10}
                    y2={66}
                    color="#fbbf24"
                    label="a, F_kv"
                  />
                </>
              ) : (
                <>
                  {/* Ceiling Support & Vertical Equilibrium Line */}
                  <line x1="180" y1="32" x2="400" y2="32" stroke="#64748b" strokeWidth="4" />
                  <line
                    x1={pivotX}
                    y1={pivotY}
                    x2={pivotX}
                    y2="220"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                  <text x={pivotX} y="236" fill="#38bdf8" fontSize="11" fontWeight="700" textAnchor="middle">
                    VTCB O (s = 0, α = 0°)
                  </text>

                  {/* Pendulum Rod & Bob */}
                  <line
                    x1={pivotX}
                    y1={pivotY}
                    x2={bobX}
                    y2={bobY}
                    stroke="#cbd5e1"
                    strokeWidth="2.5"
                  />
                  <circle cx={pivotX} cy={pivotY} r="5" fill="#94a3b8" />
                  <circle
                    cx={bobX}
                    cy={bobY}
                    r="18"
                    fill="#4f46e5"
                    stroke="#c7d2fe"
                    strokeWidth="2.5"
                  />
                  <text
                    x={bobX}
                    y={bobY + 4}
                    fill="#ffffff"
                    fontSize="10"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    m
                  </text>

                  {/* Velocity & Restoring Tangential Acceleration Vectors */}
                  <SvgArrow
                    x1={bobX}
                    y1={bobY}
                    x2={bobX + state.velocityMps * 75}
                    y2={bobY}
                    color="#34d399"
                    label="v"
                  />
                  <SvgArrow
                    x1={bobX}
                    y1={bobY - 24}
                    x2={bobX + state.accelerationMps2 * 12}
                    y2={bobY - 24}
                    color="#fbbf24"
                    label="a_tiếp"
                  />
                </>
              )}

              {/* Bottom Legend inside SVG */}
              <text x="18" y="236" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                ω₀ = {state.angularFrequencyRadPerSec.toFixed(2)} rad/s | T₀ = {state.periodSeconds.toFixed(3)} s | {state.enableDamping ? `ω_d = ${state.dampedAngularFrequencyRadPerSec.toFixed(2)} rad/s (γ = ${state.dampingRateGammaPerSec.toFixed(2)} s⁻¹)` : `f₀ = ${state.frequencyHz.toFixed(3)} Hz`}
              </text>
            </svg>

            {/* Playback Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying(p => !p)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    isPlaying
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-sky-500 text-white hover:bg-sky-400'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Tạm dừng' : 'Chạy mô phỏng'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setTimeSeconds(prev => prev + state.periodSeconds / 8);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700"
                >
                  <StepForward className="w-3.5 h-3.5" /> Bước T/8
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Đặt lại (Reset)
                </button>
              </div>
              <button
                type="button"
                onClick={handleRecordSnapshot}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500"
              >
                <Plus className="w-3.5 h-3.5" /> Ghi điểm đo
              </button>
            </div>
          </div>

          {/* Real-Time Numerical Readout Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">
                {state.enableDamping ? 'Chu kỳ T_d & Tần số ω_d (Tắt dần)' : 'Chu kỳ riêng T₀ & Tần số góc ω₀'}
              </div>
              <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                {state.enableDamping && state.dampedPeriodSeconds
                  ? `T_d = ${state.dampedPeriodSeconds.toFixed(3)} s`
                  : `T₀ = ${state.periodSeconds.toFixed(3)} s`}
              </div>
              <div className="text-[11px] text-sky-700 font-mono">
                {state.enableDamping
                  ? `ω_d = ${state.dampedAngularFrequencyRadPerSec.toFixed(2)} (ω₀=${state.angularFrequencyRadPerSec.toFixed(2)}) rad/s`
                  : `ω₀ = ${state.angularFrequencyRadPerSec.toFixed(2)} rad/s · f₀ = ${state.frequencyHz.toFixed(2)} Hz`}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Li độ tức thời x(t)</div>
              <div className="text-base font-bold text-sky-700 font-mono mt-0.5">
                {state.displacementCm >= 0 ? '+' : ''}
                {state.displacementCm.toFixed(2)} cm
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                Biên độ A = {state.amplitudeCm.toFixed(1)} cm
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Vận tốc v(t) & Gia tốc a(t)</div>
              <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                v = {(state.velocityMps * 100).toFixed(1)} cm/s
              </div>
              <div className="text-[11px] text-amber-700 font-mono">
                a = {state.accelerationMps2.toFixed(2)} m/s² (F_kv = {state.restoringForceN.toFixed(2)} N)
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Cơ năng E = E_p + E_k</div>
              <div className="text-base font-bold text-indigo-700 font-mono mt-0.5">
                E = {state.totalMechanicalEnergyJ.toFixed(4)} J
              </div>
              <div className="text-[11px] text-slate-600 font-mono">
                E_p={state.potentialEnergyJ.toFixed(3)}J · E_k={state.kineticEnergyJ.toFixed(3)}J
              </div>
            </div>
          </div>
        </div>

        {/* Right Zone: Parameter Controls & Safeguards */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h4 className="text-sm font-bold text-slate-900">Thông số Điều khiển Hệ Dao động</h4>
            </div>
            <span className="text-xs font-mono text-slate-500">SI / Chuẩn THPT</span>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Biên độ dao động A:</span>
                <span className="font-mono text-sky-700">{amplitudeCm.toFixed(1)} cm ({amplitudeMeters.toFixed(3)} m)</span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                step={0.5}
                value={amplitudeCm}
                onChange={e => setAmplitudeCm(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khối lượng vật nặng m:</span>
                <span className="font-mono text-sky-700">{massKg.toFixed(2)} kg</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={5.0}
                step={0.1}
                value={massKg}
                onChange={e => setMassKg(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            {oscillatorType === 'spring' ? (
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Độ cứng lò xo k:</span>
                  <span className="font-mono text-sky-700">{springConstantK.toFixed(0)} N/m</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={springConstantK}
                  onChange={e => setSpringConstantK(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
            ) : (
              <>
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Chiều dài dây treo L:</span>
                    <span className="font-mono text-indigo-700">{pendulumLengthM.toFixed(2)} m</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.5}
                    step={0.02}
                    value={pendulumLengthM}
                    onChange={e => setPendulumLengthM(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Gia tốc trọng trường g:</span>
                    <span className="font-mono text-indigo-700">{gravityMps2.toFixed(2)} m/s²</span>
                  </div>
                  <input
                    type="range"
                    min={1.6}
                    max={24.8}
                    step={0.1}
                    value={gravityMps2}
                    onChange={e => setGravityMps2(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </>
            )}

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Pha ban đầu φ:</span>
                <span className="font-mono text-slate-700">
                  {initialPhaseDeg}° ({initialPhaseRad.toFixed(2)} rad)
                </span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                step={15}
                value={initialPhaseDeg}
                onChange={e => setInitialPhaseDeg(Number(e.target.value))}
                className="w-full accent-slate-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Thời điểm khảo sát t (Scrubber):</span>
                <span className="font-mono text-emerald-700">{timeSeconds.toFixed(2)} s</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={0.02}
                value={timeSeconds}
                onChange={e => {
                  setIsPlaying(false);
                  setTimeSeconds(Number(e.target.value));
                }}
                className="w-full accent-emerald-600"
              />
            </div>

            {enableDamping && (
              <div>
                <div className="flex justify-between text-xs font-semibold text-amber-800 mb-1">
                  <span>Hệ số cản môi trường b (Tắt dần):</span>
                  <span className="font-mono">{dampingCoeffB.toFixed(2)} N·s/m</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1.5}
                  step={0.05}
                  value={dampingCoeffB}
                  onChange={e => setDampingCoeffB(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Tốc độ mô phỏng:</span>
                <span className="font-mono">{simSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.5}
                step={0.1}
                value={simSpeed}
                onChange={e => setSimSpeed(Number(e.target.value))}
                className="w-full accent-slate-600"
              />
            </div>
          </div>

          {/* Scientific Safeguard Callout */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 space-y-1">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-sky-600" />
              Điều kiện áp dụng Mô hình Khoa học:
            </div>
            <p>
              • <strong>Con lắc lò xo:</strong> Giả thiết lò xo nhẹ, biến dạng trong giới hạn đàn hồi tuyến tính Hooke (F_kv = -kx); chu kỳ T = 2π√(m/k) không phụ thuộc biên độ A.
            </p>
            <p>
              • <strong>Con lắc đơn:</strong> Dao động chỉ tuần hoàn điều hòa với T = 2π√(L/g) khi góc lệch cực đại nhỏ (α₀ ≤ 10° để sin α ≈ α). Chu kỳ không phụ thuộc khối lượng m.
            </p>
          </div>
        </div>
      </div>

      {/* Synchronized Kinematics & Energy Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
            Đồ thị Li độ x(t) (cm), Vận tốc v(t) (cm/s) & Gia tốc a(t) (m/s²)
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine x={Number(timeSeconds.toFixed(2))} stroke="#0f172a" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="xCm"
                  name="Li độ x (cm)"
                  stroke="#0284c7"
                  strokeWidth={2.2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="vCmPs"
                  name="Vận tốc v (cm/s)"
                  stroke="#10b981"
                  strokeWidth={1.8}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="aMps2"
                  name="Gia tốc a (m/s²)"
                  stroke="#f59e0b"
                  strokeWidth={1.8}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
            Đồ thị Chuyển hóa Thế năng E_p(t), Động năng E_k(t) & Cơ năng E (J)
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine x={Number(timeSeconds.toFixed(2))} stroke="#0f172a" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="Ep"
                  name="Thế năng E_p (J)"
                  stroke="#f97316"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="Ek"
                  name="Động năng E_k (J)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="Etotal"
                  name="Cơ năng E_tp (J)"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recorded Measurement Table */}
      {snapshots.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Bảng Số liệu Thực nghiệm Ghi nhận ({snapshots.length} lần đo)
            </h4>
            <button
              type="button"
              onClick={() => setSnapshots([])}
              className="flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
            >
              <Trash2 className="w-3.5 h-3.5" /> Xóa bảng
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-3">Lần</th>
                  <th className="py-2 px-3">Hệ dao động</th>
                  <th className="py-2 px-3">t (s)</th>
                  <th className="py-2 px-3">x (cm)</th>
                  <th className="py-2 px-3">v (m/s)</th>
                  <th className="py-2 px-3">a (m/s²)</th>
                  <th className="py-2 px-3">E_p (J)</th>
                  <th className="py-2 px-3">E_k (J)</th>
                  <th className="py-2 px-3">E_tp (J)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {snapshots.map(row => (
                  <tr key={row.id}>
                    <td className="py-2 px-3 font-bold">{row.id}</td>
                    <td className="py-2 px-3 font-sans">{row.model}</td>
                    <td className="py-2 px-3">{row.t.toFixed(2)}</td>
                    <td className="py-2 px-3">{row.xCm.toFixed(2)}</td>
                    <td className="py-2 px-3">{row.vMps.toFixed(3)}</td>
                    <td className="py-2 px-3">{row.aMps2.toFixed(2)}</td>
                    <td className="py-2 px-3">{row.epJ.toFixed(4)}</td>
                    <td className="py-2 px-3">{row.ekJ.toFixed(4)}</td>
                    <td className="py-2 px-3 font-bold text-indigo-700">{row.etotJ.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pedagogical Inquiry Deck */}
      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Nếu tăng khối lượng vật nặng m lên gấp 4 lần (giữ nguyên độ cứng k của con lắc lò xo và giữ nguyên chiều dài dây L của con lắc đơn), chu kỳ T của hai hệ thay đổi như thế nào?"
        hypothesisOptions={[
          'Chu kỳ của cả con lắc lò xo và con lắc đơn đều tăng gấp 2 lần',
          'Chu kỳ con lắc lò xo tăng gấp 2 lần (T = 2π√(m/k)), còn chu kỳ con lắc đơn không đổi (T = 2π√(L/g))',
          'Chu kỳ con lắc lò xo giảm đi một nửa, còn chu kỳ con lắc đơn tăng gấp 4 lần',
        ]}
        recommendedHypothesisIndex={1}
        questions={[
          {
            id: 'shm_q1',
            question:
              'Trong dao động điều hòa, độ lệch pha giữa vận tốc v(t) và gia tốc a(t) so với li độ x(t) lần lượt là:',
            options: [
              'v sớm pha π/2 so với x; a ngược pha (lệch pha π) so với x',
              'v cùng pha với x; a vuông pha với x',
              'v trễ pha π/2 so với x; a cùng pha với x',
              'v ngược pha với x; a sớm pha π/2 so với x',
            ],
            correctIndex: 0,
            explanation:
              'Từ x = Acos(ωt+φ) ⇒ v = -Aωsin(ωt+φ) = Aωcos(ωt+φ+π/2) (sớm pha π/2) và a = -ω²x = Aω²cos(ωt+φ+π) (ngược pha với x).',
          },
          {
            id: 'shm_q2',
            question:
              'Khi con lắc lò xo dao động điều hòa với tần số f, động năng E_k và thế năng E_p biến thiên tuần hoàn với tần số bằng bao nhiêu?',
            options: ['f / 2', 'f', '2f (chu kỳ T/2)', '4f'],
            correctIndex: 2,
            explanation:
              'Do E_p = ½kA²cos²(ωt+φ) = ¼kA²[1 + cos(2ωt+2φ)], động năng và thế năng biến thiên tuần hoàn với tần số góc 2ω, tần số f_nl = 2f và chu kỳ T/2.',
          },
        ]}
        conclusionSummary={[
          'Li độ x, vận tốc v và gia tốc a biến thiên điều hòa cùng chu kỳ T nhưng lệch pha nhau: v sớm pha π/2 so với x, a ngược pha với x (a = -ω²x).',
          'Chu kỳ con lắc lò xo T = 2π√(m/k) chỉ phụ thuộc m và k; chu kỳ con lắc đơn góc nhỏ T = 2π√(L/g) chỉ phụ thuộc L và g, không phụ thuộc m và biên độ A.',
          'Trong dao động điều hòa không ma sát, cơ năng E = E_k + E_p = ½kA² = ½mω²A² luôn bảo toàn và tỉ lệ thuận với bình phương biên độ A².',
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXPERIMENT #28: SOUND WAVES, SPEED OF SOUND & ACOUSTIC RESONANCE
// ============================================================================
const SoundWavesAndResonanceLab: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('introductory');
  const [medium, setMedium] = useState<AcousticMediumId>('air');
  const [airTempC, setAirTempC] = useState<number>(20);
  const [frequencyHz, setFrequencyHz] = useState<number>(343);
  const [amplitudeMm, setAmplitudeMm] = useState<number>(6);
  const [resonatorLengthM, setResonatorLengthM] = useState<number>(0.85);
  const [boundaryCondition, setBoundaryCondition] =
    useState<AcousticBoundaryCondition>('pipe_open_closed');
  const [modeIndexN, setModeIndexN] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [timeSeconds, setTimeSeconds] = useState<number>(0);

  const state = useMemo(
    () =>
      calculateSoundWaveAndResonance({
        medium,
        airTemperatureC: airTempC,
        frequencyHz,
        amplitudeMm,
        resonatorLengthMeters: resonatorLengthM,
        boundaryCondition,
        modeIndexN,
        timeSeconds,
      }),
    [medium, airTempC, frequencyHz, amplitudeMm, resonatorLengthM, boundaryCondition, modeIndexN, timeSeconds]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setTimeSeconds(prev => prev + 0.0004);
    }, 30);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const handleReset = () => {
    setIsPlaying(false);
    setMedium('air');
    setAirTempC(20);
    setFrequencyHz(343);
    setAmplitudeMm(6);
    setResonatorLengthM(0.85);
    setBoundaryCondition('pipe_open_closed');
    setModeIndexN(1);
    setTimeSeconds(0);
  };

  // Longitudinal particle positions & standing wave profile
  const particles = useMemo(() => {
    const cols = 22;
    const rows = 4;
    const list: { cx: number; cy: number; dispPx: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const eqX = 45 + (c / (cols - 1)) * 470;
        const eqY = 38 + r * 18;
        const normX = (c / (cols - 1)) * 2.0; // 2 meters view window
        const phase = state.canPropagate
          ? state.waveNumberRadPerMeter * normX - state.angularFrequencyRadPerSec * timeSeconds
          : 0;
        const dispPx = state.canPropagate ? amplitudeMm * 1.8 * Math.cos(phase) : 0;
        list.push({ cx: eqX + dispPx, cy: eqY, dispPx });
      }
    }
    return list;
  }, [state, amplitudeMm, timeSeconds]);

  // Standing wave envelope path in resonator tube [x: 60..500]
  const standingPaths = useMemo(() => {
    if (!state.canPropagate) return { upper: 'M 60 190 L 500 190', lower: 'M 60 190 L 500 190', live: 'M 60 190 L 500 190' };
    const startX = 60;
    const spanPx = 440;
    const centerY = 190;
    const maxAmpPx = Math.min(34, Math.max(12, amplitudeMm * 4));
    const steps = 90;
    let upper = '';
    let lower = '';
    let live = '';
    const timeFactor = Math.cos(state.angularFrequencyRadPerSec * timeSeconds);

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps; // 0..1 along L
      const px = startX + frac * spanPx;
      let spatialEnv = 0;
      if (boundaryCondition === 'string_both_fixed') {
        spatialEnv = Math.sin(modeIndexN * Math.PI * frac);
      } else if (boundaryCondition === 'pipe_open_open') {
        spatialEnv = Math.cos(modeIndexN * Math.PI * frac);
      } else {
        // pipe_open_closed: Node at x=0 (closed), Antinode at x=L (open)
        spatialEnv = Math.sin(((2 * modeIndexN - 1) * Math.PI * frac) / 2);
      }
      const yUp = centerY - Math.abs(spatialEnv) * maxAmpPx;
      const yLow = centerY + Math.abs(spatialEnv) * maxAmpPx;
      const yLive = centerY - spatialEnv * maxAmpPx * timeFactor;
      upper += `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${yUp.toFixed(1)} `;
      lower += `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${yLow.toFixed(1)} `;
      live += `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${yLive.toFixed(1)} `;
    }
    return { upper, lower, live };
  }, [state, boundaryCondition, modeIndexN, amplitudeMm, timeSeconds]);

  // Oscilloscope waveform data (2.5 periods)
  const oscilloscopeData = useMemo(() => {
    const maxTms = Math.max(2, state.periodMs * 2.5);
    const pts = [];
    for (let i = 0; i <= 75; i++) {
      const tMs = (i / 75) * maxTms;
      const yVal = state.canPropagate
        ? amplitudeMm * Math.cos(2 * Math.PI * state.frequencyHz * (tMs / 1000))
        : 0;
      pts.push({
        tMs: Number(tMs.toFixed(2)),
        yMm: Number(yVal.toFixed(3)),
      });
    }
    return pts;
  }, [state.periodMs, state.frequencyHz, state.canPropagate, amplitudeMm]);

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Medium & Boundary Condition Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Môi trường truyền âm:
          </span>
          {(
            [
              { id: 'air', label: `Không khí (${airTempC}°C)` },
              { id: 'water', label: 'Nước (1480 m/s)' },
              { id: 'steel', label: 'Thép (5960 m/s)' },
              { id: 'vacuum', label: 'Chân không (0 m/s)' },
            ] as { id: AcousticMediumId; label: string }[]
          ).map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMedium(m.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                medium === m.id
                  ? m.id === 'vacuum'
                    ? 'bg-rose-600 text-white'
                    : 'bg-teal-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Hệ Cộng hưởng:
          </span>
          {(
            [
              { id: 'pipe_open_closed', label: 'Ống 1 đầu kín - 1 đầu hở' },
              { id: 'pipe_open_open', label: 'Ống 2 đầu hở' },
              { id: 'string_both_fixed', label: 'Dây 2 đầu cố định' },
            ] as { id: AcousticBoundaryCondition; label: string }[]
          ).map(b => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBoundaryCondition(b.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                boundaryCondition === b.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Zone Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-teal-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Sóng dọc (Nén – Dãn) & Ống Cộng hưởng Sóng dừng (L = {state.resonatorLengthMeters.toFixed(2)} m)
                </span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                  !state.canPropagate
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : state.isSourceAtResonance
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {!state.canPropagate
                  ? '⛔ Chân không: Không có hạt vật chất → Sóng âm không truyền được!'
                  : state.isSourceAtResonance
                  ? `★ CỘNG HƯỞNG ÂM HỌC (f ≈ f_${state.modeIndexN} = ${state.resonantFrequencyHz.toFixed(1)} Hz)`
                  : `Tần số cộng hưởng mode n=${state.modeIndexN}: f_n = ${state.resonantFrequencyHz.toFixed(1)} Hz`}
              </span>
            </div>

            <svg viewBox="0 0 560 255" className="w-full h-auto bg-slate-950/80 rounded-xl border border-slate-800">
              {/* Top Zone: Longitudinal Particle Compression & Rarefaction */}
              <text x="20" y="20" fill="#94a3b8" fontSize="10" fontWeight="700">
                1. SÓNG DỌC: DAO ĐỘNG PHẦN TỬ MÔI TRƯỜNG CÙNG PHƯƠNG TRUYỀN SÓNG (NÉN / DÃN)
              </text>
              <rect
                x="35"
                y="26"
                width="490"
                height="78"
                rx="6"
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="1.5"
              />
              {particles.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.cx}
                  cy={pt.cy}
                  r="3.2"
                  fill={Math.abs(pt.dispPx) > amplitudeMm * 0.9 ? '#2dd4bf' : '#38bdf8'}
                />
              ))}

              {/* Bottom Zone: Acoustic Standing-Wave Resonator Tube */}
              <text x="20" y="128" fill="#94a3b8" fontSize="10" fontWeight="700">
                2. SÓNG DỪNG CỘNG HƯỞNG ({boundaryCondition === 'pipe_open_closed' ? `Ống 1 kín 1 hở — Họa âm lẻ m = ${state.harmonicMultipleM}` : boundaryCondition === 'pipe_open_open' ? `Ống 2 đầu hở — Mode n = ${state.modeIndexN}` : `Dây 2 đầu cố định — Mode n = ${state.modeIndexN}`})
              </text>

              {/* Tube Walls */}
              <line x1="60" y1="145" x2="500" y2="145" stroke="#64748b" strokeWidth="3" />
              <line x1="60" y1="235" x2="500" y2="235" stroke="#64748b" strokeWidth="3" />
              {boundaryCondition !== 'pipe_open_open' && (
                <line x1="60" y1="145" x2="60" y2="235" stroke="#f43f5e" strokeWidth="5" />
              )}
              {boundaryCondition === 'string_both_fixed' && (
                <line x1="500" y1="145" x2="500" y2="235" stroke="#f43f5e" strokeWidth="5" />
              )}

              {/* Standing Wave Envelope & Live Profile */}
              <path
                d={standingPaths.upper}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <path
                d={standingPaths.lower}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <path d={standingPaths.live} fill="none" stroke="#2dd4bf" strokeWidth="2.8" />

              {/* Node (N) and Antinode (A) Markers */}
              {state.nodePositionsMeters.map((posM, idx) => {
                const px = 60 + (posM / state.resonatorLengthMeters) * 440;
                return (
                  <g key={`n_${idx}`}>
                    <circle cx={px} cy={190} r="4.5" fill="#f43f5e" />
                    <text
                      x={px}
                      y={248}
                      fill="#fb7185"
                      fontSize="9"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      N ({posM.toFixed(2)}m)
                    </text>
                  </g>
                );
              })}
              {state.antinodePositionsMeters.map((posM, idx) => {
                const px = 60 + (posM / state.resonatorLengthMeters) * 440;
                return (
                  <g key={`a_${idx}`}>
                    <circle cx={px} cy={190} r="4.5" fill="#34d399" />
                    <text
                      x={px}
                      y={140}
                      fill="#34d399"
                      fontSize="9"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      A ({posM.toFixed(2)}m)
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying(p => !p)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                    isPlaying ? 'bg-amber-500 text-slate-950' : 'bg-teal-500 text-white'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Tạm dừng' : 'Phát sóng âm'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (state.resonantFrequencyHz > 0) {
                      setFrequencyHz(Number(state.resonantFrequencyHz.toFixed(1)));
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-500"
                >
                  Đồng bộ tần số cộng hưởng (f = f_n)
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
                </button>
              </div>
            </div>
          </div>

          {/* Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Tốc độ truyền âm v</div>
              <div className="text-base font-bold text-teal-700 font-mono mt-0.5">
                {state.waveSpeedMps.toFixed(1)} m/s
              </div>
              <div className="text-[11px] text-slate-500">{state.mediumNameVi}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Bước sóng λ = v / f</div>
              <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                {state.wavelengthMeters.toFixed(3)} m
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                Chu kỳ T = {state.periodMs.toFixed(2)} ms
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Tần số cộng hưởng f_n</div>
              <div className="text-base font-bold text-indigo-700 font-mono mt-0.5">
                {state.resonantFrequencyHz.toFixed(1)} Hz
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                Họa âm bậc m = {state.harmonicMultipleM} (f₁ = {state.fundamentalFrequencyHz.toFixed(1)} Hz)
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Mức cường độ âm L & Sóng dừng</div>
              <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                {state.canPropagate ? `L = ${state.soundIntensityLevelDb.toFixed(1)} dB` : '0.0 dB (Chân không)'}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {state.nodeCount} Nút · {state.antinodeCount} Bụng (I₀=10⁻¹² W/m²)
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-600" />
              <h4 className="text-sm font-bold text-slate-900">Thông số Nguồn âm & Ống Cộng hưởng</h4>
            </div>
          </div>

          <div className="space-y-3.5">
            {medium === 'air' && (
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Nhiệt độ không khí T_C (v ≈ 331 + 0.6·T_C):</span>
                  <span className="font-mono text-teal-700">
                    {airTempC}°C ⇒ v = {state.waveSpeedMps.toFixed(1)} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={50}
                  step={1}
                  value={airTempC}
                  onChange={e => setAirTempC(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Tần số nguồn âm f:</span>
                <span className="font-mono text-teal-700">{frequencyHz.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={50}
                max={2000}
                step={1}
                value={frequencyHz}
                onChange={e => setFrequencyHz(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Chiều dài ống / dây cộng hưởng L:</span>
                <span className="font-mono text-indigo-700">{resonatorLengthM.toFixed(2)} m</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.0}
                step={0.05}
                value={resonatorLengthM}
                onChange={e => setResonatorLengthM(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Bậc mode sóng dừng n:</span>
                <span className="font-mono text-indigo-700">
                  n = {modeIndexN} (Họa âm m = {state.harmonicMultipleM})
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={modeIndexN}
                onChange={e => setModeIndexN(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Biên độ dao động A:</span>
                <span className="font-mono">{amplitudeMm} mm</span>
              </div>
              <input
                type="range"
                min={2}
                max={12}
                step={1}
                value={amplitudeMm}
                onChange={e => setAmplitudeMm(Number(e.target.value))}
                className="w-full accent-slate-600"
              />
            </div>
          </div>

          {/* Harmonic Spectrum Table */}
          <div className="pt-2 border-t border-slate-100">
            <div className="text-xs font-bold text-slate-700 mb-2">
              Phổ 5 Mode Cộng hưởng đầu tiên (L = {state.resonatorLengthMeters.toFixed(2)} m):
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-1.5 px-2">Mode n</th>
                    <th className="py-1.5 px-2">Bậc họa âm m</th>
                    <th className="py-1.5 px-2">f_n (Hz)</th>
                    <th className="py-1.5 px-2">λ_n (m)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {state.firstFiveResonantFrequenciesHz.map(row => (
                    <tr
                      key={row.modeN}
                      className={row.modeN === modeIndexN ? 'bg-indigo-50/80 font-bold text-indigo-900' : ''}
                    >
                      <td className="py-1.5 px-2">n = {row.modeN}</td>
                      <td className="py-1.5 px-2">{row.harmonicM}f₁</td>
                      <td className="py-1.5 px-2">{row.freqHz.toFixed(1)} Hz</td>
                      <td className="py-1.5 px-2">{row.wavelengthM.toFixed(3)} m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Oscilloscope Graph */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
          Màn hình Dao động ký điện tử (Oscilloscope): Tín hiệu Sóng âm y(t) theo thời gian (ms) — T = 1/f = {state.periodMs.toFixed(2)} ms
        </h4>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={oscilloscopeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="tMs" unit=" ms" tick={{ fontSize: 11 }} />
              <YAxis unit=" mm" tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="yMm"
                name="Li độ dao động âm y(t) (mm)"
                stroke="#0d9488"
                strokeWidth={2.3}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pedagogical Inquiry Deck */}
      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Với cùng một chiều dài ống khí L và cùng tốc độ truyền âm v, tần số âm cơ bản f₁ của ống khí một đầu kín - một đầu hở bằng bao nhiêu lần tần số âm cơ bản của ống khí hai đầu hở?"
        hypothesisOptions={[
          'Bằng nhau (f₁_kín-hở = f₁_hở-hở)',
          'Bằng một nửa: f₁_kín-hở = v/(4L) = ½ · [v/(2L)] = ½ · f₁_hở-hở và chỉ có các họa âm bậc lẻ (1, 3, 5...)',
          'Gấp đôi: f₁_kín-hở = 2 · f₁_hở-hở',
        ]}
        recommendedHypothesisIndex={1}
        questions={[
          {
            id: 'snd_q1',
            question:
              'Ở nhiệt độ T_C = 20°C, tốc độ truyền âm trong không khí xấp xỉ v = 331 + 0.6×20 = 343 m/s. Nếu âm thoa phát ra tần số f = 686 Hz thì bước sóng λ là:',
            options: ['0.25 m', '0.50 m', '1.00 m', '2.00 m'],
            correctIndex: 1,
            explanation: 'Áp dụng công thức λ = v / f = 343 / 686 = 0.50 m.',
          },
          {
            id: 'snd_q2',
            question:
              'Vì sao chuông điện đặt trong bình hút chân không lại không nghe thấy tiếng kêu mặc dù búa gõ vẫn đập vào chuông?',
            options: [
              'Vì tần số âm bị giảm về 0 Hz',
              'Vì sóng âm là sóng cơ học cần môi trường vật chất đàn hồi để lan truyền các biến dạng nén - dãn; chân không không truyền được sóng cơ',
              'Vì ánh sáng trong bình ngăn cản sóng âm',
              'Vì sóng âm biến thành sóng dừng trong chân không',
            ],
            correctIndex: 1,
            explanation:
              'Sóng cơ học (trong đó có sóng âm) đòi hỏi lực liên kết đàn hồi giữa các phần tử vật chất; trong chân không không có hạt vật chất nên v = 0 m/s.',
          },
        ]}
        conclusionSummary={[
          'Tốc độ truyền âm phụ thuộc vào bản chất và nhiệt độ môi trường: v_rắn > v_lỏng > v_khí; trong chân không sóng âm không truyền được.',
          'Bước sóng λ = v·T = v/f là quãng đường sóng truyền đi trong một chu kỳ T và cũng là khoảng cách ngắn nhất giữa hai điểm dao động cùng pha trên phương truyền sóng.',
          'Sóng dừng trên dây hai đầu cố định hoặc ống khí hai đầu hở có f_n = n·v/(2L) (n = 1, 2, 3...); ống khí một đầu kín - một đầu hở chỉ cộng hưởng ở các họa âm lẻ f_n = (2n-1)·v/(4L).',
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXPERIMENT #29: ELECTROMAGNETIC WAVES, SPECTRUM, PHOTON ENERGY & YOUNG SLIT
// ============================================================================
const EM_BAND_PRESETS: {
  id: EMSpectrumBandId;
  labelVi: string;
  defaultFreqHz: number;
  rangeLabel: string;
  color: string;
}[] = [
  { id: 'radio', labelVi: '1. Sóng Vô tuyến', defaultFreqHz: 1e8, rangeLabel: 'λ > 10 cm', color: '#0284c7' },
  { id: 'microwave', labelVi: '2. Sóng Vi ba', defaultFreqHz: 1e10, rangeLabel: '1 mm – 10 cm', color: '#0d9488' },
  { id: 'infrared', labelVi: '3. Hồng ngoại (IR)', defaultFreqHz: 3e13, rangeLabel: '760 nm – 1 mm', color: '#ea580c' },
  { id: 'visible', labelVi: '4. Khả kiến (380-760nm)', defaultFreqHz: 5.45e14, rangeLabel: '380 – 760 nm', color: '#16a34a' },
  { id: 'ultraviolet', labelVi: '5. Tử ngoại (UV)', defaultFreqHz: 3e15, rangeLabel: '10 – 380 nm', color: '#7c3aed' },
  { id: 'xray', labelVi: '6. Tia X (Rơn-ghen)', defaultFreqHz: 3e17, rangeLabel: '0.01 – 10 nm', color: '#4f46e5' },
  { id: 'gamma', labelVi: '7. Tia Gamma (γ)', defaultFreqHz: 3e20, rangeLabel: 'λ < 0.01 nm', color: '#e11d48' },
];

const ElectromagneticWavesAndSpectrumLab: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [logFreq, setLogFreq] = useState<number>(Math.log10(5.45e14)); // ~550 nm green light
  const [visibleWavelengthNm, setVisibleWavelengthNm] = useState<number>(550);
  const [inputMode, setInputMode] = useState<'spectrum_log' | 'visible_nm'>('visible_nm');
  const [electricFieldE0, setElectricFieldE0] = useState<number>(300);
  const [refractiveIndexN, setRefractiveIndexN] = useState<number>(1.0);
  const [slitSeparationMm, setSlitSeparationMm] = useState<number>(1.0);
  const [screenDistanceM, setScreenDistanceM] = useState<number>(2.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [phaseTick, setPhaseTick] = useState<number>(0);

  const state = useMemo(() => {
    if (inputMode === 'visible_nm') {
      return calculateElectromagneticWaveAndPhoton({
        wavelengthMeters: visibleWavelengthNm * 1e-9,
        electricFieldAmplitudeVPerM: electricFieldE0,
        refractiveIndexN,
        slitSeparationMm,
        screenDistanceMeters: screenDistanceM,
      });
    }
    return calculateElectromagneticWaveAndPhoton({
      frequencyHz: Math.pow(10, logFreq),
      electricFieldAmplitudeVPerM: electricFieldE0,
      refractiveIndexN,
      slitSeparationMm,
      screenDistanceMeters: screenDistanceM,
    });
  }, [inputMode, visibleWavelengthNm, logFreq, electricFieldE0, refractiveIndexN, slitSeparationMm, screenDistanceM]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setPhaseTick(prev => (prev + 0.18) % (2 * Math.PI));
    }, 35);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const handleSelectBandPreset = (freqHz: number, isVis: boolean) => {
    if (isVis) {
      setInputMode('visible_nm');
      setVisibleWavelengthNm(550);
    } else {
      setInputMode('spectrum_log');
      setLogFreq(Math.log10(freqHz));
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setInputMode('visible_nm');
    setVisibleWavelengthNm(550);
    setLogFreq(Math.log10(5.45e14));
    setElectricFieldE0(300);
    setRefractiveIndexN(1.0);
    setSlitSeparationMm(1.0);
    setScreenDistanceM(2.0);
    setPhaseTick(0);
  };

  // Generate 3D-projected orthogonal E_y and B_z waves along propagation axis x
  const emWaveGeometry = useMemo(() => {
    const startX = 65;
    const spanX = 430;
    const centerY = 120;
    const steps = 72;
    let ePath = '';
    let bPath = '';
    const vectors: { x: number; ey: number; bx: number; by: number }[] = [];

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const x = startX + frac * spanX;
      const angle = frac * 4 * Math.PI - phaseTick;
      const sinVal = Math.sin(angle);
      const ey = centerY - sinVal * 56;
      // 3D oblique projection for z-axis (magnetic field B_z): dx = -sinVal * 26, dy = +sinVal * 22
      const bx = x - sinVal * 26;
      const by = centerY + sinVal * 22;
      ePath += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${ey.toFixed(1)} `;
      bPath += `${i === 0 ? 'M' : 'L'} ${bx.toFixed(1)} ${by.toFixed(1)} `;
      if (i % 3 === 0) {
        vectors.push({ x, ey, bx, by });
      }
    }
    return { ePath, bPath, vectors };
  }, [phaseTick]);

  // Photon energy comparison across all 7 bands for bar chart
  const bandComparisonChartData = useMemo(() => {
    return EM_BAND_PRESETS.map(b => {
      const res = calculateElectromagneticWaveAndPhoton({ frequencyHz: b.defaultFreqHz });
      return {
        band: b.labelVi.replace(/^[0-9]+\.\s*/, ''),
        logFreq: Number(Math.log10(res.frequencyHz).toFixed(2)),
        logEnergyEv: Number(Math.log10(res.photonEnergyEv).toFixed(2)),
      };
    });
  }, []);

  return enhanceMathTree(
    <div className="space-y-6">
      {/* 7-Region Interactive EM Spectrum Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-indigo-600" />
            Thang Sóng Điện Từ (7 Miền Bức Xạ từ Sóng Vô tuyến đến Tia Gamma)
          </div>
          <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
            Miền hiện tại: {state.bandNameVi} (Bậc {state.bandOrderIndex}/7)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {EM_BAND_PRESETS.map(band => {
            const isActive = state.bandId === band.id;
            return (
              <button
                key={band.id}
                type="button"
                onClick={() => handleSelectBandPreset(band.defaultFreqHz, band.id === 'visible')}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs ring-2 ring-indigo-500/40'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-[11px] font-bold truncate">{band.labelVi}</div>
                <div className={`text-[10px] font-mono mt-0.5 ${isActive ? 'text-sky-300' : 'text-slate-500'}`}>
                  {band.rangeLabel}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                Cấu trúc Sóng ngang Điện từ: E ⊥ B ⊥ c (Dao động cùng pha, E₀ = c·B₀)
              </span>
              <span
                className="px-2.5 py-0.5 rounded-md text-xs font-bold border"
                style={{
                  backgroundColor: `${state.visibleColorHex}22`,
                  color: state.visibleColorHex,
                  borderColor: `${state.visibleColorHex}66`,
                }}
              >
                {state.isVisibleLight
                  ? `Ánh sáng khả kiến: ${state.visibleColorNameVi} (λ = ${state.wavelengthNm.toFixed(0)} nm)`
                  : state.bandNameVi}
              </span>
            </div>

            <svg viewBox="0 0 560 250" className="w-full h-auto bg-slate-950/80 rounded-xl border border-slate-800">
              {/* Orthogonal Axes (x: propagation c, y: Electric field E, z: Magnetic field B) */}
              <SvgArrow x1={45} y1={120} x2={530} y2={120} color="#94a3b8" label="c (x)" />
              <SvgArrow x1={65} y1={195} x2={65} y2={35} color="#38bdf8" label="E (y)" />
              <SvgArrow x1={95} y1={95} x2={30} y2={150} color="#f43f5e" label="B (z)" />

              {/* Field Vector Sticks */}
              {emWaveGeometry.vectors.map((v, i) => (
                <g key={i}>
                  <line x1={v.x} y1={120} x2={v.x} y2={v.ey} stroke="#38bdf8" strokeWidth="1.4" strokeOpacity="0.65" />
                  <line x1={v.x} y1={120} x2={v.bx} y2={v.by} stroke="#f43f5e" strokeWidth="1.4" strokeOpacity="0.65" />
                </g>
              ))}

              {/* Continuous E(x,t) and B(x,t) Waveforms */}
              <path d={emWaveGeometry.ePath} fill="none" stroke="#38bdf8" strokeWidth="2.6" />
              <path d={emWaveGeometry.bPath} fill="none" stroke="#f43f5e" strokeWidth="2.4" />

              {/* Young Double-Slit Fringe Preview Strip at Bottom */}
              <text x="20" y="214" fill="#cbd5e1" fontSize="10" fontWeight="700">
                MỞ RỘNG QUANG HỌC SÓNG — VÂN GIAO THOA KHE YOUNG (i = λD/a = {state.youngFringeSpacingMm.toFixed(3)} mm):
              </text>
              <rect x="20" y="220" width="520" height="20" rx="4" fill="#020617" stroke="#334155" />
              {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => {
                const cx = 280 + k * Math.min(55, Math.max(18, state.youngFringeSpacingMm * 22));
                return (
                  <g key={k}>
                    <rect
                      x={cx - 6}
                      y="221"
                      width="12"
                      height="18"
                      rx="2"
                      fill={state.isVisibleLight ? state.visibleColorHex : '#38bdf8'}
                      opacity={k === 0 ? 0.95 : 0.75}
                    />
                    <text x={cx} y="233" fill="#ffffff" fontSize="8" fontWeight="700" textAnchor="middle">
                      k={k}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying(p => !p)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                    isPlaying ? 'bg-amber-500 text-slate-950' : 'bg-sky-500 text-white'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Tạm dừng' : 'Lan truyền sóng E - B'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
                </button>
              </div>
              <div className="text-xs text-slate-300 font-mono">
                v = c/n = {state.phaseVelocityInMediumMps.toExponential(3)} m/s (n = {state.refractiveIndexN.toFixed(2)}, Phân cực phẳng E_y ⊥ B_z)
              </div>
            </div>
          </div>

          {/* Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Tần số f & Bước sóng λ₀, λ_n</div>
              <div className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                f = {state.frequencyHz.toExponential(2)} Hz
              </div>
              <div className="text-[11px] text-sky-700 font-mono">
                λ_n = {state.isVisibleLight ? `${state.mediumWavelengthNm.toFixed(1)} nm` : `${state.mediumWavelengthMeters.toExponential(2)} m`} (n={state.refractiveIndexN.toFixed(2)})
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Biên độ Trường E₀ & B₀ (Chân không)</div>
              <div className="text-sm font-bold text-sky-700 font-mono mt-0.5">
                E₀ = {state.electricFieldAmplitudeVPerM.toFixed(0)} V/m
              </div>
              <div className="text-[11px] text-rose-700 font-mono">
                B₀ = E₀/c = {(state.magneticFieldAmplitudeTesla * 1e6).toFixed(3)} μT
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Năng lượng Photon E = hf</div>
              <div className="text-sm font-bold text-indigo-700 font-mono mt-0.5">
                {state.photonEnergyEv >= 0.01 && state.photonEnergyEv <= 1000
                  ? `${state.photonEnergyEv.toFixed(3)} eV`
                  : `${state.photonEnergyEv.toExponential(2)} eV`}
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {state.photonEnergyJoules.toExponential(2)} J
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Mở rộng Giao thoa Young (i = λD/a)</div>
              <div className="text-sm font-bold text-emerald-700 font-mono mt-0.5">
                i = {state.youngFringeSpacingMm.toFixed(3)} mm
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                a={slitSeparationMm.toFixed(1)}mm · D={screenDistanceM.toFixed(1)}m
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-600" />
              <h4 className="text-sm font-bold text-slate-900">Điều khiển Phổ Sóng Điện Từ & Khe Young</h4>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Bước sóng ánh sáng nhìn thấy λ (380 – 760 nm):</span>
                <span className="font-mono font-bold" style={{ color: state.visibleColorHex }}>
                  {visibleWavelengthNm} nm ({state.visibleColorNameVi})
                </span>
              </div>
              <input
                type="range"
                min={380}
                max={760}
                step={5}
                value={visibleWavelengthNm}
                onChange={e => {
                  setInputMode('visible_nm');
                  setVisibleWavelengthNm(Number(e.target.value));
                }}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Quét toàn thang log₁₀(f [Hz]) (10⁶ Hz → 10²¹ Hz):</span>
                <span className="font-mono text-indigo-700">
                  10^{logFreq.toFixed(1)} Hz
                </span>
              </div>
              <input
                type="range"
                min={6}
                max={21}
                step={0.2}
                value={logFreq}
                onChange={e => {
                  setInputMode('spectrum_log');
                  setLogFreq(Number(e.target.value));
                }}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Biên độ cường độ điện trường E₀:</span>
                <span className="font-mono text-sky-700">{electricFieldE0} V/m</span>
              </div>
              <input
                type="range"
                min={50}
                max={1200}
                step={25}
                value={electricFieldE0}
                onChange={e => setElectricFieldE0(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khoảng cách hai khe Young a:</span>
                <span className="font-mono text-emerald-700">{slitSeparationMm.toFixed(2)} mm</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.1}
                value={slitSeparationMm}
                onChange={e => setSlitSeparationMm(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khoảng cách từ hai khe đến màn D:</span>
                <span className="font-mono text-emerald-700">{screenDistanceM.toFixed(1)} m</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={4.0}
                step={0.1}
                value={screenDistanceM}
                onChange={e => setScreenDistanceM(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Chiết suất môi trường truyền sóng n (v = c/n, λ_n = λ₀/n):</span>
                <span className="font-mono text-indigo-700">n = {refractiveIndexN.toFixed(2)}</span>
              </div>
              <div className="flex gap-1.5">
                {[
                  { n: 1.0, label: 'Chân không (n=1.00)' },
                  { n: 1.33, label: 'Nước (n=1.33)' },
                  { n: 1.5, label: 'Thủy tinh (n=1.50)' },
                ].map(opt => (
                  <button
                    key={opt.n}
                    type="button"
                    onClick={() => setRefractiveIndexN(opt.n)}
                    className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-semibold border ${
                      Math.abs(refractiveIndexN - opt.n) < 0.01
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 text-xs text-slate-700 space-y-1">
            <div className="font-bold text-indigo-950">Ứng dụng thực tiễn của {state.bandNameVi}:</div>
            <p>{state.bandApplicationsVi}</p>
            <p className="text-[11px] text-slate-500 pt-1 border-t border-indigo-100">
              • <strong>Quy ước ranh giới phổ:</strong> Ranh giới bước sóng chân không λ₀ giữa 7 miền (γ &lt; 0.01 nm ≤ X &lt; 10 nm ≤ UV &lt; 380 nm ≤ Khả kiến ≤ 760 nm &lt; IR ≤ 1 mm &lt; Vi ba ≤ 10 cm &lt; Vô tuyến) mang tính quy ước liên tục.<br />
              • <strong>Mở rộng Quang học sóng:</strong> Khung giao thoa khe Young (i = λD/a) là mô-đun mở rộng kết nối trực tiếp với thí nghiệm Giao thoa Sóng (#6).
            </p>
          </div>
        </div>
      </div>

      {/* Spectrum Comparison Chart */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
          Biểu đồ So sánh Bậc Độ lớn Tần số log₁₀(f [Hz]) và Năng lượng Photon log₁₀(E [eV]) qua 7 Miền Bức xạ
        </h4>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bandComparisonChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="band" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="logFreq" name="log₁₀(Tần số f [Hz])" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              <Bar dataKey="logEnergyEv" name="log₁₀(Năng lượng Photon E [eV])" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pedagogical Inquiry Deck */}
      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Trong sóng điện từ phẳng truyền trong chân không, tại một điểm bất kỳ, vectơ cường độ điện trường E và vectơ cảm ứng từ B có mối quan hệ về phương và pha như thế nào?"
        hypothesisOptions={[
          'Phương song song với nhau và dao động vuông pha nhau',
          'Phương vuông góc với nhau (E ⊥ B ⊥ c), nhưng dao động cùng pha nhau với tỉ số E₀ = c·B₀',
          'Phương vuông góc với nhau và dao động ngược pha nhau',
        ]}
        recommendedHypothesisIndex={1}
        questions={[
          {
            id: 'em_q1',
            question:
              'Trong thí nghiệm khe Young với bước sóng λ = 600 nm, khoảng cách hai khe a = 1.0 mm, khoảng cách tới màn D = 2.0 m, khoảng vân giao thoa i trên màn là:',
            options: ['0.30 mm', '0.60 mm', '1.20 mm', '2.40 mm'],
            correctIndex: 2,
            explanation: 'Áp dụng công thức i = λD / a = (600×10⁻⁹ × 2.0) / (1.0×10⁻³) = 1.20×10⁻³ m = 1.20 mm.',
          },
          {
            id: 'em_q2',
            question:
              'Sắp xếp nào sau đây đúng theo thứ tự bước sóng λ GIẢM DẦN (tần số f và năng lượng photon E = hf tăng dần)?',
            options: [
              'Sóng vô tuyến → Sóng vi ba → Tia hồng ngoại → Ánh sáng nhìn thấy → Tia tử ngoại → Tia X → Tia Gamma',
              'Tia Gamma → Tia X → Tia tử ngoại → Ánh sáng nhìn thấy → Tia hồng ngoại → Sóng vô tuyến',
              'Sóng vô tuyến → Tia tử ngoại → Ánh sáng nhìn thấy → Tia hồng ngoại → Tia X',
              'Tia hồng ngoại → Sóng vô tuyến → Ánh sáng nhìn thấy → Tia Gamma',
            ],
            correctIndex: 0,
            explanation:
              'Từ Sóng vô tuyến đến Tia Gamma, bước sóng λ giảm dần từ hàng kilomet xuống dưới 10⁻¹² m, trong khi tần số f và năng lượng photon E = hf tăng dần.',
          },
        ]}
        conclusionSummary={[
          'Mọi sóng điện từ đều là sóng ngang truyền được trong chân không với cùng tốc độ c ≈ 3×10⁸ m/s; tại mỗi điểm, E ⊥ B ⊥ c và E, B luôn dao động cùng pha (E₀ = cB₀).',
          'Năng lượng của một photon tỷ lệ thuận với tần số bức xạ và tỷ lệ nghịch với bước sóng: E = h·f = h·c/λ.',
          'Trong giao thoa ánh sáng đơn sắc qua khe Young, khoảng vân i = λD/a tỷ lệ thuận với bước sóng λ (ánh sáng đỏ có khoảng vân lớn hơn ánh sáng tím).',
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXPERIMENT #30: CAPACITOR CHARGING & DISCHARGING (RC CIRCUIT)
// ============================================================================
const CapacitorRCCircuitLab: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [mode, setMode] = useState<'charging' | 'discharging'>('charging');
  const [networkMode, setNetworkMode] = useState<'single' | 'parallel' | 'series'>('single');
  const [sourceVoltageV, setSourceVoltageV] = useState<number>(12);
  const [initialCapV, setInitialCapV] = useState<number>(0);
  const [resistanceOhms, setResistanceOhms] = useState<number>(1000); // 1 kΩ
  const [capacitanceUF, setCapacitanceUF] = useState<number>(1000); // 1000 μF -> τ = 1.0 s
  const [secondCapUF, setSecondCapUF] = useState<number>(1000);
  const [timeSeconds, setTimeSeconds] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const state = useMemo(
    () =>
      calculateRCCircuitTransient({
        mode,
        networkMode,
        sourceVoltageV,
        initialCapacitorVoltageV: mode === 'charging' ? initialCapV : sourceVoltageV,
        resistanceOhms,
        capacitanceMicroFarads: capacitanceUF,
        secondCapacitanceMicroFarads: secondCapUF,
        timeSeconds,
      }),
    [mode, networkMode, sourceVoltageV, initialCapV, resistanceOhms, capacitanceUF, secondCapUF, timeSeconds]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const maxWindow = Math.max(1, state.timeConstantTauSeconds * 5.2);
    const interval = setInterval(() => {
      setTimeSeconds(prev => {
        const step = maxWindow / 120;
        const next = prev + step;
        if (next >= maxWindow) {
          setIsPlaying(false);
          return maxWindow;
        }
        return next;
      });
    }, 35);
    return () => clearInterval(interval);
  }, [isPlaying, state.timeConstantTauSeconds]);

  const curveData = useMemo(() => {
    const maxT = Math.max(0.5, state.timeConstantTauSeconds * 5.2);
    const steps = 75;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * maxT;
      const pt = calculateRCCircuitTransient({
        mode,
        networkMode,
        sourceVoltageV,
        initialCapacitorVoltageV: mode === 'charging' ? initialCapV : sourceVoltageV,
        resistanceOhms,
        capacitanceMicroFarads: capacitanceUF,
        secondCapacitanceMicroFarads: secondCapUF,
        timeSeconds: t,
      });
      pts.push({
        t: Number(t.toFixed(3)),
        Vc: Number(pt.capacitorVoltageV.toFixed(3)),
        ImA: Number(pt.currentMilliAmps.toFixed(3)),
        QmC: Number((pt.chargeMicroCoulombs / 1000).toFixed(3)),
        EmJ: Number(pt.storedEnergyMilliJoules.toFixed(3)),
      });
    }
    return pts;
  }, [
    mode,
    networkMode,
    sourceVoltageV,
    initialCapV,
    resistanceOhms,
    capacitanceUF,
    secondCapUF,
    state.timeConstantTauSeconds,
  ]);

  const handleReset = () => {
    setIsPlaying(false);
    setMode('charging');
    setNetworkMode('single');
    setSourceVoltageV(12);
    setInitialCapV(0);
    setResistanceOhms(1000);
    setCapacitanceUF(1000);
    setSecondCapUF(1000);
    setTimeSeconds(0);
  };

  const chargeFillRatio =
    sourceVoltageV > 0 ? Math.min(1, state.capacitorVoltageV / sourceVoltageV) : 0;

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Mode & Network Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Trạng thái Khóa K:
          </span>
          <button
            type="button"
            onClick={() => {
              setMode('charging');
              setTimeSeconds(0);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              mode === 'charging'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Khóa K ở chốt 1: Nạp tụ (Charging)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('discharging');
              setTimeSeconds(0);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              mode === 'discharging'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Khóa K ở chốt 2: Xả tụ (Discharging)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Ghép tụ:
          </span>
          {(
            [
              { id: 'single', label: 'Tụ đơn C₁' },
              { id: 'parallel', label: 'Song song (C₁ ∥ C₂)' },
              { id: 'series', label: 'Nối tiếp (C₁ nt C₂)' },
            ] as { id: 'single' | 'parallel' | 'series'; label: string }[]
          ).map(net => (
            <button
              key={net.id}
              type="button"
              onClick={() => setNetworkMode(net.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                networkMode === net.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {net.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Sơ đồ Mạch RC: τ = R·C_bộ = {state.timeConstantTauSeconds.toFixed(3)} s
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-md bg-slate-800 text-emerald-300 font-mono text-xs">
                t = {state.timeSeconds.toFixed(2)} s ({state.timeInTauUnits.toFixed(2)} τ)
              </span>
            </div>

            <svg viewBox="0 0 560 245" className="w-full h-auto bg-slate-950/80 rounded-xl border border-slate-800">
              {/* Circuit Wires */}
              <line x1="80" y1="60" x2="180" y2="60" stroke="#94a3b8" strokeWidth="3" />
              <line x1="80" y1="60" x2="80" y2="195" stroke="#94a3b8" strokeWidth="3" />
              <line x1="80" y1="195" x2="460" y2="195" stroke="#94a3b8" strokeWidth="3" />

              {/* DC Voltage Source V_s on Left */}
              <circle cx="80" cy="128" r="22" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
              <text x="80" y="125" fill="#38bdf8" fontSize="11" fontWeight="800" textAnchor="middle">
                V_s
              </text>
              <text x="80" y="139" fill="#bae6fd" fontSize="10" fontFamily="monospace" textAnchor="middle">
                {sourceVoltageV}V
              </text>

              {/* 2-Way Switch K (Chốt 1: Charging vs Chốt 2: Discharging) */}
              <circle cx="180" cy="60" r="4" fill="#38bdf8" />
              <text x="175" y="48" fill="#38bdf8" fontSize="10" fontWeight="700" textAnchor="middle">
                Chốt 1 (Nạp)
              </text>
              <circle cx="180" cy="115" r="4" fill="#f59e0b" />
              <line x1="180" y1="115" x2="180" y2="195" stroke="#64748b" strokeWidth="2.5" strokeDasharray="4 3" />
              <text x="140" y="120" fill="#f59e0b" fontSize="10" fontWeight="700" textAnchor="middle">
                Chốt 2 (Xả)
              </text>

              {/* Switch Blade */}
              <circle cx="235" cy="60" r="4.5" fill="#e2e8f0" />
              <line
                x1="235"
                y1="60"
                x2="180"
                y2={mode === 'charging' ? 60 : 115}
                stroke={mode === 'charging' ? '#34d399' : '#f59e0b'}
                strokeWidth="4"
              />

              {/* Series Resistor R */}
              <line x1="235" y1="60" x2="275" y2="60" stroke="#94a3b8" strokeWidth="3" />
              <rect
                x="275"
                y="46"
                width="80"
                height="28"
                rx="4"
                fill="#1e293b"
                stroke="#f59e0b"
                strokeWidth="2"
              />
              <text x="315" y="64" fill="#fde68a" fontSize="11" fontWeight="700" textAnchor="middle">
                R = {resistanceOhms} Ω
              </text>
              <line x1="355" y1="60" x2="460" y2="60" stroke="#94a3b8" strokeWidth="3" />

              {/* Capacitor C_eq on Right */}
              <line x1="460" y1="60" x2="460" y2="112" stroke="#94a3b8" strokeWidth="3" />
              <line x1="460" y1="142" x2="460" y2="195" stroke="#94a3b8" strokeWidth="3" />

              {/* Capacitor Plates with Dynamic Charge Density */}
              <rect
                x="422"
                y="108"
                width="76"
                height="7"
                rx="2"
                fill="#ef4444"
                opacity={0.35 + 0.65 * chargeFillRatio}
              />
              <rect
                x="422"
                y="139"
                width="76"
                height="7"
                rx="2"
                fill="#3b82f6"
                opacity={0.35 + 0.65 * chargeFillRatio}
              />

              {/* Electric Field Arrows Between Plates */}
              {chargeFillRatio > 0.05 &&
                [435, 450, 465, 480].map(xPos => (
                  <SvgArrow
                    key={xPos}
                    x1={xPos}
                    y1={116}
                    x2={xPos}
                    y2={137}
                    color="#fbbf24"
                    strokeWidth={1.6}
                  />
                ))}

              <text x="515" y="122" fill="#f87171" fontSize="10" fontWeight="700">
                +Q
              </text>
              <text x="515" y="146" fill="#60a5fa" fontSize="10" fontWeight="700">
                -Q
              </text>

              {/* Current Direction Arrow I(t) */}
              {Math.abs(state.currentMilliAmps) > 0.05 && (
                <SvgArrow
                  x1={mode === 'charging' ? 285 : 345}
                  y1={32}
                  x2={mode === 'charging' ? 345 : 285}
                  y2={32}
                  color="#34d399"
                  label={`I(t) = ${state.currentMilliAmps.toFixed(2)} mA`}
                />
              )}

              {/* Bottom Live Readout Banner */}
              <text x="270" y="226" fill="#cbd5e1" fontSize="11" fontFamily="monospace" textAnchor="middle">
                V_C(t) = {state.capacitorVoltageV.toFixed(2)} V | Q(t) = {state.chargeMicroCoulombs.toFixed(0)} μC | E_C(t) = {state.storedEnergyMilliJoules.toFixed(2)} mJ
              </text>
            </svg>

            {/* Playback & Quick Tau Milestone Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (timeSeconds >= state.timeConstantTauSeconds * 5) {
                      setTimeSeconds(0);
                    }
                    setIsPlaying(p => !p);
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                    isPlaying ? 'bg-amber-500 text-slate-950' : 'bg-emerald-500 text-white'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Tạm dừng' : mode === 'charging' ? 'Chạy Nạp tụ' : 'Chạy Xả tụ'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
                </button>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-400 mr-1">Nhảy tới mốc:</span>
                {[0, 1, 2, 3, 4, 5].map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setTimeSeconds(k * state.timeConstantTauSeconds);
                    }}
                    className={`px-2 py-1 rounded-lg text-xs font-mono font-bold ${
                      Math.abs(state.timeInTauUnits - k) < 0.08
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {k}τ
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Hằng số thời gian τ = RC</div>
              <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                τ = {state.timeConstantTauSeconds.toFixed(3)} s
              </div>
              <div className="text-[11px] text-indigo-700 font-mono">
                C_bộ = {state.equivalentCapacitanceMicroFarads.toFixed(1)} μF
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Điện áp tụ V_C(t)</div>
              <div className="text-base font-bold text-sky-700 font-mono mt-0.5">
                {state.capacitorVoltageV.toFixed(2)} V
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                V_R(t) = {state.resistorVoltageV.toFixed(2)} V
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Dòng điện I(t) & Điện tích Q(t)</div>
              <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                {state.currentMilliAmps.toFixed(2)} mA
              </div>
              <div className="text-[11px] text-slate-600 font-mono">
                Q = {(state.chargeMicroCoulombs / 1000).toFixed(2)} mC ({state.chargeMicroCoulombs.toFixed(0)} μC)
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Năng lượng E_C = ½CV_C²</div>
              <div className="text-base font-bold text-amber-700 font-mono mt-0.5">
                {state.storedEnergyMilliJoules.toFixed(2)} mJ
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                E_max = {(state.maxStoredEnergyJoules * 1000).toFixed(2)} mJ
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls & 5-Tau Milestone Table */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-600" />
              <h4 className="text-sm font-bold text-slate-900">Thông số Mạch RC (Nạp / Xả)</h4>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện áp nguồn V_s (hoặc V₀ khi xả):</span>
                <span className="font-mono text-sky-700">{sourceVoltageV.toFixed(1)} V</span>
              </div>
              <input
                type="range"
                min={3}
                max={24}
                step={1}
                value={sourceVoltageV}
                onChange={e => setSourceVoltageV(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            {mode === 'charging' && (
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Điện áp ban đầu trên tụ V₀ (trước khi nạp):</span>
                  <span className="font-mono text-indigo-700">{initialCapV.toFixed(1)} V</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={initialCapV}
                  onChange={e => setInitialCapV(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện trở hạn dòng R:</span>
                <span className="font-mono text-amber-700">{resistanceOhms} Ω</span>
              </div>
              <input
                type="range"
                min={200}
                max={5000}
                step={100}
                value={resistanceOhms}
                onChange={e => setResistanceOhms(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện dung tụ C₁:</span>
                <span className="font-mono text-indigo-700">{capacitanceUF} μF</span>
              </div>
              <input
                type="range"
                min={200}
                max={3000}
                step={100}
                value={capacitanceUF}
                onChange={e => setCapacitanceUF(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            {networkMode !== 'single' && (
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Điện dung tụ C₂ ({networkMode === 'parallel' ? 'C_bộ = C₁ + C₂' : 'C_bộ = C₁C₂/(C₁+C₂)'}):</span>
                  <span className="font-mono text-indigo-700">{secondCapUF} μF</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={3000}
                  step={100}
                  value={secondCapUF}
                  onChange={e => setSecondCapUF(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Thời điểm khảo sát t:</span>
                <span className="font-mono text-emerald-700">
                  {timeSeconds.toFixed(2)} s ({state.timeInTauUnits.toFixed(2)} τ)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0.5, Number((state.timeConstantTauSeconds * 5.2).toFixed(2)))}
                step={0.02}
                value={timeSeconds}
                onChange={e => {
                  setIsPlaying(false);
                  setTimeSeconds(Number(e.target.value));
                }}
                className="w-full accent-emerald-600"
              />
            </div>
          </div>

          {/* 5-Tau Milestones Table */}
          <div className="pt-2 border-t border-slate-100">
            <div className="text-xs font-bold text-slate-700 mb-2">
              Bảng Giá trị Đặc trưng tại các mốc 1τ → 5τ (τ = {state.timeConstantTauSeconds.toFixed(2)} s):
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-1.5 px-2">Mốc</th>
                    <th className="py-1.5 px-2">t (s)</th>
                    <th className="py-1.5 px-2">% V_s</th>
                    <th className="py-1.5 px-2">V_C (V)</th>
                    <th className="py-1.5 px-2">I (mA)</th>
                    <th className="py-1.5 px-2">E_C (mJ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {state.tauMilestones.map(m => (
                    <tr key={m.multiple}>
                      <td className="py-1.5 px-2 font-bold text-indigo-700">{m.multiple}τ</td>
                      <td className="py-1.5 px-2">{m.timeSeconds.toFixed(2)}</td>
                      <td className="py-1.5 px-2">{m.percentOfAsymptote.toFixed(2)}%</td>
                      <td className="py-1.5 px-2">{m.capacitorVoltageV.toFixed(2)}</td>
                      <td className="py-1.5 px-2">{m.currentMilliAmps.toFixed(2)}</td>
                      <td className="py-1.5 px-2">{m.storedEnergyMilliJoules.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Transient Curves for V_C(t), I(t), Q(t), and E_C(t) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
            Đồ thị Điện áp V_C(t) (V) và Dòng điện I(t) (mA) theo thời gian (Kèm mốc 1τ..5τ)
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {state.tauMilestones.map(m => (
                  <ReferenceLine
                    key={m.multiple}
                    x={Number(m.timeSeconds.toFixed(3))}
                    stroke="#94a3b8"
                    strokeDasharray="3 3"
                    label={{ value: `${m.multiple}τ`, fontSize: 10, fill: '#475569' }}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="Vc"
                  name="Điện áp tụ V_C(t) (V)"
                  stroke="#0284c7"
                  strokeWidth={2.4}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="ImA"
                  name="Dòng điện I(t) (mA)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
            Đồ thị Điện tích Q(t) (mC) và Năng lượng Điện trường E_C(t) = ½CV_C² (mJ)
          </h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="QmC"
                  name="Điện tích Q(t) (mC)"
                  stroke="#4f46e5"
                  strokeWidth={2.2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="EmJ"
                  name="Năng lượng E_C(t) (mJ)"
                  stroke="#f59e0b"
                  strokeWidth={2.2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Pedagogical Inquiry Deck */}
      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Trong mạch nạp tụ điện RC (với V₀ = 0 V), sau khoảng thời gian t = 1τ = R·C kể từ lúc đóng khóa K, điện áp trên tụ V_C(τ) đạt bao nhiêu phần trăm điện áp nguồn V_s?"
        hypothesisOptions={[
          'Đạt đúng 50.0% điện áp nguồn V_s',
          'Đạt (1 - e⁻¹) × 100% ≈ 63.21% điện áp nguồn V_s',
          'Đạt 100% điện áp nguồn V_s ngay tại t = 1τ',
        ]}
        recommendedHypothesisIndex={1}
        questions={[
          {
            id: 'rc_q1',
            question:
              'Cho tụ điện C = 1000 μF nạp điện qua điện trở R = 2000 Ω từ nguồn V_s = 10 V. Hằng số thời gian τ = RC và năng lượng cực đại tích trữ trong tụ khi nạp đầy lần lượt là:',
            options: [
              'τ = 2.0 s ; E_max = ½CV_s² = 0.05 J (50 mJ)',
              'τ = 0.5 s ; E_max = 0.10 J (100 mJ)',
              'τ = 2.0 s ; E_max = 10.0 J',
              'τ = 2000 s ; E_max = 50 J',
            ],
            correctIndex: 0,
            explanation:
              'Ta có τ = R·C = 2000 × 1000×10⁻⁶ = 2.0 s; năng lượng cực đại E_max = ½ C V_s² = 0.5 × 10⁻³ × 10² = 0.05 J = 50 mJ.',
          },
          {
            id: 'rc_q2',
            question:
              'Khi ghép song song hai tụ điện giống hệt nhau (C₁ = C₂ = C) vào cùng mạch nạp có điện trở R, hằng số thời gian τ của mạch sẽ thay đổi như thế nào so với khi chỉ dùng một tụ C₁?',
            options: [
              'Không đổi vì điện áp nguồn không đổi',
              'Giảm đi một nửa vì điện dung tương đương giảm một nửa',
              'Tăng gấp đôi (τ_mới = R·(C₁ + C₂) = 2RC) vì điện dung tương đương tăng gấp đôi',
              'Tăng gấp 4 lần',
            ],
            correctIndex: 2,
            explanation:
              'Khi ghép song song: C_bộ = C₁ + C₂ = 2C ⇒ hằng số thời gian τ = R·C_bộ = 2RC tăng gấp đôi, tụ nạp lâu hơn nhưng tích trữ năng lượng lớn gấp đôi.',
          },
        ]}
        conclusionSummary={[
          'Trong quá trình nạp tụ: V_C(t) = V_s(1 - e^(-t/RC)) tăng theo hàm mũ tiệm cận V_s, còn dòng điện nạp I(t) = (V_s/R)e^(-t/RC) giảm dần về 0.',
          'Trong quá trình xả tụ: cả điện áp V_C(t) = V₀e^(-t/RC), điện tích Q(t) và độ lớn dòng điện |I(t)| đều giảm theo hàm mũ e^(-t/τ) với dòng xả ngược chiều dòng nạp.',
          'Năng lượng điện trường tích trữ trong tụ điện tại mọi thời điểm là E_C(t) = ½ C V_C(t)² = Q(t)²/(2C).',
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// MAIN DISPATCHER FOR GRADE 11 CORE CURRICULUM EXPERIMENTS (#27–#30 & #39–#41)
// ============================================================================
export const Grade11ExpansionSimulations: React.FC<Grade11ExpansionSimProps> = ({
  experimentId,
}) => {
  const canonicalId = resolveCanonicalExperimentId(experimentId) ?? experimentId;
  switch (canonicalId) {
    case 'exp_planned_g11_harmonic_oscillations':
      return <HarmonicOscillationsLab />;
    case 'exp_planned_g11_sound_waves':
      return <SoundWavesAndResonanceLab />;
    case 'exp_planned_g11_em_waves_spectrum':
      return <ElectromagneticWavesAndSpectrumLab />;
    case 'exp_planned_g11_capacitor_charge_discharge':
      return <CapacitorRCCircuitLab />;
    case 'exp_g11_damped_forced_resonance':
      return <DampedForcedResonanceLab />;
    case 'exp_g11_uniform_electric_field_deflection':
      return <UniformElectricFieldDeflectionLab />;
    case 'exp_g11_measure_emf_internal_resistance':
      return <MeasureEmfInternalResistanceLab />;
    default:
      return <HarmonicOscillationsLab />;
  }
};
