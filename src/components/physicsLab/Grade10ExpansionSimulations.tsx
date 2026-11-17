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
  calculateMeasurementUncertainty,
  calculateForcesAndMomentsEquilibrium,
  calculateWorkAndMechanicalEnergy,
  calculateOneDimensionalCollision,
  calculateUniformCircularMotion,
  calculateHookeSpringElasticity,
} from './physicsEngine';
import {
  PhysicsExperimentId,
  PhysicsExperimentIdOrAlias,
  TargetCorePhysicsExperimentId,
  DifficultyLevel,
  resolveCanonicalExperimentId,
} from './physicsCatalog';
import {
  PhotogateSpeedPracticalSim,
  FreeFallGravityPracticalSim,
  FluidDragAndArchimedesSim,
  DensityAndHydrostaticPressureSim,
} from './Grade10KNTTPracticalSimulations';
import { MathRenderer, renderSvgMathText, enhanceMathTree } from '../common/MathRenderer';

interface Grade10ExpansionSimProps {
  experimentId: TargetCorePhysicsExperimentId | PhysicsExperimentId | PhysicsExperimentIdOrAlias | string;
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

// Shared Pedagogical Deck: Hypothesis + Difficulty Mode + Analysis Questions + Conclusion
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
  const [showExplanations, setShowExplanations] = useState<Record<string, boolean>>({});

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Hypothesis / Prediction & Difficulty Selector */}
      <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h4 className="text-sm font-bold text-slate-900">
              Bước 1: Dự đoán khoa học & Chế độ nhận thức
            </h4>
          </div>
          <div className="flex items-center gap-1">
            {(['introductory', 'intermediate', 'advanced'] as DifficultyLevel[]).map(lvl => (
              <button
                key={lvl}
                onClick={() => onSelectDifficulty(lvl)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  difficultyMode === lvl
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {lvl === 'introductory'
                  ? 'Cơ bản'
                  : lvl === 'intermediate'
                  ? 'Trung bình'
                  : 'Nâng cao'}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2.5">
          <div className="text-xs font-bold text-amber-950">
            <MathRenderer content={hypothesisPrompt} />
          </div>
          <div className="space-y-1.5">
            {hypothesisOptions.map((opt, idx) => {
              const isChosen = selectedHypothesis === idx;
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedHypothesis(idx)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium border transition cursor-pointer flex items-center justify-between gap-2 ${
                    isChosen
                      ? 'bg-amber-600 text-white border-amber-600 font-bold'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-amber-400'
                  }`}
                >
                  <span><MathRenderer content={opt} /></span>
                  {isChosen && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
          {selectedHypothesis !== null && (
            <div className="text-[11px] text-amber-900 pt-1 border-t border-amber-200/70">
              {selectedHypothesis === recommendedHypothesisIndex ? (
                <span className="font-semibold text-emerald-700">
                  ✓ Dự đoán phù hợp với mô hình lý thuyết! Hãy thay đổi thông số trên mô phỏng để kiểm chứng định lượng.
                </span>
              ) : (
                <span>
                  Đã ghi nhận giả thuyết của bạn. Hãy chạy thí nghiệm và quan sát đồ thị để đối chiếu với dự đoán ban đầu!
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span>Kết luận thực nghiệm cốt lõi (GDPT 2018):</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {conclusionSummary.map((line, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span><MathRenderer content={line} /></span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right: Interactive Analysis Questions */}
      <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-sky-600" />
            <h4 className="text-sm font-bold text-slate-900">
              Câu hỏi phân tích & Vận dụng sau thí nghiệm
            </h4>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            Kiểm tra hiểu biết sâu
          </span>
        </div>

        <div className="space-y-3">
          {questions.map((q, qIdx) => {
            const chosen = selectedAnswers[q.id];
            const isCorrect = chosen === q.correctIndex;
            const revealed = showExplanations[q.id];
            return (
              <div
                key={q.id}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-800">
                  Câu {qIdx + 1}: <MathRenderer content={q.question} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = chosen === oIdx;
                    let btnCls =
                      'bg-white text-slate-700 border-slate-200 hover:border-sky-300';
                    if (isSelected) {
                      btnCls =
                        oIdx === q.correctIndex
                          ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                          : 'bg-rose-600 text-white border-rose-600 font-bold';
                    }
                    return (
                      <button
                        key={oIdx}
                        onClick={() => {
                          setSelectedAnswers(prev => ({ ...prev, [q.id]: oIdx }));
                          setShowExplanations(prev => ({ ...prev, [q.id]: true }));
                        }}
                        className={`text-left px-3 py-2 rounded-lg text-xs border transition cursor-pointer ${btnCls}`}
                      >
                        <MathRenderer content={opt} />
                      </button>
                    );
                  })}
                </div>
                {revealed && chosen !== undefined && (
                  <div
                    className={`p-2.5 rounded-lg text-[11px] border ${
                      isCorrect
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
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
    </div>
  );
};

// ============================================================================
// EXP #21: MEASUREMENT, SIGNIFICANT FIGURES & EXPERIMENTAL UNCERTAINTY
// ============================================================================
const MeasurementUncertaintySim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('introductory');
  const [instrumentType, setInstrumentType] = useState<
    'ruler_mm' | 'vernier_005' | 'micrometer_001' | 'timer_ms'
  >('vernier_005');
  const [unit, setUnit] = useState<string>('mm');
  const [instrumentResolution, setInstrumentResolution] = useState<number>(0.05);
  const [halfDivisionRule, setHalfDivisionRule] = useState<boolean>(false);
  const [trials, setTrials] = useState<number[]>([24.5, 24.55, 24.45, 24.5, 24.55]);
  const [newTrialInput, setNewTrialInput] = useState<string>('24.50');
  const [enableIndirectG, setEnableIndirectG] = useState<boolean>(false);
  const [heightMeters, setHeightMeters] = useState<number>(0.8);
  const [heightUncertainty, setHeightUncertainty] = useState<number>(0.002);

  const applyPreset = (
    preset: 'vernier_cylinder' | 'micrometer_wire' | 'ruler_pendulum' | 'freefall_g'
  ) => {
    if (preset === 'vernier_cylinder') {
      setInstrumentType('vernier_005');
      setUnit('mm');
      setInstrumentResolution(0.05);
      setHalfDivisionRule(false);
      setEnableIndirectG(false);
      setTrials([24.5, 24.55, 24.45, 24.5, 24.55]);
      setNewTrialInput('24.50');
    } else if (preset === 'micrometer_wire') {
      setInstrumentType('micrometer_001');
      setUnit('mm');
      setInstrumentResolution(0.01);
      setHalfDivisionRule(true);
      setEnableIndirectG(false);
      setTrials([1.24, 1.25, 1.24, 1.23, 1.24]);
      setNewTrialInput('1.24');
    } else if (preset === 'ruler_pendulum') {
      setInstrumentType('ruler_mm');
      setUnit('mm');
      setInstrumentResolution(1.0);
      setHalfDivisionRule(true);
      setEnableIndirectG(false);
      setTrials([502, 501, 503, 502, 502]);
      setNewTrialInput('502');
    } else if (preset === 'freefall_g') {
      setInstrumentType('timer_ms');
      setUnit('s');
      setInstrumentResolution(0.001);
      setHalfDivisionRule(false);
      setEnableIndirectG(true);
      setHeightMeters(0.8);
      setHeightUncertainty(0.002);
      setTrials([0.404, 0.405, 0.403, 0.404, 0.404]);
      setNewTrialInput('0.404');
    }
  };

  const result = useMemo(
    () =>
      calculateMeasurementUncertainty({
        trials,
        instrumentResolution,
        instrumentErrorFactor: halfDivisionRule ? 0.5 : 1.0,
        unit,
        indirectFreeFallHeightMeters: enableIndirectG ? heightMeters : undefined,
        indirectHeightUncertaintyMeters: enableIndirectG ? heightUncertainty : undefined,
      }),
    [trials, instrumentResolution, halfDivisionRule, unit, enableIndirectG, heightMeters, heightUncertainty]
  );

  const trialChartData = useMemo(
    () =>
      result.trials.map((val, idx) => ({
        trial: `Lần ${idx + 1}`,
        value: Number(val.toFixed(4)),
        deviation: Number(result.absoluteDeviations[idx].toFixed(4)),
      })),
    [result]
  );

  const resolutionComparisonData = useMemo(() => {
    const resolutions = [1.0, 0.1, 0.05, 0.01];
    return resolutions.map(res => {
      const calc = calculateMeasurementUncertainty({
        trials,
        instrumentResolution: res,
        instrumentErrorFactor: halfDivisionRule ? 0.5 : 1.0,
        unit,
      });
      return {
        resolutionLabel: `ĐCNN ${res} ${unit}`,
        totalUncertainty: Number(calc.totalUncertainty.toFixed(4)),
        relativeError: Number(calc.relativeUncertaintyPercent.toFixed(3)),
      };
    });
  }, [trials, halfDivisionRule, unit]);

  const handleAddTrial = () => {
    const parsed = parseFloat(newTrialInput);
    if (!Number.isFinite(parsed)) return;
    setTrials(prev => [...prev, parsed]);
  };

  const handleSimulateRandomTrial = () => {
    const base = result.meanValue || 24.5;
    const jitter = (Math.random() - 0.5) * 2 * instrumentResolution;
    const quantized =
      Math.round((base + jitter) / instrumentResolution) * instrumentResolution;
    setTrials(prev => [...prev, Number(quantized.toFixed(4))]);
  };

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Vernier / Metrology Stage */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Thí nghiệm #21 • Đo lường và Xử lý Sai số Phép đo
              </span>
              <h4 className="text-sm font-semibold text-white">
                Kết quả chuẩn: {result.formattedResult} (δA ={' '}
                {result.relativeUncertaintyPercent.toFixed(2)}%)
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => applyPreset('vernier_cylinder')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                  instrumentType === 'vernier_005'
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Thước kẹp (0.05 mm)
              </button>
              <button
                onClick={() => applyPreset('micrometer_wire')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                  instrumentType === 'micrometer_001'
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Panme (0.01 mm)
              </button>
              <button
                onClick={() => applyPreset('ruler_pendulum')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                  instrumentType === 'ruler_mm'
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Thước thẳng (1 mm)
              </button>
              <button
                onClick={() => applyPreset('freefall_g')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                  instrumentType === 'timer_ms'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Đo gián tiếp g = 2h/t²
              </button>
            </div>
          </div>

          {/* Interactive SVG Vernier Scale & Uncertainty Band Visualizer */}
          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4">
            <svg viewBox="0 0 700 220" className="w-full h-auto">
              {/* Top Ruler / Main Scale */}
              <rect
                x="40"
                y="28"
                width="620"
                height="48"
                rx="6"
                fill="#1e293b"
                stroke="#475569"
                strokeWidth="1.5"
              />
              <text x="55" y="45" fill="#94a3b8" fontSize="11" fontWeight="700">
                THƯỚC CHÍNH & DU XÍCH ({instrumentType.toUpperCase()} • ĐCNN ={' '}
                {instrumentResolution} {unit})
              </text>
              {Array.from({ length: 21 }).map((_, idx) => {
                const tx = 60 + idx * 28;
                const isMajor = idx % 5 === 0;
                return (
                  <g key={idx}>
                    <line
                      x1={tx}
                      y1={76}
                      x2={tx}
                      y2={isMajor ? 54 : 64}
                      stroke={isMajor ? '#38bdf8' : '#64748b'}
                      strokeWidth={isMajor ? 2 : 1}
                    />
                    {isMajor && (
                      <text
                        x={tx}
                        y={50}
                        fill="#e2e8f0"
                        fontSize="10"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        {(result.meanValue - (10 - idx) * instrumentResolution * 2).toFixed(2)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Confidence Interval Band [Ā - ΔA, Ā + ΔA] */}
              <rect
                x="230"
                y="112"
                width="220"
                height="56"
                rx="8"
                fill="rgba(16, 185, 129, 0.16)"
                stroke="#10b981"
                strokeDasharray="5 3"
                strokeWidth="1.5"
              />
              <line
                x1="340"
                y1="102"
                x2="340"
                y2="178"
                stroke="#38bdf8"
                strokeWidth="3"
              />
              <text
                x="340"
                y="96"
                fill="#38bdf8"
                fontSize="11"
                fontWeight="700"
                textAnchor="middle"
              >
                Giá trị trung bình Ā = {result.meanValue.toFixed(4)} {unit}
              </text>
              <text
                x="230"
                y="192"
                fill="#34d399"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                Ā - ΔA = {(result.meanValue - result.totalUncertainty).toFixed(4)}
              </text>
              <text
                x="450"
                y="192"
                fill="#34d399"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                Ā + ΔA = {(result.meanValue + result.totalUncertainty).toFixed(4)}
              </text>

              {/* Plot individual trial dots around mean */}
              {result.trials.map((val, idx) => {
                const maxSpan = Math.max(result.totalUncertainty * 2, instrumentResolution * 4, 1e-4);
                const offsetPx = ((val - result.meanValue) / maxSpan) * 180;
                const cx = Math.max(70, Math.min(610, 340 + offsetPx));
                const cy = 128 + (idx % 3) * 14;
                return (
                  <g key={idx}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="5.5"
                      fill="#f59e0b"
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={cy - 8}
                      fill="#fcd34d"
                      fontSize="9"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      A{idx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live Readout Strip: Textbook Linear Bound + Statistical Standard Error */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700">
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Giá trị TB (Ā)
              </div>
              <div className="text-sm font-mono font-bold text-sky-400 mt-0.5">
                {result.meanValue.toFixed(4)} {unit}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700">
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Sai số ngẫu nhiên TB (ΔĀ)
              </div>
              <div className="text-sm font-mono font-bold text-amber-400 mt-0.5">
                {result.meanAbsoluteError.toFixed(4)} {unit}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700">
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Dụng cụ ΔA_dc & u_B (Chữ nhật)
              </div>
              <div className="text-xs font-mono font-bold text-indigo-300 mt-0.5">
                ΔA_dc={result.instrumentError.toFixed(4)} • u_B={result.rectangularStandardUncertainty.toFixed(4)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700">
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Sai số tuyệt đối SGK (ΔA)
              </div>
              <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5">
                ± {result.totalUncertainty.toFixed(4)} {unit}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700">
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Sai số tỉ đối (δA / δu_c)
              </div>
              <div className="text-xs font-mono font-bold text-rose-400 mt-0.5">
                {result.relativeUncertaintyPercent.toFixed(2)}% • {result.quadratureRelativePercent.toFixed(2)}%
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700">
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Độ lệch chuẩn s & SE (s_Ā)
              </div>
              <div className="text-xs font-mono font-bold text-purple-300 mt-0.5">
                s={result.sampleStdDev.toFixed(4)} • s_Ā={result.standardErrorOfMean.toFixed(4)}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80 text-[11px] text-slate-300 space-y-1.5">
            <div>
              <strong className="text-sky-300">
                1. Phương pháp Cộng tuyến tính cận sai số (SGK Vật lý 10 GDPT 2018):
              </strong>{' '}
              Lấy độ lệch tuyệt đối trung bình{' '}
              <span className="font-mono text-amber-300">ΔĀ = {result.meanAbsoluteError.toFixed(4)} {unit}</span>{' '}
              cộng tuyến tính với nửa bề rộng giới hạn chia độ dụng cụ{' '}
              <span className="font-mono text-indigo-300">ΔA_dc = {result.instrumentError.toFixed(4)} {unit}</span>{' '}
              →{' '}
              <span className="font-mono text-emerald-300">
                ΔA = ΔĀ + ΔA_dc = ±{result.totalUncertainty.toFixed(4)} {unit} (δA = {result.relativeUncertaintyPercent.toFixed(2)}%)
              </span>
              . <em>Khi nào áp dụng:</em> Phù hợp cho báo cáo thực hành phổ thông với số lần đo ít (n ≤ 5), cần ước lượng cận trên an toàn (worst-case bound).
            </div>
            <div>
              <strong className="text-purple-300">
                2. Phương pháp Tổ hợp căn bậc hai tổng bình phương chuẩn (ISO GUM — Độc lập thống kê):
              </strong>{' '}
              Độ lệch chuẩn mẫu{' '}
              <span className="font-mono text-purple-300">s = {result.sampleStdDev.toFixed(4)} {unit}</span>, sai số chuẩn của trung bình (Type A){' '}
              <span className="font-mono text-purple-300">u_A = s_Ā = s/√n = {result.standardErrorOfMean.toFixed(4)} {unit}</span>; độ bất định chuẩn dụng cụ theo giả thiết <strong>phân phối đều hình chữ nhật (rectangular distribution)</strong> trên [-ΔA_dc, +ΔA_dc] (Type B) là{' '}
              <span className="font-mono text-indigo-300">
                u_B = ΔA_dc / √3 = {result.rectangularStandardUncertainty.toFixed(4)} {unit}
              </span>
              ; độ bất định chuẩn tổng hợp độc lập:{' '}
              <span className="font-mono text-amber-300">
                u_c = √(u_A² + u_B²) = ±{result.quadratureCombinedUncertainty.toFixed(4)} {unit} (δu_c = {result.quadratureRelativePercent.toFixed(2)}%)
              </span>
              . <em>Khi nào áp dụng:</em> Phù hợp trong đo lường học chuẩn quốc tế và thực nghiệm chuyên sâu khi kết hợp các độ bất định chuẩn độc lập (không cộng tuyến tính trực tiếp u_A với ΔA_dc).
            </div>
          </div>

          {result.indirectGravity && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-700/60 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
              <div>
                <span className="font-bold text-emerald-300">
                  Phép đo gián tiếp gia tốc rơi tự do g = 2h / t̄²:{' '}
                </span>
                <span>
                  Cận tuyến tính SGK: δg = δh + 2·δt = {result.indirectGravity.gRelativePercent.toFixed(2)}% (±{result.indirectGravity.gAbsoluteError.toFixed(2)} m/s²) • Tổ hợp độc lập bậc hai: √(δh² + (2δt)²) = {result.indirectGravity.gQuadratureRelativePercent.toFixed(2)}% (±{result.indirectGravity.gQuadratureError.toFixed(2)} m/s²)
                </span>
              </div>
              <span className="px-2.5 py-1 rounded bg-emerald-900 font-mono font-bold text-emerald-300">
                {result.indirectGravity.formattedG}
              </span>
            </div>
          )}
        </div>

        {/* Right: Parameter Controls & Trial Data Table */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h4 className="text-sm font-bold text-slate-900">
                Điều khiển dụng cụ & Bảng số liệu đo
              </h4>
            </div>
            <button
              onClick={() => applyPreset('vernier_cylinder')}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              title="Đặt lại bộ số liệu chuẩn"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-slate-700 flex justify-between mb-1">
                <span>Độ chia nhỏ nhất (ĐCNN):</span>
                <span className="font-mono text-sky-700">
                  {instrumentResolution} {unit}
                </span>
              </label>
              <input
                type="range"
                min={0.01}
                max={1.0}
                step={0.01}
                value={instrumentResolution}
                onChange={e => setInstrumentResolution(parseFloat(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-semibold text-slate-700">
                Quy ước sai số dụng cụ ΔA_dc:
              </span>
              <button
                onClick={() => setHalfDivisionRule(prev => !prev)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px] cursor-pointer"
              >
                {halfDivisionRule ? '½ ĐCNN (0.5×)' : '1 ĐCNN (1.0×)'}
              </button>
            </div>

            {difficultyMode !== 'introductory' && (
              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <label className="flex items-center justify-between font-bold text-emerald-900 cursor-pointer">
                  <span>Bật tính sai số gián tiếp g = 2h/t²</span>
                  <input
                    type="checkbox"
                    checked={enableIndirectG}
                    onChange={e => setEnableIndirectG(e.target.checked)}
                  />
                </label>
                {enableIndirectG && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span>Quãng đường rơi h (m):</span>
                      <span className="font-mono font-bold">{heightMeters} m</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.0}
                      step={0.05}
                      value={heightMeters}
                      onChange={e => setHeightMeters(parseFloat(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Add / Generate Trial Controls */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="font-bold text-slate-700">
                Thêm lần đo mới (Đang có n = {result.trialCount} lần):
              </div>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="any"
                  value={newTrialInput}
                  onChange={e => setNewTrialInput(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-xs"
                />
                <button
                  onClick={handleAddTrial}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm</span>
                </button>
                <button
                  onClick={handleSimulateRandomTrial}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                  title="Mô phỏng 1 lần đo thực tế có nhiễu ngẫu nhiên nhỏ"
                >
                  Đo thử
                </button>
              </div>
            </div>

            {/* Trial Table */}
            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
                    <th className="py-1.5 px-2.5 font-bold">Lần</th>
                    <th className="py-1.5 px-2.5 font-bold">A_i ({unit})</th>
                    <th className="py-1.5 px-2.5 font-bold">|Ā - A_i|</th>
                    <th className="py-1.5 px-2 font-bold text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {result.trials.map((val, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 px-2.5 font-sans font-semibold">#{idx + 1}</td>
                      <td className="py-1.5 px-2.5 font-bold text-slate-800">
                        {val.toFixed(4)}
                      </td>
                      <td className="py-1.5 px-2.5 text-amber-700">
                        {result.absoluteDeviations[idx].toFixed(4)}
                      </td>
                      <td className="py-1.5 px-2 text-right">
                        {result.trials.length > 1 && (
                          <button
                            onClick={() =>
                              setTrials(prev => prev.filter((_, i) => i !== idx))
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Charts: Trial Distribution & Resolution Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
            Đồ thị 1: Phân bố giá trị các lần đo A_i so với giá trị trung bình Ā
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trialChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="trial" tick={{ fontSize: 11 }} />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  y={result.meanValue}
                  stroke="#0284c7"
                  strokeDasharray="4 2"
                  label={{ value: 'Ā', fill: '#0284c7', fontSize: 11 }}
                />
                <Bar dataKey="value" name={`Giá trị đo A_i (${unit})`} fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
            Đồ thị 2: Ảnh hưởng của Độ chia nhỏ nhất (ĐCNN) đến Sai số tỉ đối δA (%)
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={resolutionComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="resolutionLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="relativeError"
                  name="Sai số tỉ đối δA (%)"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Dự đoán: Khi dùng thước kẹp có ĐCNN 0.05 mm thay cho thước thẳng có ĐCNN 1 mm và đo lặp lại 5 lần, đại lượng nào giảm rõ rệt nhất?"
        hypothesisOptions={[
          'Cả sai số dụng cụ ΔA_dc và sai số ngẫu nhiên trung bình ΔĀ đều giảm, làm giảm sai số tỉ đối δA.',
          'Sai số dụng cụ tăng lên nhưng sai số ngẫu nhiên bằng 0.',
          'Giá trị trung bình Ā tăng gấp 20 lần.',
        ]}
        recommendedHypothesisIndex={0}
        conclusionSummary={[
          'Giá trị trung bình Ā = (A₁ + A₂ + ... + Aₙ)/n là giá trị gần đúng nhất với giá trị thực của đại lượng cần đo.',
          'Sai số tuyệt đối của phép đo ΔA = ΔĀ + ΔA_dc là tổng của sai số ngẫu nhiên trung bình và sai số dụng cụ.',
          'Trong phép đo gián tiếp dạng tích/thương (như g = 2h/t²), sai số tỉ đối bằng tổng các sai số tỉ đối thành phần: δg = δh + 2·δt.',
        ]}
        questions={[
          {
            id: 'ms-q1',
            question:
              'Khi đo đường kính viên bi thép 5 lần bằng thước kẹp thu được Ā = 20.00 mm, ΔĀ = 0.04 mm và ΔA_dc = 0.05 mm. Kết quả đo viết đúng chuẩn là:',
            options: [
              'd = 20.00 ± 0.09 mm (δd = 0.45%)',
              'd = 20.00 ± 0.05 mm (δd = 0.25%)',
              'd = 20.00 ± 0.01 mm (δd = 0.05%)',
              'd = 20.00 ± 0.04 mm (δd = 0.20%)',
            ],
            correctIndex: 0,
            explanation:
              'Sai số tuyệt đối Δd = Δd̄ + Δd_dc = 0.04 + 0.05 = 0.09 mm; sai số tỉ đối δd = (0.09 / 20.00) × 100% = 0.45%.',
          },
          {
            id: 'ms-q2',
            question:
              'Trong thí nghiệm đo gia tốc rơi tự do g = 2h/t², vì sao sai số phép đo thời gian rơi t ảnh hưởng mạnh gấp đôi so với sai số đo độ cao h?',
            options: [
              'Vì t có số mũ 2 trong công thức nên δg = δh + 2·δt',
              'Vì đồng hồ đo thời gian luôn kém chính xác hơn thước mét',
              'Vì độ cao h không có sai số dụng cụ',
              'Vì δg = 2·δh + δt',
            ],
            correctIndex: 0,
            explanation:
              'Theo quy tắc truyền sai số cho biểu thức lũy thừa g = 2·h¹·t⁻², hệ số đứng trước δt bằng bậc lũy thừa |−2| = 2, do đó δg = δh + 2·δt.',
          },
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXP #22: FORCE COMPOSITION, TORQUE & RIGID BODY EQUILIBRIUM
// ============================================================================
const ForcesEquilibriumSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [f1Magnitude, setF1Magnitude] = useState<number>(30);
  const [f1AngleDeg, setF1AngleDeg] = useState<number>(30);
  const [f2Magnitude, setF2Magnitude] = useState<number>(30);
  const [f2AngleDeg, setF2AngleDeg] = useState<number>(-30);
  const [autoBalanceF3, setAutoBalanceF3] = useState<boolean>(true);
  const [customF3Mag, setCustomF3Mag] = useState<number>(52);
  const [customF3Angle, setCustomF3Angle] = useState<number>(180);

  // Lever / Moment state
  const [pivotX, setPivotX] = useState<number>(0);
  const [leftForce, setLeftForce] = useState<number>(20);
  const [leftDist, setLeftDist] = useState<number>(1.5);
  const [leftAngle, setLeftAngle] = useState<number>(90);
  const [rightForce, setRightForce] = useState<number>(30);
  const [rightDist, setRightDist] = useState<number>(1.0);
  const [rightAngle, setRightAngle] = useState<number>(90);
  const [beamMass, setBeamMass] = useState<number>(1.0);

  const eqResult = useMemo(
    () =>
      calculateForcesAndMomentsEquilibrium({
        f1Magnitude,
        f1AngleDeg,
        f2Magnitude,
        f2AngleDeg,
        f3Magnitude: autoBalanceF3 ? undefined : customF3Mag,
        f3AngleDeg: autoBalanceF3 ? undefined : customF3Angle,
        pivotPositionMeters: pivotX,
        leftForceMagnitude: leftForce,
        leftDistanceFromPivot: leftDist,
        leftForceAngleDeg: leftAngle,
        rightForceMagnitude: rightForce,
        rightDistanceFromPivot: rightDist,
        rightForceAngleDeg: rightAngle,
        beamMassKg: beamMass,
      }),
    [
      f1Magnitude,
      f1AngleDeg,
      f2Magnitude,
      f2AngleDeg,
      autoBalanceF3,
      customF3Mag,
      customF3Angle,
      pivotX,
      leftForce,
      leftDist,
      leftAngle,
      rightForce,
      rightDist,
      rightAngle,
      beamMass,
    ]
  );

  const applyPreset = (
    preset: 'symmetric_balanced' | 'orthogonal_345' | 'imbalanced_torque' | 'shifted_fulcrum'
  ) => {
    if (preset === 'symmetric_balanced') {
      setF1Magnitude(30);
      setF1AngleDeg(30);
      setF2Magnitude(30);
      setF2AngleDeg(-30);
      setAutoBalanceF3(true);
      setPivotX(0);
      setLeftForce(20);
      setLeftDist(1.5);
      setLeftAngle(90);
      setRightForce(30);
      setRightDist(1.0);
      setRightAngle(90);
    } else if (preset === 'orthogonal_345') {
      setF1Magnitude(30);
      setF1AngleDeg(0);
      setF2Magnitude(40);
      setF2AngleDeg(90);
      setAutoBalanceF3(true);
      setPivotX(0);
      setLeftForce(25);
      setLeftDist(1.2);
      setLeftAngle(90);
      setRightForce(20);
      setRightDist(1.5);
      setRightAngle(90);
    } else if (preset === 'imbalanced_torque') {
      setAutoBalanceF3(false);
      setCustomF3Mag(25);
      setCustomF3Angle(160);
      setPivotX(0);
      setLeftForce(40);
      setLeftDist(1.6);
      setLeftAngle(90);
      setRightForce(20);
      setRightDist(1.0);
      setRightAngle(90);
    } else if (preset === 'shifted_fulcrum') {
      // Shifted fulcrum preset balanced with beam mass torque:
      // pivotX = 0.5 m, beamMass = 1.0 kg (g = 9.8 m/s²) => M_beam = +4.90 N·m (CCW)
      // Left force = 25.1 N at r1 = 1.0 m => M_left = +25.10 N·m (CCW)
      // Right force = 30.0 N at r2 = 1.0 m => M_right = 30.00 N·m (CW) => ∑M = 25.1 + 4.9 - 30.0 = 0
      setAutoBalanceF3(true);
      setPivotX(0.5);
      setBeamMass(1.0);
      setLeftForce(25.1);
      setLeftDist(1.0);
      setLeftAngle(90);
      setRightForce(30.0);
      setRightDist(1.0);
      setRightAngle(90);
    }
  };

  const torqueChartData = [
    {
      name: 'Moment lực trái M_trái (Ngược KĐH)',
      value: Number(eqResult.counterClockwiseTorqueNm.toFixed(2)),
    },
    {
      name: 'Moment trọng lượng thanh M_thanh',
      value: Number(eqResult.beamWeightTorqueNm.toFixed(2)),
    },
    {
      name: 'Moment lực phải M_phải (Cùng KĐH)',
      value: Number(eqResult.clockwiseTorqueNm.toFixed(2)),
    },
    {
      name: 'Độ lệch |∑M| (N·m)',
      value: Number(Math.abs(eqResult.netTorqueNm).toFixed(2)),
    },
  ];

  // SVG coordinates for Concurrent Force Board (left half) and Rigid Lever (right half)
  const fScale = 1.3;
  const cx1 = 175;
  const cy1 = 125;
  const p1x = cx1 + eqResult.f1x * fScale;
  const p1y = cy1 - eqResult.f1y * fScale;
  const p2x = cx1 + eqResult.f2x * fScale;
  const p2y = cy1 - eqResult.f2y * fScale;
  const prx = cx1 + eqResult.resultant12x * fScale;
  const pry = cy1 - eqResult.resultant12y * fScale;

  // Lever geometry
  const leverCx = 515 + pivotX * 45;
  const leverCy = 135;
  const tiltDeg = Math.max(-16, Math.min(16, -eqResult.netTorqueNm * 0.45));

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dual Interactive Canvas (Force Board + Lever Torque) */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Thí nghiệm #22 • Bảng Tổng hợp Lực đồng quy & Thanh Cân bằng Moment
              </span>
              <h4 className="text-sm font-semibold text-white">
                {eqResult.isFullEquilibrium
                  ? '✓ HỆ ĐẠT CÂN BẰNG HOÀN TOÀN (∑F⃗ = 0⃗ và ∑M = 0)'
                  : `⚠ CHƯA CÂN BẰNG TOÀN PHẦN (|∑F| = ${eqResult.netForceMagnitude.toFixed(1)} N, ∑M = ${eqResult.netTorqueNm.toFixed(2)} N·m)`}
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => applyPreset('symmetric_balanced')}
                className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-xs font-bold cursor-pointer"
              >
                Cân bằng chuẩn
              </button>
              <button
                onClick={() => applyPreset('orthogonal_345')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Vuông góc 30-40-50N
              </button>
              <button
                onClick={() => applyPreset('imbalanced_torque')}
                className="px-2.5 py-1 rounded-lg bg-amber-600/80 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Mất cân bằng quay
              </button>
              <button
                onClick={() => applyPreset('shifted_fulcrum')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Dịch điểm tựa O
              </button>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 720 260" className="w-full h-auto">
              {/* Divider */}
              <line
                x1="345"
                y1="15"
                x2="345"
                y2="245"
                stroke="#334155"
                strokeDasharray="4 4"
              />

              {/* LEFT PANEL: Concurrent Force Parallelogram Board */}
              <text x="20" y="26" fill="#38bdf8" fontSize="11" fontWeight="700">
                1. TỔNG HỢP LỰC ĐỒNG QUY (QUY TẮC HÌNH BÌNH HÀNH)
              </text>
              <circle
                cx={cx1}
                cy={cy1}
                r="82"
                fill="none"
                stroke="#1e293b"
                strokeWidth="1.5"
              />
              {/* Parallelogram dashed lines */}
              <line
                x1={p1x}
                y1={p1y}
                x2={prx}
                y2={pry}
                stroke="#94a3b8"
                strokeDasharray="4 3"
              />
              <line
                x1={p2x}
                y1={p2y}
                x2={prx}
                y2={pry}
                stroke="#94a3b8"
                strokeDasharray="4 3"
              />
              <SvgArrow x1={cx1} y1={cy1} x2={p1x} y2={p1y} color="#38bdf8" label="F⃗₁" />
              <SvgArrow x1={cx1} y1={cy1} x2={p2x} y2={p2y} color="#a855f7" label="F⃗₂" />
              <SvgArrow
                x1={cx1}
                y1={cy1}
                x2={prx}
                y2={pry}
                color="#10b981"
                label={`F⃗₁₂ (${eqResult.resultant12Magnitude.toFixed(1)}N)`}
                strokeWidth={3}
              />
              <circle cx={cx1} cy={cy1} r="5" fill="#f8fafc" />
              <text x="20" y="238" fill="#cbd5e1" fontSize="10" fontWeight="600">
                Góc (F⃗₁, F⃗₂) = {eqResult.angleBetween12Deg.toFixed(1)}° •{' '}
                {eqResult.isTranslationalEquilibrium
                  ? 'Cân bằng tịnh tiến: ∑F⃗ = 0⃗'
                  : `Hợp lực dư |∑F⃗| = ${eqResult.netForceMagnitude.toFixed(1)} N`}
              </text>

              {/* RIGHT PANEL: Rigid Lever & Torque Balance */}
              <text x="365" y="26" fill="#f59e0b" fontSize="11" fontWeight="700">
                2. QUY TẮC MOMENT LỰC & CÂN BẰNG VẬT RẮN (M = F·d)
              </text>
              {/* Fulcrum triangle */}
              <polygon
                points={`${leverCx},${leverCy} ${leverCx - 16},${leverCy + 34} ${leverCx + 16},${leverCy + 34}`}
                fill="#475569"
                stroke="#94a3b8"
                strokeWidth="1.5"
              />
              <text
                x={leverCx}
                y={leverCy + 48}
                fill="#e2e8f0"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                Trục quay O (x = {pivotX.toFixed(2)}m)
              </text>

              {/* Tilted Rigid Beam */}
              <g transform={`rotate(${tiltDeg}, ${leverCx}, ${leverCy})`}>
                <rect
                  x={515 - 140}
                  y={leverCy - 7}
                  width={280}
                  height={14}
                  rx="4"
                  fill="#cbd5e1"
                  stroke="#475569"
                />
                <circle cx={leverCx} cy={leverCy} r="4.5" fill="#0f172a" />

                {/* Left Force Vector (angle leftAngle relative to lever beam) */}
                <SvgArrow
                  x1={leverCx - leftDist * 65}
                  y1={leverCy}
                  x2={
                    leverCx -
                    leftDist * 65 +
                    Math.cos((leftAngle * Math.PI) / 180) * Math.min(75, leftForce * 1.4)
                  }
                  y2={
                    leverCy +
                    Math.sin((leftAngle * Math.PI) / 180) * Math.min(75, leftForce * 1.4)
                  }
                  color="#38bdf8"
                  label={`F_T=${leftForce}N`}
                />
                {/* Right Force Vector */}
                <SvgArrow
                  x1={leverCx + rightDist * 65}
                  y1={leverCy}
                  x2={
                    leverCx +
                    rightDist * 65 +
                    Math.cos((rightAngle * Math.PI) / 180) * Math.min(75, rightForce * 1.4)
                  }
                  y2={
                    leverCy +
                    Math.sin((rightAngle * Math.PI) / 180) * Math.min(75, rightForce * 1.4)
                  }
                  color="#f43f5e"
                  label={`F_P=${rightForce}N`}
                />
              </g>

              <text x="365" y="238" fill="#cbd5e1" fontSize="10" fontWeight="600">
                M_trái = {eqResult.counterClockwiseTorqueNm.toFixed(2)} | M_thanh ={' '}
                {eqResult.beamWeightTorqueNm.toFixed(2)} | M_phải ={' '}
                {eqResult.clockwiseTorqueNm.toFixed(2)} | ∑M ={' '}
                {eqResult.netTorqueNm.toFixed(2)} N·m
              </text>
            </svg>
          </div>

          {/* Separate Equilibrium Readout Badges */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div
              className={`p-3 rounded-xl border ${
                eqResult.isTranslationalEquilibrium
                  ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200'
                  : 'bg-amber-950/60 border-amber-600/60 text-amber-200'
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">
                1. Điều kiện cân bằng tịnh tiến (Bảng lực)
              </div>
              <div className="text-xs font-bold mt-0.5">
                {eqResult.isTranslationalEquilibrium
                  ? '✓ ∑F⃗ = 0⃗ (Đạt cân bằng tịnh tiến)'
                  : `✗ |∑F⃗| = ${eqResult.netForceMagnitude.toFixed(2)} N ≠ 0`}
              </div>
            </div>

            <div
              className={`p-3 rounded-xl border ${
                eqResult.isRotationalEquilibrium
                  ? 'bg-emerald-950/60 border-emerald-600/60 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-600/60 text-rose-200'
              }`}
            >
              <div className="text-[10px] font-bold uppercase opacity-80">
                2. Điều kiện cân bằng quay (Quy tắc Moment)
              </div>
              <div className="text-xs font-bold mt-0.5">
                {eqResult.isRotationalEquilibrium
                  ? '✓ ∑M = 0 N·m (Đạt cân bằng quay)'
                  : `✗ ∑M = ${eqResult.netTorqueNm.toFixed(2)} N·m (${
                      eqResult.rotationDirection === 'ccw'
                        ? 'Quay ngược KĐH'
                        : 'Quay cùng KĐH'
                    })`}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-400">
                Phản lực liên kết tại trục quay O
              </div>
              <div className="text-xs font-mono font-bold text-sky-400 mt-0.5">
                R_Oy = {eqResult.supportReactionForceN.toFixed(2)} N • |R⃗_O| = {eqResult.totalPinReactionForceN.toFixed(2)} N (d₁={eqResult.leftLeverArm.toFixed(2)}m, d₂={eqResult.rightLeverArm.toFixed(2)}m)
              </div>
            </div>
          </div>
        </div>

        {/* Right: Controls for Concurrent Forces & Lever Arms */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h4 className="text-sm font-bold text-slate-900">
                Thông số Lực đồng quy & Cánh tay đòn
              </h4>
            </div>
            <button
              onClick={() => applyPreset('symmetric_balanced')}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-2.5 rounded-xl bg-sky-50/60 border border-sky-200/80 space-y-2">
              <div className="font-bold text-sky-900">Phần A: Hai lực đồng quy F⃗₁, F⃗₂</div>
              <div>
                <div className="flex justify-between">
                  <span>Lực F₁ & Góc α₁:</span>
                  <span className="font-mono font-bold">
                    {f1Magnitude} N / {f1AngleDeg}°
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <input
                    type="range"
                    min={5}
                    max={60}
                    value={f1Magnitude}
                    onChange={e => setF1Magnitude(Number(e.target.value))}
                    className="accent-sky-600"
                  />
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={f1AngleDeg}
                    onChange={e => setF1AngleDeg(Number(e.target.value))}
                    className="accent-sky-600"
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Lực F₂ & Góc α₂:</span>
                  <span className="font-mono font-bold">
                    {f2Magnitude} N / {f2AngleDeg}°
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <input
                    type="range"
                    min={5}
                    max={60}
                    value={f2Magnitude}
                    onChange={e => setF2Magnitude(Number(e.target.value))}
                    className="accent-purple-600"
                  />
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    value={f2AngleDeg}
                    onChange={e => setF2AngleDeg(Number(e.target.value))}
                    className="accent-purple-600"
                  />
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-2">
              <div className="font-bold text-amber-950">
                Phần B: Thanh rắn & Cánh tay đòn Moment
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Vị trí điểm tựa O (pivotX):</span>
                  <span className="font-mono font-bold">{pivotX.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min={-0.6}
                  max={0.6}
                  step={0.05}
                  value={pivotX}
                  onChange={e => setPivotX(parseFloat(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>

              <div>
                <div className="flex justify-between">
                  <span>Bên trái: F_trái = {leftForce} N • r₁ = {leftDist} m</span>
                  <span className="font-mono font-bold text-sky-700">
                    M₁ = {eqResult.counterClockwiseTorqueNm.toFixed(1)} N·m
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <input
                    type="range"
                    min={5}
                    max={50}
                    step={1}
                    value={leftForce}
                    onChange={e => setLeftForce(Number(e.target.value))}
                    className="accent-sky-600"
                  />
                  <input
                    type="range"
                    min={0.2}
                    max={2.0}
                    step={0.1}
                    value={leftDist}
                    onChange={e => setLeftDist(parseFloat(e.target.value))}
                    className="accent-sky-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between">
                  <span>Bên phải: F_phải = {rightForce} N • r₂ = {rightDist} m</span>
                  <span className="font-mono font-bold text-rose-700">
                    M₂ = {eqResult.clockwiseTorqueNm.toFixed(1)} N·m
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <input
                    type="range"
                    min={5}
                    max={50}
                    step={1}
                    value={rightForce}
                    onChange={e => setRightForce(Number(e.target.value))}
                    className="accent-rose-600"
                  />
                  <input
                    type="range"
                    min={0.2}
                    max={2.0}
                    step={0.1}
                    value={rightDist}
                    onChange={e => setRightDist(parseFloat(e.target.value))}
                    className="accent-rose-600"
                  />
                </div>
              </div>

              {difficultyMode !== 'introductory' && (
                <div>
                  <div className="flex justify-between">
                    <span>Góc nghiêng lực bên trái θ₁:</span>
                    <span className="font-mono font-bold">{leftAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={90}
                    step={5}
                    value={leftAngle}
                    onChange={e => setLeftAngle(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Torque Comparison Chart */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <h4 className="text-xs sm:text-sm font-bold text-slate-900">
          Đồ thị Đối chiếu Moment lực hai phía trục quay O (N·m)
        </h4>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={torqueChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" name="Moment lực (N·m)" fill="#0284c7" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Dự đoán: Nếu một vật rắn có tổng các lực tác dụng bằng 0 (∑F⃗ = 0⃗) nhưng hai lực tác dụng tạo thành một ngẫu lực lệch tâm (∑M ≠ 0), vật sẽ ở trạng thái nào?"
        hypothesisOptions={[
          'Vật không chuyển động tịnh tiến nhưng sẽ quay quanh trục do tổng moment lực khác 0.',
          'Vật đứng yên hoàn toàn vì tổng lực đã bằng 0.',
          'Vật chỉ chuyển động thẳng đều mà không quay.',
        ]}
        recommendedHypothesisIndex={0}
        conclusionSummary={[
          'Hợp lực của hai lực đồng quy tuân theo quy tắc hình bình hành: F² = F₁² + F₂² + 2F₁F₂cosα.',
          'Moment lực M = F·d = F·r·sinθ đặc trưng cho tác dụng làm quay của lực quanh trục.',
          'Điều kiện cân bằng tổng quát của vật rắn đòi hỏi đồng thời: Cân bằng tịnh tiến (∑F⃗ = 0⃗) và Cân bằng quay (∑M = 0).',
        ]}
        questions={[
          {
            id: 'fe-q1',
            question:
              'Hai lực đồng quy có độ lớn F₁ = 30 N và F₂ = 40 N vuông góc với nhau (α = 90°). Độ lớn hợp lực F₁₂ là:',
            options: ['50 N', '70 N', '10 N', '35 N'],
            correctIndex: 0,
            explanation:
              'Khi α = 90°, cos90° = 0 nên F = √(F₁² + F₂²) = √(30² + 40²) = 50 N.',
          },
          {
            id: 'fe-q2',
            question:
              'Trên thanh chắn cân bằng có trục quay O, bên trái treo lực F₁ = 20 N cách O đoạn d₁ = 1.5 m. Để thanh nằm ngang cân bằng, lực F₂ = 30 N bên phải phải đặt cách O một đoạn d₂ bằng:',
            options: ['d₂ = 1.0 m', 'd₂ = 1.5 m', 'd₂ = 2.25 m', 'd₂ = 0.5 m'],
            correctIndex: 0,
            explanation:
              'Theo quy tắc moment lực: M₁ = M₂ ⇔ F₁·d₁ = F₂·d₂ ⇒ 20 × 1.5 = 30 × d₂ ⇒ d₂ = 1.0 m.',
          },
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXP #23: WORK, POWER & CONSERVATION OF MECHANICAL ENERGY
// ============================================================================
const WorkEnergyConservationSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [massKg, setMassKg] = useState<number>(2.0);
  const [initialHeight, setInitialHeight] = useState<number>(8.0);
  const [initialSpeed, setInitialSpeed] = useState<number>(0);
  const [appliedForceN, setAppliedForceN] = useState<number>(0);
  const [forceAngleDeg, setForceAngleDeg] = useState<number>(0);
  const [inclineAngleDeg, setInclineAngleDeg] = useState<number>(30);
  const [muK, setMuK] = useState<number>(0);
  const [maxDistance, setMaxDistance] = useState<number>(16);
  const [s, setS] = useState<number>(8);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const effectiveMaxDistance = useMemo(() => {
    if (inclineAngleDeg > 0 && initialHeight > 0) {
      const sinTheta = Math.sin((inclineAngleDeg * Math.PI) / 180);
      return Number((initialHeight / Math.max(0.05, sinTheta)).toFixed(2));
    }
    return maxDistance;
  }, [inclineAngleDeg, initialHeight, maxDistance]);

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setS(prev => {
        if (prev + dt * 4 >= effectiveMaxDistance) {
          setIsPlaying(false);
          return effectiveMaxDistance;
        }
        return prev + dt * 4;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, effectiveMaxDistance]);

  const current = useMemo(
    () =>
      calculateWorkAndMechanicalEnergy({
        massKg,
        initialHeightMeters: initialHeight,
        initialSpeedMps: initialSpeed,
        appliedForceN,
        forceAngleDeg,
        inclineAngleDeg,
        displacementMeters: s,
        muK,
        durationSeconds: Math.max(0.5, s / 4),
      }),
    [massKg, initialHeight, initialSpeed, appliedForceN, forceAngleDeg, inclineAngleDeg, s, muK]
  );

  const energyProfileData = useMemo(() => {
    const pts = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const si = (effectiveMaxDistance * i) / steps;
      const res = calculateWorkAndMechanicalEnergy({
        massKg,
        initialHeightMeters: initialHeight,
        initialSpeedMps: initialSpeed,
        appliedForceN,
        forceAngleDeg,
        inclineAngleDeg,
        displacementMeters: si,
        muK,
      });
      pts.push({
        s: Number(si.toFixed(1)),
        Wd: Number(res.finalKineticEnergyJ.toFixed(2)),
        Wt: Number(res.finalPotentialEnergyJ.toFixed(2)),
        W_total: Number(res.finalMechanicalEnergyJ.toFixed(2)),
        Q_heat: Number(res.thermalEnergyDissipatedJ.toFixed(2)),
      });
    }
    return pts;
  }, [massKg, initialHeight, initialSpeed, appliedForceN, forceAngleDeg, inclineAngleDeg, effectiveMaxDistance, muK]);

  const applyPreset = (preset: 'ideal_conservation' | 'frictional_dissipation' | 'horizontal_pull') => {
    setIsPlaying(false);
    if (preset === 'ideal_conservation') {
      setMassKg(2.0);
      setInitialHeight(8.0);
      setInitialSpeed(0);
      setAppliedForceN(0);
      setInclineAngleDeg(30);
      setMuK(0);
      setMaxDistance(16);
      setS(8);
    } else if (preset === 'frictional_dissipation') {
      setMassKg(2.0);
      setInitialHeight(8.0);
      setInitialSpeed(0);
      setAppliedForceN(0);
      setInclineAngleDeg(30);
      setMuK(0.2);
      setMaxDistance(16);
      setS(8);
    } else if (preset === 'horizontal_pull') {
      setMassKg(2.0);
      setInitialHeight(0);
      setInitialSpeed(2);
      setAppliedForceN(15);
      setForceAngleDeg(0);
      setInclineAngleDeg(0);
      setMuK(0.1);
      setMaxDistance(12);
      setS(6);
    }
  };

  const progressRatio = current.displacementMeters / Math.max(0.5, effectiveMaxDistance);
  const startX = 95;
  const startY = inclineAngleDeg > 0 ? 55 : 155;
  const endX = 590;
  const endY = 175;
  const blockX = startX + (endX - startX) * progressRatio;
  const blockY = startY + (endY - startY) * progressRatio;

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Track & Energy Bars */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Thí nghiệm #23 • Công, Công suất & Định luật Bảo toàn Cơ năng
              </span>
              <h4 className="text-sm font-semibold text-white">
                {current.isMechanicalEnergyConserved
                  ? `✓ BẢO TOÀN CƠ NĂNG: W = W_đ + W_t = ${current.finalMechanicalEnergyJ.toFixed(2)} J = const`
                  : `Độ biến thiên cơ năng ΔW = ${current.mechanicalEnergyChangeJ.toFixed(2)} J • Nhiệt ma sát Q = ${current.thermalEnergyDissipatedJ.toFixed(2)} J`}
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => applyPreset('ideal_conservation')}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Bảo toàn lý tưởng (μ = 0)
              </button>
              <button
                onClick={() => applyPreset('frictional_dissipation')}
                className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Có ma sát (μ = 0.20)
              </button>
              <button
                onClick={() => applyPreset('horizontal_pull')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Lực kéo ngang (F = 15N)
              </button>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4">
            <svg viewBox="0 0 700 220" className="w-full h-auto">
              {/* Ground & Slope */}
              <line x1="50" y1="185" x2="650" y2="185" stroke="#475569" strokeWidth="2" />
              {inclineAngleDeg > 0 && (
                <polygon
                  points={`${startX},${startY + 10} ${endX},${endY + 10} ${startX},${endY + 10}`}
                  fill="#1e293b"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                />
              )}
              <line
                x1={startX}
                y1={startY + 10}
                x2={endX}
                y2={endY + 10}
                stroke="#38bdf8"
                strokeWidth="3"
              />

              {/* Moving Cart / Block */}
              <circle
                cx={blockX}
                cy={blockY}
                r="16"
                fill="#0284c7"
                stroke="#e0f2fe"
                strokeWidth="2.5"
              />
              <text
                x={blockX}
                y={blockY + 4}
                fill="#ffffff"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                m
              </text>

              {/* Velocity vector */}
              <SvgArrow
                x1={blockX}
                y1={blockY}
                x2={blockX + current.finalSpeedMps * 7}
                y2={blockY + (inclineAngleDeg > 0 ? current.finalSpeedMps * 2.2 : 0)}
                color="#10b981"
                label={`v = ${current.finalSpeedMps.toFixed(2)} m/s`}
              />

              {/* Live Energy Mini Bars on Right of SVG */}
              <text x="480" y="28" fill="#e2e8f0" fontSize="11" fontWeight="700">
                CÁN CÂN NĂNG LƯỢNG TỨC THỜI (J):
              </text>
              {[
                { label: 'W_đ', val: current.finalKineticEnergyJ, color: '#10b981', x: 500 },
                { label: 'W_t', val: current.finalPotentialEnergyJ, color: '#38bdf8', x: 545 },
                { label: 'Q_ms', val: current.thermalEnergyDissipatedJ, color: '#f43f5e', x: 590 },
                { label: 'W_tp', val: current.finalMechanicalEnergyJ, color: '#f59e0b', x: 635 },
              ].map(bar => {
                const maxE = Math.max(200, current.initialMechanicalEnergyJ * 1.2);
                const hPx = Math.min(100, (bar.val / maxE) * 100);
                return (
                  <g key={bar.label}>
                    <rect
                      x={bar.x}
                      y={140 - hPx}
                      width="26"
                      height={Math.max(2, hPx)}
                      rx="3"
                      fill={bar.color}
                    />
                    <text
                      x={bar.x + 13}
                      y={155}
                      fill="#cbd5e1"
                      fontSize="10"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {bar.label}
                    </text>
                    <text
                      x={bar.x + 13}
                      y={135 - hPx}
                      fill={bar.color}
                      fontSize="9"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {bar.val.toFixed(0)}J
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Playback & Readouts */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (s >= effectiveMaxDistance) setS(0);
                  setIsPlaying(prev => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Chạy mô phỏng'}</span>
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setS(prev => Math.min(effectiveMaxDistance, prev + 1));
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Tiến thêm Δs = 1 m"
              >
                <StepForward className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setS(0);
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Đưa về đỉnh dốc s = 0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-200">
              <span className="px-2.5 py-1 rounded bg-slate-800">
                s_thực = {current.displacementMeters.toFixed(2)} m (h = {current.finalHeightMeters.toFixed(2)} m)
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-800 text-emerald-400">
                v = {current.finalSpeedMps.toFixed(2)} m/s (Lý tưởng:{' '}
                {current.frictionlessComparisonSpeedMps.toFixed(2)} m/s)
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-800 text-amber-300">
                P_tb = {current.averagePowerWatts.toFixed(1)} W
              </span>
            </div>
          </div>

          {current.hasStoppedDueToFriction && current.stoppingDistanceM !== null && (
            <div className="p-2.5 rounded-xl bg-amber-950/70 border border-amber-600/70 text-xs text-amber-200 flex items-center justify-between">
              <span>
                ⚠ Lực cản ma sát lớn hơn lực phát động: Vật dừng hẳn tại quãng đường giới hạn{' '}
                <strong className="font-mono text-amber-300">
                  s_dừng = {current.stoppingDistanceM.toFixed(2)} m
                </strong>{' '}
                (Động năng W_đ = 0 J, công ma sát không tiếp tục sinh thêm sau khi vật dừng).
              </span>
            </div>
          )}
        </div>

        {/* Right: Sliders */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h4 className="text-sm font-bold text-slate-900">Thông số Công & Năng lượng</h4>
            </div>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Vị trí quãng đường khảo sát s (Tối đa {effectiveMaxDistance} m):</span>
              <span className="font-mono text-sky-700">{s.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={0}
              max={effectiveMaxDistance}
              step={0.5}
              value={Math.min(s, effectiveMaxDistance)}
              onChange={e => {
                setIsPlaying(false);
                setS(parseFloat(e.target.value));
              }}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Khối lượng vật m:</span>
              <span className="font-mono">{massKg.toFixed(1)} kg</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              value={massKg}
              onChange={e => setMassKg(parseFloat(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Độ cao ban đầu h₀:</span>
              <span className="font-mono">{initialHeight.toFixed(1)} m</span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={0.5}
              value={initialHeight}
              onChange={e => setInitialHeight(parseFloat(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Hệ số ma sát trượt μ_k:</span>
              <span className="font-mono text-rose-600">{muK.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.02}
              value={muK}
              onChange={e => setMuK(parseFloat(e.target.value))}
              className="w-full accent-rose-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Lực kéo ngoài F (N):</span>
              <span className="font-mono">{appliedForceN} N</span>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={appliedForceN}
              onChange={e => setAppliedForceN(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span>Công trọng lực A_P:</span>
              <span className="font-bold text-sky-700">{current.workByGravityJ.toFixed(2)} J</span>
            </div>
            <div className="flex justify-between">
              <span>Công lực kéo A_F:</span>
              <span className="font-bold text-emerald-700">
                {current.workByAppliedForceJ.toFixed(2)} J
              </span>
            </div>
            <div className="flex justify-between">
              <span>Công lực ma sát A_ms:</span>
              <span className="font-bold text-rose-700">
                {current.workByFrictionJ.toFixed(2)} J
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1">
              <span>Định lý động năng ΔW_đ = A_net:</span>
              <span className="font-bold text-slate-900">{current.netWorkJ.toFixed(2)} J</span>
            </div>
          </div>
        </div>
      </div>

      {/* Energy Transformation Chart */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <h4 className="text-xs sm:text-sm font-bold text-slate-900">
          Đồ thị Chuyển hóa Động năng W_đ(s), Thế năng W_t(s), Cơ năng W(s) và Nhiệt năng ma sát Q(s)
        </h4>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={energyProfileData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="s"
                label={{ value: 'Quãng đường s (m)', position: 'insideBottomRight', offset: -4, fontSize: 11 }}
                tick={{ fontSize: 11 }}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="Wd" name="Động năng W_đ (J)" stroke="#10b981" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="Wt" name="Thế năng W_t (J)" stroke="#0284c7" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="W_total" name="Cơ năng W = W_đ + W_t (J)" stroke="#f59e0b" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="Q_heat" name="Nhiệt hao phí Q_ms (J)" stroke="#f43f5e" strokeWidth={2} strokeDasharray="4 3" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Dự đoán: Khi vật trượt từ đỉnh dốc xuống chân dốc không ma sát (μ_k = 0), nếu tăng gấp đôi khối lượng m của vật thì vận tốc ở chân dốc sẽ thay đổi như thế nào?"
        hypothesisOptions={[
          'Vận tốc ở chân dốc không đổi vì v = √(2gh₀) độc lập với khối lượng m.',
          'Vận tốc ở chân dốc tăng gấp đôi.',
          'Vận tốc ở chân dốc giảm đi một nửa.',
        ]}
        recommendedHypothesisIndex={0}
        conclusionSummary={[
          'Khi bỏ qua ma sát và ngoại lực không thế, cơ năng được bảo toàn: W = W_đ + W_t = ½mv² + mgh = const.',
          'Theo định lý động năng: Độ biến thiên động năng bằng tổng công của các ngoại lực tác dụng lên vật (W_đ - W_đ0 = A_net).',
          'Khi có ma sát trượt, độ giảm cơ năng bằng độ lớn công cản của lực ma sát chuyển hóa thành nội năng (nhiệt): ΔW = A_ms = -F_ms·s.',
        ]}
        questions={[
          {
            id: 'we-q1',
            question:
              'Một vật khối lượng m = 2 kg được thả trượt không vận tốc đầu từ độ cao h₀ = 5 m trên máng nhẵn không ma sát (lấy g = 9.8 m/s²). Cơ năng của vật tại chân dốc là:',
            options: ['98 J', '49 J', '10 J', '196 J'],
            correctIndex: 0,
            explanation:
              'Cơ năng bảo toàn bằng thế năng ban đầu tại đỉnh dốc: W = m·g·h₀ = 2 × 9.8 × 5 = 98 J.',
          },
          {
            id: 'we-q2',
            question:
              'Khi hệ số ma sát trượt μ_k > 0, đường biểu diễn Cơ năng toàn phần W(s) trên đồ thị có dạng như thế nào theo quãng đường s?',
            options: [
              'Giảm bậc nhất theo s với độ dốc bằng -F_ms, phần cơ năng mất đi chuyển thành nhiệt Q = F_ms·s',
              'Giữ nguyên nằm ngang không đổi',
              'Tăng tuyến tính theo quãng đường s',
              'Biến thiên tuần hoàn hình sin',
            ],
            correctIndex: 0,
            explanation:
              'Vì W(s) = W₀ + A_ms = W₀ - F_ms·s nên cơ năng giảm tuyến tính theo quãng đường trượt s.',
          },
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXP #24: MOMENTUM & 1D ELASTIC / INELASTIC COLLISIONS
// ============================================================================
const MomentumCollisionsSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [m1Kg, setM1Kg] = useState<number>(2.0);
  const [v1Initial, setV1Initial] = useState<number>(6.0);
  const [m2Kg, setM2Kg] = useState<number>(2.0);
  const [v2Initial, setV2Initial] = useState<number>(0.0);
  const [restitution, setRestitution] = useState<number>(1.0);
  const [contactTimeSeconds, setContactTimeSeconds] = useState<number>(0.05);
  const [simTime, setSimTime] = useState<number>(0); // 0..2s, collision at t=1.0s
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const colResult = useMemo(
    () =>
      calculateOneDimensionalCollision({
        m1Kg,
        v1InitialMps: v1Initial,
        m2Kg,
        v2InitialMps: v2Initial,
        restitution,
        contactTimeSeconds,
      }),
    [m1Kg, v1Initial, m2Kg, v2Initial, restitution, contactTimeSeconds]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setSimTime(prev => {
        if (prev + dt >= 2.0) {
          setIsPlaying(false);
          return 2.0;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const applyPreset = (
    preset: 'elastic_equal_mass' | 'inelastic_stick' | 'head_on_elastic' | 'partially_inelastic'
  ) => {
    setIsPlaying(false);
    setSimTime(0);
    if (preset === 'elastic_equal_mass') {
      setM1Kg(2.0);
      setV1Initial(6.0);
      setM2Kg(2.0);
      setV2Initial(0.0);
      setRestitution(1.0);
    } else if (preset === 'inelastic_stick') {
      setM1Kg(2.0);
      setV1Initial(6.0);
      setM2Kg(2.0);
      setV2Initial(0.0);
      setRestitution(0.0);
    } else if (preset === 'head_on_elastic') {
      setM1Kg(3.0);
      setV1Initial(5.0);
      setM2Kg(2.0);
      setV2Initial(-4.0);
      setRestitution(1.0);
    } else if (preset === 'partially_inelastic') {
      setM1Kg(2.5);
      setV1Initial(6.0);
      setM2Kg(1.5);
      setV2Initial(-2.0);
      setRestitution(0.5);
    }
  };

  // Position along air track around collision point X_col = 350 at t = 1.0s
  // If v1 <= v2 (colResult.willCollide === false), Cart 1 never catches Cart 2
  const scaleV = 22;
  const xCol = 350;
  const isPostCollision = colResult.willCollide && simTime >= 1.0;
  const x1 = !colResult.willCollide
    ? 200 + simTime * v1Initial * scaleV
    : !isPostCollision
    ? xCol - 28 - (1.0 - simTime) * v1Initial * scaleV
    : xCol - 28 + (simTime - 1.0) * colResult.v1FinalMps * scaleV;
  const x2 = !colResult.willCollide
    ? 420 + simTime * v2Initial * scaleV
    : !isPostCollision
    ? xCol + 28 - (1.0 - simTime) * v2Initial * scaleV
    : xCol + 28 + (simTime - 1.0) * colResult.v2FinalMps * scaleV;

  const comparisonChartData = [
    {
      metric: 'Tổng Động lượng p (kg·m/s)',
      Before: Number(colResult.totalMomentumBefore.toFixed(2)),
      After: Number(colResult.totalMomentumAfter.toFixed(2)),
    },
    {
      metric: 'Tổng Động năng W_đ (J)',
      Before: Number(colResult.kineticEnergyBeforeJ.toFixed(2)),
      After: Number(colResult.kineticEnergyAfterJ.toFixed(2)),
    },
  ];

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Air Track Collision Canvas */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Thí nghiệm #24 • Bảo toàn Động lượng: Va chạm Đàn hồi & Va chạm Mềm
              </span>
              <h4 className="text-sm font-semibold text-white">
                {colResult.willCollide
                  ? `p_trước = ${colResult.totalMomentumBefore.toFixed(2)} kg·m/s = p_sau = ${colResult.totalMomentumAfter.toFixed(2)} kg·m/s • Hao phí W_đ: ${colResult.kineticEnergyLossPercent.toFixed(1)}%`
                  : `⚠ KHÔNG XẢY RA VA CHẠM (v₁ = ${v1Initial} m/s ≤ v₂ = ${v2Initial} m/s nên Xe 1 ở bên trái không đuổi kịp Xe 2)`}
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => applyPreset('elastic_equal_mass')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  restitution === 1
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Đàn hồi (e = 1)
              </button>
              <button
                onClick={() => applyPreset('inelastic_stick')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  restitution === 0
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Va chạm mềm (e = 0)
              </button>
              <button
                onClick={() => applyPreset('head_on_elastic')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Ngược chiều trực diện
              </button>
              <button
                onClick={() => applyPreset('partially_inelastic')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Không hoàn toàn đàn hồi (e=0.5)
              </button>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4">
            <svg viewBox="0 0 700 200" className="w-full h-auto">
              <text x="30" y="26" fill="#94a3b8" fontSize="11" fontWeight="700">
                BĂNG ĐỆM KHÍ KHÔNG MA SÁT (TRỤC Ox) —{' '}
                {!colResult.willCollide
                  ? 'HAI XE CHUYỂN ĐỘNG TÁCH RỜI (v₁ ≤ v₂ — KHÔNG VA CHẠM)'
                  : isPostCollision
                  ? 'TRẠNG THÁI SAU VA CHẠM (t > 1.0s)'
                  : 'TRẠNG THÁI TRƯỚC VA CHẠM (t < 1.0s)'}
              </text>
              {/* Air Track Rail */}
              <rect x="30" y="138" width="640" height="12" rx="4" fill="#334155" />

              {/* Cart 1 */}
              <rect
                x={Math.max(35, Math.min(610, x1 - 26))}
                y="98"
                width="52"
                height="38"
                rx="6"
                fill="#0284c7"
                stroke="#e0f2fe"
                strokeWidth="2"
              />
              <text
                x={Math.max(61, Math.min(636, x1))}
                y="121"
                fill="#ffffff"
                fontSize="11"
                fontWeight="700"
                textAnchor="middle"
              >
                m₁={m1Kg}kg
              </text>
              <SvgArrow
                x1={Math.max(61, Math.min(636, x1))}
                y1={84}
                x2={
                  Math.max(61, Math.min(636, x1)) +
                  (isPostCollision ? colResult.v1FinalMps : v1Initial) * 10
                }
                y2={84}
                color="#38bdf8"
                label={`v₁=${(isPostCollision ? colResult.v1FinalMps : v1Initial).toFixed(2)}m/s`}
              />

              {/* Cart 2 */}
              <rect
                x={Math.max(35, Math.min(610, x2 - 26))}
                y="98"
                width="52"
                height="38"
                rx="6"
                fill="#e11d48"
                stroke="#ffe4e6"
                strokeWidth="2"
              />
              <text
                x={Math.max(61, Math.min(636, x2))}
                y="121"
                fill="#ffffff"
                fontSize="11"
                fontWeight="700"
                textAnchor="middle"
              >
                m₂={m2Kg}kg
              </text>
              <SvgArrow
                x1={Math.max(61, Math.min(636, x2))}
                y1={64}
                x2={
                  Math.max(61, Math.min(636, x2)) +
                  (isPostCollision ? colResult.v2FinalMps : v2Initial) * 10
                }
                y2={64}
                color="#fb7185"
                label={`v₂=${(isPostCollision ? colResult.v2FinalMps : v2Initial).toFixed(2)}m/s`}
              />
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (simTime >= 2.0) setSimTime(0);
                  setIsPlaying(prev => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Mô phỏng va chạm'}</span>
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setSimTime(prev => (prev < 1.0 ? 1.2 : 0));
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {isPostCollision ? 'Xem Trước va chạm' : 'Xem Sau va chạm'}
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setSimTime(0);
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded bg-slate-800 text-sky-300">
                v₁′ = {colResult.v1FinalMps.toFixed(2)} m/s
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-800 text-rose-300">
                v₂′ = {colResult.v2FinalMps.toFixed(2)} m/s
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-800 text-emerald-300">
                Δp₁ = {colResult.impulseOn1Ns.toFixed(2)} N·s
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-800 text-amber-300">
                |F_tb| (Δt={contactTimeSeconds}s) = {colResult.averageImpactForceN.toFixed(1)} N
              </span>
            </div>
          </div>
        </div>

        {/* Right: Collision Parameters */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Sliders className="w-4 h-4 text-sky-600" />
            <h4 className="text-sm font-bold text-slate-900">Thông số Hai xe & Hệ số phục hồi</h4>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Hệ số phục hồi e (0: Mềm, 1: Đàn hồi):</span>
              <span className="font-mono text-emerald-700">{restitution.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={restitution}
              onChange={e => setRestitution(parseFloat(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Xe 1 (Trái): m₁ = {m1Kg} kg • v₁ = {v1Initial} m/s</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <input
                type="range"
                min={0.5}
                max={8}
                step={0.5}
                value={m1Kg}
                onChange={e => setM1Kg(parseFloat(e.target.value))}
                className="accent-sky-600"
              />
              <input
                type="range"
                min={-8}
                max={10}
                step={0.5}
                value={v1Initial}
                onChange={e => setV1Initial(parseFloat(e.target.value))}
                className="accent-sky-600"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Xe 2 (Phải): m₂ = {m2Kg} kg • v₂ = {v2Initial} m/s</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <input
                type="range"
                min={0.5}
                max={8}
                step={0.5}
                value={m2Kg}
                onChange={e => setM2Kg(parseFloat(e.target.value))}
                className="accent-rose-600"
              />
              <input
                type="range"
                min={-10}
                max={8}
                step={0.5}
                value={v2Initial}
                onChange={e => setV2Initial(parseFloat(e.target.value))}
                className="accent-rose-600"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Thời gian tiếp xúc va chạm Δt (tính F_tb = |Δp|/Δt):</span>
              <span className="font-mono text-amber-700">{contactTimeSeconds.toFixed(2)} s</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={0.25}
              step={0.01}
              value={contactTimeSeconds}
              onChange={e => setContactTimeSeconds(parseFloat(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span>Tổng động lượng trước/sau:</span>
              <span className="font-bold text-emerald-700">
                {colResult.totalMomentumBefore.toFixed(2)} = {colResult.totalMomentumAfter.toFixed(2)} kg·m/s
              </span>
            </div>
            <div className="flex justify-between">
              <span>Vận tốc khối tâm v_G:</span>
              <span className="font-bold text-sky-700">
                {colResult.centerOfMassVelocityMps.toFixed(2)} m/s
              </span>
            </div>
            <div className="flex justify-between">
              <span>Động năng trước → sau:</span>
              <span className="font-bold text-amber-800">
                {colResult.kineticEnergyBeforeJ.toFixed(2)} J → {colResult.kineticEnergyAfterJ.toFixed(2)} J
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Momentum vs Kinetic Energy Chart */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <h4 className="text-xs sm:text-sm font-bold text-slate-900">
          Đồ thị So sánh Tổng Động lượng và Tổng Động năng Trước vs. Sau va chạm
        </h4>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Before" name="Trước va chạm" fill="#0284c7" radius={[4, 4, 0, 0]} />
              <Bar dataKey="After" name="Sau va chạm" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Dự đoán: Khi xe 1 (m₁ = 2 kg, v₁ = 6 m/s) va chạm đàn hồi xuyên tâm (e = 1) vào xe 2 đứng yên có cùng khối lượng (m₂ = 2 kg, v₂ = 0), hiện tượng gì xảy ra sau va chạm?"
        hypothesisOptions={[
          'Hai xe trao đổi vận tốc cho nhau: xe 1 dừng lại (v₁′ = 0) và xe 2 chuyển động với v₂′ = 6 m/s.',
          'Hai xe dính vào nhau và cùng chuyển động với vận tốc 3 m/s.',
          'Xe 1 bật ngược lại với vận tốc -6 m/s, xe 2 đứng yên.',
        ]}
        recommendedHypothesisIndex={0}
        conclusionSummary={[
          'Trong hệ cô lập, tổng động lượng p⃗ = m₁v⃗₁ + m₂v⃗₂ luôn được bảo toàn trong mọi loại va chạm (đàn hồi và mềm).',
          'Trong va chạm tuyệt đối đàn hồi (e = 1): Cả động lượng và động năng đều bảo toàn.',
          'Trong va chạm mềm (e = 0): Hai vật dính vào nhau cùng vận tốc v′ = (m₁v₁ + m₂v₂)/(m₁ + m₂), một phần động năng chuyển hóa thành nhiệt và biến dạng.',
        ]}
        questions={[
          {
            id: 'cl-q1',
            question:
              'Hai viên bi cùng khối lượng m = 2 kg chuyển động đến va chạm mềm (dính vào nhau). Trước va chạm v₁ = 6 m/s và v₂ = 0 m/s. Phần trăm động năng bị tiêu hao sau va chạm là:',
            options: ['50%', '0%', '25%', '100%'],
            correctIndex: 0,
            explanation:
              'Sau va chạm mềm v′ = 3 m/s. W_đ0 = ½·2·6² = 36 J; W_đ′ = ½·(2+2)·3² = 18 J. Hao phí ΔW_đ = 18 J (chiếm 50%).',
          },
          {
            id: 'cl-q2',
            question:
              'Xung lượng của lực tác dụng lên vật 1 trong thời gian va chạm Δt được xác định bởi biểu thức nào?',
            options: [
              'F⃗_tb · Δt = Δp⃗₁ = m₁v⃗₁′ - m₁v⃗₁',
              'F⃗_tb · Δt = ½m₁v₁²',
              'F⃗_tb / Δt = Δp⃗₁',
              'F⃗_tb · Δt = m₁ + m₂',
            ],
            correctIndex: 0,
            explanation:
              'Theo định luật II Newton dạng xung lượng - động lượng: độ biến thiên động lượng của vật bằng xung lượng của lực tác dụng trong khoảng thời gian Δt.',
          },
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXP #25: UNIFORM CIRCULAR MOTION & CENTRIPETAL FORCE
// ============================================================================
const CircularMotionSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('introductory');
  const [massKg, setMassKg] = useState<number>(1.5);
  const [radiusMeters, setRadiusMeters] = useState<number>(2.0);
  const [controlMode, setControlMode] = useState<'linear_speed' | 'angular_speed'>('linear_speed');
  const [linearSpeedMps, setLinearSpeedMps] = useState<number>(4.0);
  const [angularSpeedRadS, setAngularSpeedRadS] = useState<number>(2.0);
  const [maxGripForceN, setMaxGripForceN] = useState<number>(30);
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT(prev => prev + dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const cmResult = useMemo(
    () =>
      calculateUniformCircularMotion({
        massKg,
        radiusMeters,
        controlMode,
        linearSpeedMps,
        angularSpeedRadPerSec: angularSpeedRadS,
        timeSeconds: t,
        maxGripForceN,
      }),
    [massKg, radiusMeters, controlMode, linearSpeedMps, angularSpeedRadS, t, maxGripForceN]
  );

  const speedCurveData = useMemo(() => {
    const pts = [];
    for (let v = 1; v <= 10; v += 1) {
      const res = calculateUniformCircularMotion({
        massKg,
        radiusMeters,
        linearSpeedMps: v,
      });
      pts.push({
        v,
        F_ht: Number(res.centripetalForceN.toFixed(2)),
        a_ht: Number(res.centripetalAccelerationMps2.toFixed(2)),
      });
    }
    return pts;
  }, [massKg, radiusMeters]);

  const cx = 220;
  const cy = 120;
  const rPx = Math.min(82, Math.max(36, radiusMeters * 26));
  const objX = cx + rPx * Math.cos(cmResult.angleRad);
  const objY = cy - rPx * Math.sin(cmResult.angleRad);

  // Tangent unit vector & inward unit vector in SVG coordinates (y down)
  const tx = -Math.sin(cmResult.angleRad);
  const ty = -Math.cos(cmResult.angleRad);
  const ix = -Math.cos(cmResult.angleRad);
  const iy = Math.sin(cmResult.angleRad);

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Circular Orbit Canvas */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Thí nghiệm #25 • Chuyển động Tròn đều & Lực hướng tâm (v⃗ ⊥ a⃗_ht)
              </span>
              <h4 className="text-sm font-semibold text-white">
                v = {cmResult.linearSpeedMps.toFixed(2)} m/s • ω = {cmResult.angularSpeedRadPerSec.toFixed(2)} rad/s • a_ht ={' '}
                {cmResult.centripetalAccelerationMps2.toFixed(2)} m/s² • F_ht ={' '}
                {cmResult.centripetalForceN.toFixed(2)} N
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Quay tiếp'}</span>
              </button>
              <button
                onClick={() => {
                  setMassKg(1.5);
                  setRadiusMeters(2.0);
                  setControlMode('linear_speed');
                  setLinearSpeedMps(4.0);
                  setAngularSpeedRadS(2.0);
                  setMaxGripForceN(30);
                  setT(0);
                }}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4">
            <svg viewBox="0 0 700 240" className="w-full h-auto">
              {/* Circular Orbit */}
              <circle
                cx={cx}
                cy={cy}
                r={rPx}
                fill="none"
                stroke={cmResult.exceedsMaxGrip ? '#f43f5e' : '#38bdf8'}
                strokeWidth="2"
                strokeDasharray="6 4"
              />
              {/* Center O & Radius line */}
              <circle cx={cx} cy={cy} r="4.5" fill="#f8fafc" />
              <text x={cx - 12} y={cy + 15} fill="#cbd5e1" fontSize="11" fontWeight="700">
                O
              </text>
              <line x1={cx} y1={cy} x2={objX} y2={objY} stroke="#64748b" strokeWidth="1.5" />

              {/* Tangential Velocity Vector v⃗ */}
              <SvgArrow
                x1={objX}
                y1={objY}
                x2={objX + tx * Math.min(68, cmResult.linearSpeedMps * 9)}
                y2={objY + ty * Math.min(68, cmResult.linearSpeedMps * 9)}
                color="#10b981"
                label="v⃗ (tiếp tuyến)"
              />

              {/* Inward Centripetal Force / Acceleration Vector F⃗_ht */}
              <SvgArrow
                x1={objX}
                y1={objY}
                x2={objX + ix * Math.min(rPx - 8, Math.max(24, cmResult.centripetalForceN * 1.6))}
                y2={objY + iy * Math.min(rPx - 8, Math.max(24, cmResult.centripetalForceN * 1.6))}
                color="#f59e0b"
                label="F⃗_ht"
              />

              {/* Orbiting Mass */}
              <circle
                cx={objX}
                cy={objY}
                r="11"
                fill={cmResult.exceedsMaxGrip ? '#e11d48' : '#0284c7'}
                stroke="#ffffff"
                strokeWidth="2"
              />

              {/* Right info box inside SVG */}
              <rect
                x="410"
                y="24"
                width="265"
                height="190"
                rx="10"
                fill="#0f172a"
                stroke="#334155"
              />
              <text x="426" y="48" fill="#38bdf8" fontSize="11" fontWeight="700">
                ĐẶC TRƯNG ĐỘNG HỌC & ĐỘNG LỰC HỌC
              </text>
              <text x="426" y="72" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                • Tốc độ dài v = {cmResult.linearSpeedMps.toFixed(2)} m/s
              </text>
              <text x="426" y="94" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                • Tốc độ góc ω = {cmResult.angularSpeedRadPerSec.toFixed(2)} rad/s
              </text>
              <text x="426" y="116" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                • Chu kỳ T = {cmResult.periodSeconds.toFixed(2)} s
              </text>
              <text x="426" y="138" fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                • Tần số f = {cmResult.frequencyHz.toFixed(2)} Hz
              </text>
              <text x="426" y="160" fill="#fbbf24" fontSize="11" fontFamily="monospace" fontWeight="700">
                • Gia tốc a_ht = v²/R = {cmResult.centripetalAccelerationMps2.toFixed(2)} m/s²
              </text>
              <text x="426" y="182" fill="#34d399" fontSize="11" fontFamily="monospace" fontWeight="700">
                • Lực F_ht = mv²/R = {cmResult.centripetalForceN.toFixed(2)} N
              </text>
              <text
                x="426"
                y="202"
                fill={cmResult.exceedsMaxGrip ? '#fb7185' : '#94a3b8'}
                fontSize="10"
                fontWeight="700"
              >
                {cmResult.exceedsMaxGrip
                  ? `⚠ VƯỢT LỰC BÁM GIỚI HẠN (${maxGripForceN}N) → Văng tiếp tuyến!`
                  : `✓ An toàn: F_ht ≤ F_bám_max (${maxGripForceN}N)`}
              </text>
            </svg>
          </div>

          <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-slate-200">
            <strong className="text-amber-300">Lưu ý bản chất vật lý (GDPT 2018):</strong> Lực hướng tâm{' '}
            <span className="font-mono text-amber-300">F⃗_ht = m·a⃗_ht</span> không phải là một loại lực mới tác dụng thêm vào vật, mà là{' '}
            <strong>hợp lực của các lực thực tế</strong> (như lực căng dây T⃗, lực ma sát nghỉ cực đại F⃗_msn, hoặc lực hấp dẫn) có phương hướng vào tâm quỹ đạo.
          </div>
        </div>

        {/* Right: Sliders */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h4 className="text-sm font-bold text-slate-900">Điều chỉnh thông số quỹ đạo tròn</h4>
            </div>
          </div>

          <div className="flex gap-1.5 p-1 rounded-xl bg-slate-100">
            <button
              onClick={() => setControlMode('linear_speed')}
              className={`flex-1 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer transition ${
                controlMode === 'linear_speed'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Điều khiển theo v (m/s)
            </button>
            <button
              onClick={() => setControlMode('angular_speed')}
              className={`flex-1 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer transition ${
                controlMode === 'angular_speed'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Điều khiển theo ω (rad/s)
            </button>
          </div>

          {controlMode === 'linear_speed' ? (
            <div>
              <div className="flex justify-between font-bold text-slate-700">
                <span>Tốc độ dài v (m/s):</span>
                <span className="font-mono text-emerald-700">
                  {linearSpeedMps.toFixed(1)} m/s (ω = {cmResult.angularSpeedRadPerSec.toFixed(2)} rad/s)
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={0.5}
                value={linearSpeedMps}
                onChange={e => setLinearSpeedMps(parseFloat(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
          ) : (
            <div>
              <div className="flex justify-between font-bold text-slate-700">
                <span>Tốc độ góc ω (rad/s):</span>
                <span className="font-mono text-emerald-700">
                  {angularSpeedRadS.toFixed(2)} rad/s (v = {cmResult.linearSpeedMps.toFixed(2)} m/s)
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={6.0}
                step={0.25}
                value={angularSpeedRadS}
                onChange={e => setAngularSpeedRadS(parseFloat(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
          )}

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Bán kính quỹ đạo R (m):</span>
              <span className="font-mono text-sky-700">{radiusMeters.toFixed(2)} m</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5.0}
              step={0.25}
              value={radiusMeters}
              onChange={e => setRadiusMeters(parseFloat(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Khối lượng vật m (kg):</span>
              <span className="font-mono">{massKg.toFixed(2)} kg</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5.0}
              step={0.25}
              value={massKg}
              onChange={e => setMassKg(parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Lực căng / Lực bám giới hạn F_gh:</span>
              <span className="font-mono text-rose-600">{maxGripForceN} N</span>
            </div>
            <input
              type="range"
              min={10}
              max={80}
              step={5}
              value={maxGripForceN}
              onChange={e => setMaxGripForceN(Number(e.target.value))}
              className="w-full accent-rose-600"
            />
          </div>
        </div>
      </div>

      {/* Parabolic Chart F_ht(v) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <h4 className="text-xs sm:text-sm font-bold text-slate-900">
          Đồ thị Sự phụ thuộc bậc hai của Lực hướng tâm F_ht = mv²/R và Gia tốc a_ht = v²/R theo tốc độ dài v
        </h4>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={speedCurveData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="v"
                label={{ value: 'Tốc độ dài v (m/s)', position: 'insideBottomRight', offset: -4, fontSize: 11 }}
                tick={{ fontSize: 11 }}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine
                y={maxGripForceN}
                stroke="#e11d48"
                strokeDasharray="4 2"
                label={{ value: 'Giới hạn bám F_gh', fill: '#e11d48', fontSize: 10 }}
              />
              <Line type="monotone" dataKey="F_ht" name="Lực hướng tâm F_ht (N)" stroke="#f59e0b" strokeWidth={2.5} />
              <Line type="monotone" dataKey="a_ht" name="Gia tốc hướng tâm a_ht (m/s²)" stroke="#0284c7" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Dự đoán: Nếu một ô tô vào khúc cua tròn bán kính R không đổi mà tăng tốc độ dài v lên gấp đôi (2v), lực hướng tâm cần thiết để giữ xe không trượt sẽ thay đổi thế nào?"
        hypothesisOptions={[
          'Tăng lên gấp 4 lần vì F_ht = m·v²/R tỉ lệ thuận với bình phương tốc độ v.',
          'Tăng lên gấp 2 lần.',
          'Giảm đi một nửa.',
        ]}
        recommendedHypothesisIndex={0}
        conclusionSummary={[
          'Trong chuyển động tròn đều, vectơ vận tốc v⃗ có độ lớn không đổi nhưng phương luôn tiếp tuyến với quỹ đạo và vuông góc với bán kính.',
          'Gia tốc hướng tâm a_ht = v²/R = ω²R luôn hướng vào tâm quỹ đạo, đặc trưng cho sự biến thiên về hướng của vận tốc.',
          'Lực hướng tâm F_ht = m·a_ht = m·v²/R là hợp lực của các lực thực tế giữ cho vật chuyển động trên quỹ đạo tròn.',
        ]}
        questions={[
          {
            id: 'cm-q1',
            question:
              'Một vật khối lượng m = 2 kg chuyển động tròn đều trên quỹ đạo bán kính R = 2 m với tốc độ dài v = 4 m/s. Lực hướng tâm tác dụng lên vật có độ lớn bằng:',
            options: ['16 N', '8 N', '4 N', '32 N'],
            correctIndex: 0,
            explanation:
              'Áp dụng công thức F_ht = m·v² / R = 2 × 4² / 2 = 16 N.',
          },
          {
            id: 'cm-q2',
            question:
              'Trong chuyển động tròn đều, góc hợp bởi vectơ vận tốc tức thời v⃗ và vectơ gia tốc hướng tâm a⃗_ht tại mọi thời điểm luôn bằng:',
            options: ['90° (vuông góc)', '0° (cùng chiều)', '180° (ngược chiều)', '45°'],
            correctIndex: 0,
            explanation:
              'Vectơ vận tốc có phương tiếp tuyến với đường tròn, còn vectơ gia tốc hướng tâm nằm dọc theo bán kính hướng vào tâm nên hai vectơ luôn vuông góc (90°).',
          },
        ]}
      />
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// EXP #26: DEFORMATION OF SOLIDS & HOOKE'S LAW OF SPRINGS
// ============================================================================
const HookeElasticitySim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('introductory');
  const [springConstantK, setSpringConstantK] = useState<number>(100);
  const [comparisonK2, setComparisonK2] = useState<number>(200);
  const [naturalLengthMeters, setNaturalLengthMeters] = useState<number>(0.25);
  const [hangingMassKg, setHangingMassKg] = useState<number>(1.5);
  const [elasticLimitMeters, setElasticLimitMeters] = useState<number>(0.2);
  const [g, setG] = useState<number>(9.8);

  const hookeResult = useMemo(
    () =>
      calculateHookeSpringElasticity({
        springConstantNPerM: springConstantK,
        naturalLengthMeters,
        hangingMassKg,
        gravityMps2: g,
        elasticLimitExtensionMeters: elasticLimitMeters,
        comparisonSpringConstantNPerM: comparisonK2,
      }),
    [springConstantK, comparisonK2, naturalLengthMeters, hangingMassKg, elasticLimitMeters, g]
  );

  const forceExtensionCurveData = useMemo(() => {
    // Plot restoring force F_1(Δl) and F_2(Δl) against the same extension Δl (0..35 cm)
    // Within elastic limit (Δl <= Δl_gh), F = k * Δl (exact linear Hookean slope k)
    // Beyond elastic limit (Δl > Δl_gh), illustrative post-yield plastic softening curve
    const pts = [];
    const maxExtCm = 35;
    const limCm = elasticLimitMeters * 100;
    for (let extCm = 0; extCm <= maxExtCm; extCm += 2.5) {
      const extM = extCm / 100;
      const f1 =
        extM <= elasticLimitMeters
          ? springConstantK * extM
          : springConstantK * elasticLimitMeters + 0.35 * springConstantK * (extM - elasticLimitMeters);
      const f2 =
        extM <= elasticLimitMeters
          ? comparisonK2 * extM
          : comparisonK2 * elasticLimitMeters + 0.35 * comparisonK2 * (extM - elasticLimitMeters);
      pts.push({
        extensionCm: Number(extCm.toFixed(1)),
        forceK1: Number(f1.toFixed(2)),
        forceK2: Number(f2.toFixed(2)),
        elasticLimitCm: Number(limCm.toFixed(1)),
      });
    }
    return pts;
  }, [springConstantK, comparisonK2, elasticLimitMeters]);

  const l0Px = 65;
  const ext1Px = Math.min(105, hookeResult.extensionMeters * 320);
  const ext2Px = Math.min(105, (hookeResult.comparisonExtensionMeters || 0) * 320);

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Dual Spring Stand SVG */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Thí nghiệm #26 • Biến dạng cơ & Định luật Hooke (F_đh = k·|Δl|)
              </span>
              <h4 className="text-sm font-semibold text-white">
                {hookeResult.isWithinElasticLimit
                  ? `✓ MIỀN ĐÀN HỒI TUYẾN TÍNH: Δl = ${(hookeResult.extensionMeters * 100).toFixed(2)} cm • F_đh = ${hookeResult.restoringForceN.toFixed(2)} N • W_t = ${hookeResult.elasticPotentialEnergyJ.toFixed(3)} J`
                  : `⚠ VƯỢT GIỚI HẠN ĐÀN HỒI (Δl = ${(hookeResult.extensionMeters * 100).toFixed(2)} cm > ${(elasticLimitMeters * 100).toFixed(0)} cm) — Xuất hiện biến dạng dẻo!`}
              </h4>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setSpringConstantK(100);
                  setHangingMassKg(1.0);
                  setElasticLimitMeters(0.2);
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Trong giới hạn đàn hồi
              </button>
              <button
                onClick={() => {
                  setSpringConstantK(80);
                  setHangingMassKg(3.2);
                  setElasticLimitMeters(0.2);
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Thử vượt giới hạn đàn hồi
              </button>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4">
            <svg viewBox="0 0 700 245" className="w-full h-auto">
              {/* Top Ceiling Support */}
              <rect x="60" y="18" width="580" height="10" rx="3" fill="#475569" />

              {/* Millimeter Ruler */}
              <rect x="85" y="28" width="26" height="195" fill="#1e293b" stroke="#475569" />
              {Array.from({ length: 11 }).map((_, idx) => {
                const ry = 35 + idx * 17;
                return (
                  <g key={idx}>
                    <line x1="98" y1={ry} x2="111" y2={ry} stroke="#94a3b8" />
                    <text x="94" y={ry + 3} fill="#cbd5e1" fontSize="8" textAnchor="end">
                      {idx * 5}
                    </text>
                  </g>
                );
              })}

              {/* Natural length reference line l₀ */}
              <line
                x1="115"
                y1={28 + l0Px}
                x2="580"
                y2={28 + l0Px}
                stroke="#38bdf8"
                strokeDasharray="4 4"
              />
              <text x="585" y={32 + l0Px} fill="#38bdf8" fontSize="10" fontWeight="700">
                Chiều dài tự nhiên l₀ = {(naturalLengthMeters * 100).toFixed(0)} cm
              </text>

              {/* SPRING 1 (Primary k₁) */}
              <text x="235" y="14" fill="#38bdf8" fontSize="10" fontWeight="700" textAnchor="middle">
                Lò xo 1 (k₁ = {springConstantK} N/m)
              </text>
              <polyline
                fill="none"
                stroke={hookeResult.isWithinElasticLimit ? '#38bdf8' : '#f43f5e'}
                strokeWidth="3"
                points={Array.from({ length: 13 })
                  .map((_, i) => {
                    const py = 28 + ((l0Px + ext1Px) * i) / 12;
                    const px = i === 0 || i === 12 ? 235 : i % 2 === 0 ? 221 : 249;
                    return `${px},${py}`;
                  })
                  .join(' ')}
              />
              <rect
                x="213"
                y={28 + l0Px + ext1Px}
                width="44"
                height="30"
                rx="5"
                fill="#0284c7"
                stroke="#e0f2fe"
                strokeWidth="1.5"
              />
              <text
                x="235"
                y={47 + l0Px + ext1Px}
                fill="#ffffff"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                {hangingMassKg}kg
              </text>
              <SvgArrow
                x1={270}
                y1={28 + l0Px + ext1Px}
                x2={270}
                y2={28 + l0Px}
                color="#10b981"
                label={`F⃗_đh`}
              />

              {/* SPRING 2 (Comparison k₂) */}
              <text x="430" y="14" fill="#a855f7" fontSize="10" fontWeight="700" textAnchor="middle">
                Lò xo đối chứng 2 (k₂ = {comparisonK2} N/m)
              </text>
              <polyline
                fill="none"
                stroke="#a855f7"
                strokeWidth="3"
                points={Array.from({ length: 13 })
                  .map((_, i) => {
                    const py = 28 + ((l0Px + ext2Px) * i) / 12;
                    const px = i === 0 || i === 12 ? 430 : i % 2 === 0 ? 416 : 444;
                    return `${px},${py}`;
                  })
                  .join(' ')}
              />
              <rect
                x="408"
                y={28 + l0Px + ext2Px}
                width="44"
                height="30"
                rx="5"
                fill="#7e22ce"
                stroke="#f3e8ff"
                strokeWidth="1.5"
              />
              <text
                x="430"
                y={47 + l0Px + ext2Px}
                fill="#ffffff"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                {hangingMassKg}kg
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
            <div className="p-2.5 rounded-xl bg-slate-800 text-sky-300">
              Δl₁ = {(hookeResult.extensionMeters * 100).toFixed(2)} cm
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800 text-purple-300">
              Δl₂ = {((hookeResult.comparisonExtensionMeters || 0) * 100).toFixed(2)} cm
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800 text-emerald-300">
              F / Δl₁ = {hookeResult.stiffnessRatioFOverDeltaL.toFixed(1)} N/m
            </div>
            <div className="p-2.5 rounded-xl bg-slate-800 text-amber-300">
              W_t1 = {hookeResult.elasticPotentialEnergyJ.toFixed(3)} J
            </div>
          </div>
        </div>

        {/* Right: Spring Controls */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Sliders className="w-4 h-4 text-sky-600" />
            <h4 className="text-sm font-bold text-slate-900">Thông số Lò xo & Gia trọng</h4>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Khối lượng quả nặng treo m:</span>
              <span className="font-mono text-sky-700">
                {hangingMassKg.toFixed(2)} kg (P = {hookeResult.appliedForceN.toFixed(1)} N)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={4.0}
              step={0.1}
              value={hangingMassKg}
              onChange={e => setHangingMassKg(parseFloat(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Độ cứng lò xo chính k₁:</span>
              <span className="font-mono">{springConstantK} N/m</span>
            </div>
            <input
              type="range"
              min={40}
              max={300}
              step={10}
              value={springConstantK}
              onChange={e => setSpringConstantK(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Độ cứng lò xo đối chứng k₂:</span>
              <span className="font-mono text-purple-700">{comparisonK2} N/m</span>
            </div>
            <input
              type="range"
              min={50}
              max={400}
              step={10}
              value={comparisonK2}
              onChange={e => setComparisonK2(Number(e.target.value))}
              className="w-full accent-purple-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Giới hạn đàn hồi Δl_gh:</span>
              <span className="font-mono text-rose-600">
                {(elasticLimitMeters * 100).toFixed(0)} cm
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.35}
              step={0.02}
              value={elasticLimitMeters}
              onChange={e => setElasticLimitMeters(parseFloat(e.target.value))}
              className="w-full accent-rose-600"
            />
          </div>

          {!hookeResult.isWithinElasticLimit ? (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                <strong>Mô hình minh họa ngoài giới hạn đàn hồi (Δl &gt; Δl_gh):</strong> Độ giãn hiện tại vượt giới hạn đàn hồi! Lò xo mất tính tỉ lệ tuyến tính theo định luật Hooke (SGK chỉ áp dụng F_đh = k·|Δl| trong miền Δl ≤ Δl_gh) và xuất hiện biến dạng dẻo dư.
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
              <strong>Mô hình chuẩn SGK (Trong giới hạn đàn hồi Δl ≤ Δl_gh):</strong> F_đh = k·|Δl| và W_t = ½k(Δl)² hoàn toàn tuyến tính với hệ số góc bằng đúng độ cứng k.
            </div>
          )}
        </div>
      </div>

      {/* Hooke's Law Linear Graph F(Δl) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
            Đồ thị Đặc tuyến Đàn hồi F_đh(Δl) — Hệ số góc trong miền Δl ≤ {(elasticLimitMeters * 100).toFixed(0)} cm bằng độ cứng k₁, k₂
          </h4>
          <span className="text-[11px] font-semibold text-slate-500">
            Vạch đỏ nét đứt: Giới hạn đàn hồi Δl_gh = {(elasticLimitMeters * 100).toFixed(0)} cm (Sau vạch này là đường cong biến dạng dẻo minh họa)
          </span>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forceExtensionCurveData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="extensionCm"
                label={{ value: 'Độ biến dạng Δl (cm)', position: 'insideBottomRight', offset: -4, fontSize: 11 }}
                tick={{ fontSize: 11 }}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine
                x={Number((elasticLimitMeters * 100).toFixed(1))}
                stroke="#e11d48"
                strokeDasharray="4 2"
                label={{ value: 'Giới hạn đàn hồi Δl_gh', fill: '#e11d48', fontSize: 10 }}
              />
              <Line
                type="monotone"
                dataKey="forceK1"
                name={`Lực đàn hồi Lò xo 1 (k₁ = ${springConstantK} N/m)`}
                stroke="#0284c7"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="forceK2"
                name={`Lực đàn hồi Lò xo 2 (k₂ = ${comparisonK2} N/m)`}
                stroke="#9333ea"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <PedagogicalInquiryDeck
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        hypothesisPrompt="Dự đoán: Khi treo cùng một quả nặng m vào hai lò xo có độ cứng k₁ = 100 N/m và k₂ = 200 N/m (trong giới hạn đàn hồi), độ giãn của hai lò xo quan hệ thế nào?"
        hypothesisOptions={[
          'Độ giãn tỉ lệ nghịch với độ cứng: Δl₁ = 2·Δl₂ (lò xo cứng gấp đôi thì giãn một nửa).',
          'Hai lò xo giãn bằng nhau vì treo cùng một quả nặng.',
          'Lò xo k₂ giãn gấp đôi lò xo k₁.',
        ]}
        recommendedHypothesisIndex={0}
        conclusionSummary={[
          'Định luật Hooke: Trong giới hạn đàn hồi, độ lớn của lực đàn hồi của lò xo tỉ lệ thuận với độ biến dạng của lò xo: F_đh = k·|Δl|.',
          'Hệ số tỉ lệ k (N/m) là độ cứng của lò xo, phụ thuộc bản chất vật liệu và kích thước hình học của lò xo, không phụ thuộc lực kéo.',
          'Khi lực kéo vượt quá giới hạn đàn hồi, vật rắn bị biến dạng dẻo và không tự khôi phục lại chiều dài tự nhiên l₀ ban đầu.',
        ]}
        questions={[
          {
            id: 'hk-q1',
            question:
              'Một lò xo có chiều dài tự nhiên l₀ = 25 cm và độ cứng k = 100 N/m. Treo quả nặng tạo lực kéo F = 15 N trong giới hạn đàn hồi thì chiều dài cân bằng l của lò xo là:',
            options: ['40 cm (Δl = 15 cm)', '15 cm', '30 cm', '26.5 cm'],
            correctIndex: 0,
            explanation:
              'Độ giãn Δl = F / k = 15 / 100 = 0.15 m = 15 cm. Chiều dài lò xo khi cân bằng l = l₀ + Δl = 25 + 15 = 40 cm.',
          },
          {
            id: 'hk-q2',
            question:
              'Khi độ giãn Δl của lò xo tăng gấp đôi (trong giới hạn đàn hồi), thế năng đàn hồi W_t = ½k(Δl)² tích trữ trong lò xo sẽ:',
            options: ['Tăng gấp 4 lần', 'Tăng gấp 2 lần', 'Không đổi', 'Giảm một nửa'],
            correctIndex: 0,
            explanation:
              'Vì thế năng đàn hồi W_t = ½k(Δl)² tỉ lệ thuận với bình phương độ biến dạng Δl nên khi Δl tăng 2 lần thì W_t tăng 2² = 4 lần.',
          },
        ]}
      />
    </div>
  ) as React.ReactElement;
};

export const Grade10ExpansionSimulations: React.FC<Grade10ExpansionSimProps> = ({
  experimentId,
}) => {
  const canonicalId: string = resolveCanonicalExperimentId(experimentId) ?? experimentId;
  switch (canonicalId) {
    case 'exp_planned_g10_measurement_uncertainty':
      return <MeasurementUncertaintySim />;
    case 'exp_planned_g10_forces_equilibrium_moments':
      return <ForcesEquilibriumSim />;
    case 'exp_planned_g10_work_power_mechanical_energy':
      return <WorkEnergyConservationSim />;
    case 'exp_planned_g10_momentum_impulse_collisions':
      return <MomentumCollisionsSim />;
    case 'exp_planned_g10_circular_motion_centripetal':
      return <CircularMotionSim />;
    case 'exp_planned_g10_hooke_elastic_hydrostatic':
      return <HookeElasticitySim />;
    case 'exp_g10_photogate_speed_practical':
      return <PhotogateSpeedPracticalSim />;
    case 'exp_g10_free_fall_gravity_practical':
      return <FreeFallGravityPracticalSim />;
    case 'exp_g10_fluid_drag_lift_archimedes':
      return <FluidDragAndArchimedesSim />;
    case 'exp_g10_density_hydrostatic_pressure':
      return <DensityAndHydrostaticPressureSim />;
    default:
      return <MeasurementUncertaintySim />;
  }
};
