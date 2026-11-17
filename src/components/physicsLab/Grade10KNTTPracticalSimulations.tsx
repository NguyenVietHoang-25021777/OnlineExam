import React, { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  BookOpen,
  Sliders,
  Gauge,
  Timer,
  Droplets,
  Scale,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceDot,
} from 'recharts';
import {
  calculatePhotogateSpeedPractical,
  calculateFreeFallGravityPractical,
  calculateFluidDragAndArchimedes,
  calculateDensityAndHydrostaticPressure,
  FLUID_DRAG_SHAPE_PRESETS,
  PhotogateMotionMode,
  PhotogateTimerMode,
  FluidBodyShapePreset,
} from './physicsEngine';
import { DifficultyLevel } from './physicsCatalog';
import { MathRenderer } from '../common/MathRenderer';

interface SvgVectorArrowProps {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  label?: string;
  strokeWidth?: number;
}

const SvgVectorArrow: React.FC<SvgVectorArrowProps> = ({
  x1,
  y1,
  x2,
  y2,
  color,
  label,
  strokeWidth = 2.5,
}) => {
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
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={strokeWidth} />
      <polygon points={`${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`} fill={color} />
      {label && (
        <text
          x={x2 + 12 * Math.cos(angle)}
          y={y2 + 12 * Math.sin(angle) + 3}
          fill={color}
          fontSize="10"
          fontWeight="700"
          textAnchor="middle"
        >
          {label.includes('_') ? (
            (() => {
              const eqParts = label.split('=');
              const left = eqParts[0];
              const right = eqParts.slice(1).join('=');
              const [base, sub] = left.split('_');
              return (
                <>
                  {base}
                  <tspan baselineShift="sub" fontSize="75%">
                    {sub}
                  </tspan>
                  {right ? `=${right}` : ''}
                </>
              );
            })()
          ) : (
            label
          )}
        </text>
      )}
    </g>
  );
};

interface InquiryQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const KNTTPedagogicalPanel: React.FC<{
  difficultyMode: DifficultyLevel;
  onSelectDifficulty: (d: DifficultyLevel) => void;
  knttLessonBadge: string;
  latexFormulas: { label: string; latex: string; description: string }[];
  questions: InquiryQuestion[];
  conclusionPoints: string[];
}> = ({
  difficultyMode,
  onSelectDifficulty,
  knttLessonBadge,
  latexFormulas,
  questions,
  conclusionPoints,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              {knttLessonBadge}
            </div>
            <h4 className="text-sm font-bold text-slate-900">
              Cơ sở Lý thuyết, Biểu thức LaTeX & Câu hỏi Kiểm tra Thực hành
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(
            [
              { id: 'introductory', label: 'Cơ bản' },
              { id: 'intermediate', label: 'Chuẩn SGK' },
              { id: 'advanced', label: 'Nâng cao' },
            ] as { id: DifficultyLevel; label: string }[]
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectDifficulty(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                difficultyMode === tab.id
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Formula Reference Cards with LaTeX */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {latexFormulas.map((item, idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1"
          >
            <div className="text-xs font-bold text-slate-800">
              <MathRenderer content={item.label} />
            </div>
            <div className="text-xs font-semibold text-teal-950 bg-teal-50/80 px-2.5 py-1.5 rounded-lg border border-teal-200/70 overflow-x-auto">
              <MathRenderer content={`$$${item.latex}$$`} block />
            </div>
            <div className="text-[11px] text-slate-600 leading-relaxed">
              <MathRenderer content={item.description} />
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Questions */}
      <div className="space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5 text-teal-600" />
          Câu hỏi phân tích & xử lý số liệu thực hành
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {questions.map(q => {
            const chosen = selectedAnswers[q.id];
            const isAnswered = chosen !== undefined;
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 space-y-2.5"
              >
                <div className="text-xs font-semibold text-slate-900 leading-relaxed">
                  <MathRenderer content={q.question} />
                </div>
                <div className="space-y-1.5">
                  {q.options.map((opt, idx) => {
                    const selected = chosen === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setSelectedAnswers(prev => ({
                            ...prev,
                            [q.id]: idx,
                          }))
                        }
                        className={`w-full text-left px-3 py-1.5 rounded-lg text-xs border transition-all ${
                          selected
                            ? idx === q.correctIndex
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold'
                              : 'bg-rose-50 border-rose-400 text-rose-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}. <MathRenderer content={opt} />
                      </button>
                    );
                  })}
                </div>
                {isAnswered && (
                  <div
                    className={`p-2.5 rounded-lg text-[11px] leading-relaxed ${
                      isCorrect
                        ? 'bg-emerald-50/90 text-emerald-900 border border-emerald-200'
                        : 'bg-amber-50/90 text-amber-900 border border-amber-200'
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

      {/* Key Takeaways */}
      <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200/80 space-y-1.5">
        <div className="text-xs font-bold text-teal-950 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-teal-700" />
          Kết luận khoa học theo chuẩn SGK Vật lí 10 — Kết nối tri thức
        </div>
        <ul className="space-y-1 text-xs text-teal-900 list-disc list-inside">
          {conclusionPoints.map((pt, i) => (
            <li key={i} className="leading-relaxed">
              <MathRenderer content={pt} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT #35: exp_g10_photogate_speed_practical
// Thực hành: Đo tốc độ của vật chuyển động bằng cổng quang điện (KNTT Bài 6)
// ============================================================================
export const PhotogateSpeedPracticalSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [flagWidthM, setFlagWidthM] = useState<number>(0.05); // 5.0 cm
  const [motionMode, setMotionMode] = useState<PhotogateMotionMode>('inclined_track');
  const [timerMode, setTimerMode] = useState<PhotogateTimerMode>('gate_a');
  const [initialSpeedMps, setInitialSpeedMps] = useState<number>(0.25);
  const [inclineAngleDeg, setInclineAngleDeg] = useState<number>(8);
  const [gateAPositionM, setGateAPositionM] = useState<number>(0.30);
  const [gateBPositionM, setGateBPositionM] = useState<number>(0.85);
  const [customTrialTimesS, setCustomTrialTimesS] = useState<number[] | undefined>(undefined);

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [animProgress, setAnimProgress] = useState<number>(0); // 0 to 1 along track

  const simResult = useMemo(
    () =>
      calculatePhotogateSpeedPractical({
        flagWidthM,
        motionMode,
        timerMode,
        initialSpeedMps,
        inclineAngleDeg,
        gateAPositionM,
        gateBPositionM,
        trialTimesS: customTrialTimesS,
      }),
    [
      flagWidthM,
      motionMode,
      timerMode,
      initialSpeedMps,
      inclineAngleDeg,
      gateAPositionM,
      gateBPositionM,
      customTrialTimesS,
    ]
  );

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setAnimProgress(prev => {
        if (prev >= 1) {
          setIsRunning(false);
          return 1;
        }
        return Math.min(1, prev + 0.025);
      });
    }, 35);
    return () => clearInterval(interval);
  }, [isRunning]);

  const handleReset = () => {
    setIsRunning(false);
    setAnimProgress(0);
    setFlagWidthM(0.05);
    setMotionMode('inclined_track');
    setTimerMode('gate_a');
    setInitialSpeedMps(0.25);
    setInclineAngleDeg(8);
    setGateAPositionM(0.30);
    setGateBPositionM(0.85);
    setCustomTrialTimesS(undefined);
  };

  const handleRecordNewTrial = () => {
    const baseDt =
      timerMode === 'gate_a'
        ? simResult.deltaTGateAS
        : timerMode === 'gate_b'
        ? simResult.deltaTGateBS
        : simResult.deltaTABIntervalS;
    const currentTrials = customTrialTimesS ?? simResult.trials.map(t => t.deltaTS);
    const jitterFactor = 1 + (((currentTrials.length * 7 + 3) % 11) - 5) * 0.0025;
    const nextDt = Number(Math.max(0.0005, baseDt * jitterFactor).toFixed(5));
    setCustomTrialTimesS([...currentTrials, nextDt]);
  };

  const currentCartPosM = Number((animProgress * 1.15).toFixed(3));
  const isBlockingGateA =
    Math.abs(currentCartPosM - simResult.gateAPositionM) <= simResult.flagWidthM * 0.6;
  const isBlockingGateB =
    Math.abs(currentCartPosM - simResult.gateBPositionM) <= simResult.flagWidthM * 0.6;

  const activeTimerDisplayS =
    timerMode === 'gate_a'
      ? simResult.deltaTGateAS
      : timerMode === 'gate_b'
      ? simResult.deltaTGateBS
      : simResult.deltaTABIntervalS;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-cyan-950 rounded-2xl p-5 text-white shadow-sm border border-teal-800/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-teal-500/20 border border-teal-400/30 text-teal-200 text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <Timer className="w-3.5 h-3.5" />
              KNTT Vật lí 10 • Bài 6 • Thí nghiệm #35 (exp_g10_photogate_speed_practical)
            </div>
            <h3 className="text-lg sm:text-xl font-bold">
              Thực hành: Đo tốc độ của vật chuyển động bằng cổng quang điện
            </h3>
            <p className="text-xs text-teal-100/85 mt-1 max-w-3xl">
              <MathRenderer content="Đo tốc độ tức thời gần đúng của xe trượt bằng tấm chắn sáng chiều rộng $L$ đi qua một cổng quang điện ($v = L / \Delta t$) và tốc độ trung bình giữa hai cổng quang điện A, B ($v_{AB} = s_{AB} / \Delta t_{AB}$)." />
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (animProgress >= 1) setAnimProgress(0);
                setIsRunning(r => !r);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs transition-all cursor-pointer"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isRunning ? 'Tạm dừng' : 'Thả xe chạy'}
            </button>
            <button
              type="button"
              onClick={handleRecordNewTrial}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-100 font-semibold text-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Ghi lần đo
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-all cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>
        </div>
      </div>

      {/* Main Lab Workbench: SVG Visualization + Parameter Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* SVG Optical Track & Digital Timer */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-teal-600" />
              Máng nghiêng học tập, Cổng quang điện E, F & Đồng hồ đo thời gian hiện số
            </h4>
            <span className="text-xs font-mono font-bold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200">
              <MathRenderer content={`$x_{\\text{xe}} = ${currentCartPosM.toFixed(2)}\\ \\text{m}$`} />
            </span>
          </div>

          <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800">
            <svg viewBox="0 0 680 280" className="w-full h-auto">
              {/* Digital Timer Box MC964 */}
              <rect
                x={20}
                y={16}
                width={250}
                height={76}
                rx={10}
                fill="#0f172a"
                stroke="#334155"
                strokeWidth={2}
              />
              <text x={34} y={36} fill="#94a3b8" fontSize="10" fontWeight="700">
                ĐỒNG HỒ ĐO THỜI GIAN HIỆN SỐ (MODE: {timerMode === 'gate_a' ? 'A' : timerMode === 'gate_b' ? 'B' : 'A↔B'})
              </text>
              <rect
                x={32}
                y={44}
                width={150}
                height={36}
                rx={6}
                fill="#022c22"
                stroke="#14b8a6"
                strokeWidth={1.5}
              />
              <text
                x={172}
                y={68}
                fill="#5eead4"
                fontSize="20"
                fontFamily="monospace"
                fontWeight="800"
                textAnchor="end"
              >
                {activeTimerDisplayS.toFixed(4)} s
              </text>
              <text x={192} y={58} fill="#cbd5e1" fontSize="10" fontWeight="700">
                {(activeTimerDisplayS * 1000).toFixed(2)} ms
              </text>
              <text x={192} y={74} fill="#38bdf8" fontSize="10" fontWeight="700">
                v = {simResult.meanSpeedMps.toFixed(3)} m/s
              </text>

              {/* Instantaneous Readout Badges */}
              <rect
                x={290}
                y={16}
                width={370}
                height={76}
                rx={10}
                fill="#0f172a"
                stroke="#1e293b"
                strokeWidth={1.5}
              />
              <text x={305} y={36} fill="#94a3b8" fontSize="10" fontWeight="700">
                THÔNG SỐ TỨC THỜI TẠI CỔNG QUANG ĐIỆN A & B
              </text>
              <text x={305} y={56} fill="#38bdf8" fontSize="11" fontFamily="monospace">
                Cổng A (x<tspan baselineShift="sub" fontSize="8">A</tspan>={simResult.gateAPositionM.toFixed(2)}m): Δt<tspan baselineShift="sub" fontSize="8">A</tspan> ={' '}
                {(simResult.deltaTGateAS * 1000).toFixed(2)} ms → v<tspan baselineShift="sub" fontSize="8">A</tspan> ={' '}
                {simResult.instantaneousSpeedGateAMps.toFixed(3)} m/s
              </text>
              <text x={305} y={76} fill="#f59e0b" fontSize="11" fontFamily="monospace">
                Cổng B (x<tspan baselineShift="sub" fontSize="8">B</tspan>={simResult.gateBPositionM.toFixed(2)}m): Δt<tspan baselineShift="sub" fontSize="8">B</tspan> ={' '}
                {(simResult.deltaTGateBS * 1000).toFixed(2)} ms → v<tspan baselineShift="sub" fontSize="8">B</tspan> ={' '}
                {simResult.instantaneousSpeedGateBMps.toFixed(3)} m/s
              </text>

              {/* Track Group with optional tilt */}
              <g
                transform={`translate(45, 165) rotate(${
                  motionMode === 'inclined_track' ? Math.min(12, inclineAngleDeg * 0.45) : 0
                })`}
              >
                {/* Aluminum Track */}
                <rect x={0} y={40} width={580} height={14} rx={4} fill="#475569" />
                <line x1={0} y1={40} x2={580} y2={40} stroke="#94a3b8" strokeWidth={2} />

                {/* Ruler ticks along 0.0m to 1.2m */}
                {[0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2].map(m => {
                  const px = (m / 1.2) * 560 + 10;
                  return (
                    <g key={m}>
                      <line x1={px} y1={40} x2={px} y2={48} stroke="#e2e8f0" strokeWidth={1.2} />
                      <text
                        x={px}
                        y={66}
                        fill="#94a3b8"
                        fontSize="9"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        {m.toFixed(1)}m
                      </text>
                    </g>
                  );
                })}

                {/* Photogate A */}
                {(() => {
                  const gxA = (simResult.gateAPositionM / 1.2) * 560 + 10;
                  return (
                    <g>
                      <rect
                        x={gxA - 6}
                        y={-18}
                        width={12}
                        height={58}
                        rx={3}
                        fill="#0284c7"
                        stroke="#38bdf8"
                        strokeWidth={1.5}
                      />
                      <circle
                        cx={gxA}
                        cy={-10}
                        r={4}
                        fill={isBlockingGateA ? '#ef4444' : '#22c55e'}
                      />
                      <line
                        x1={gxA}
                        y1={-4}
                        x2={gxA}
                        y2={40}
                        stroke={isBlockingGateA ? '#ef4444' : '#38bdf8'}
                        strokeWidth={1.5}
                        strokeDasharray="3 2"
                      />
                      <text
                        x={gxA}
                        y={-24}
                        fill="#38bdf8"
                        fontSize="10"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        Cổng A
                      </text>
                    </g>
                  );
                })()}

                {/* Photogate B */}
                {(() => {
                  const gxB = (simResult.gateBPositionM / 1.2) * 560 + 10;
                  return (
                    <g>
                      <rect
                        x={gxB - 6}
                        y={-18}
                        width={12}
                        height={58}
                        rx={3}
                        fill="#d97706"
                        stroke="#fbbf24"
                        strokeWidth={1.5}
                      />
                      <circle
                        cx={gxB}
                        cy={-10}
                        r={4}
                        fill={isBlockingGateB ? '#ef4444' : '#22c55e'}
                      />
                      <line
                        x1={gxB}
                        y1={-4}
                        x2={gxB}
                        y2={40}
                        stroke={isBlockingGateB ? '#ef4444' : '#fbbf24'}
                        strokeWidth={1.5}
                        strokeDasharray="3 2"
                      />
                      <text
                        x={gxB}
                        y={-24}
                        fill="#fbbf24"
                        fontSize="10"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        Cổng B
                      </text>
                    </g>
                  );
                })()}

                {/* Distance s_AB indicator */}
                {(() => {
                  const gxA = (simResult.gateAPositionM / 1.2) * 560 + 10;
                  const gxB = (simResult.gateBPositionM / 1.2) * 560 + 10;
                  return (
                    <g>
                      <line
                        x1={gxA}
                        y1={80}
                        x2={gxB}
                        y2={80}
                        stroke="#2dd4bf"
                        strokeWidth={1.5}
                      />
                      <text
                        x={(gxA + gxB) / 2}
                        y={93}
                        fill="#5eead4"
                        fontSize="10"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        s<tspan baselineShift="sub" fontSize="8">AB</tspan> = {simResult.distanceABM.toFixed(3)} m (Δt<tspan baselineShift="sub" fontSize="8">AB</tspan> ={' '}
                        {simResult.deltaTABIntervalS.toFixed(4)} s)
                      </text>
                    </g>
                  );
                })()}

                {/* Cart & Interrupting Flag of width L */}
                {(() => {
                  const cartX = (currentCartPosM / 1.2) * 560 + 10;
                  const flagPx = Math.max(12, (simResult.flagWidthM / 1.2) * 560);
                  return (
                    <g>
                      {/* Cart body */}
                      <rect
                        x={cartX - 26}
                        y={14}
                        width={52}
                        height={20}
                        rx={4}
                        fill="#14b8a6"
                        stroke="#99f6e4"
                        strokeWidth={1.5}
                      />
                      {/* Interrupting Flag */}
                      <rect
                        x={cartX - flagPx / 2}
                        y={-6}
                        width={flagPx}
                        height={20}
                        rx={2}
                        fill="#f43f5e"
                        stroke="#fecdd3"
                        strokeWidth={1.2}
                      />
                      <text
                        x={cartX}
                        y={-11}
                        fill="#fda4af"
                        fontSize="9"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        L={(simResult.flagWidthM * 100).toFixed(1)}cm
                      </text>
                      {/* Wheels */}
                      <circle cx={cartX - 15} cy={36} r={4.5} fill="#e2e8f0" />
                      <circle cx={cartX + 15} cy={36} r={4.5} fill="#e2e8f0" />
                    </g>
                  );
                })()}
              </g>
            </svg>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200">
              <div className="text-[11px] text-teal-800 font-semibold">Tốc độ tại cổng A</div>
              <div className="text-sm font-mono font-bold text-teal-950 mt-0.5">
                {simResult.instantaneousSpeedGateAMps.toFixed(3)} m/s
              </div>
              <div className="text-[10px] text-teal-700 font-mono">
                <MathRenderer content={`$\\Delta t_A = ${(simResult.deltaTGateAS * 1000).toFixed(2)}\\ \\text{ms}$`} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
              <div className="text-[11px] text-amber-800 font-semibold">Tốc độ tại cổng B</div>
              <div className="text-sm font-mono font-bold text-amber-950 mt-0.5">
                {simResult.instantaneousSpeedGateBMps.toFixed(3)} m/s
              </div>
              <div className="text-[10px] text-amber-700 font-mono">
                <MathRenderer content={`$\\Delta t_B = ${(simResult.deltaTGateBS * 1000).toFixed(2)}\\ \\text{ms}$`} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200">
              <div className="text-[11px] text-sky-800 font-semibold">
                <MathRenderer content="Tốc độ TB $v_{AB}$" />
              </div>
              <div className="text-sm font-mono font-bold text-sky-950 mt-0.5">
                {simResult.averageSpeedABMps.toFixed(3)} m/s
              </div>
              <div className="text-[10px] text-sky-700 font-mono">
                <MathRenderer content={`$s_{AB} = ${simResult.distanceABM.toFixed(2)}\\ \\text{m}$`} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] text-emerald-800 font-semibold">Kết quả xử lý sai số</div>
              <div className="text-sm font-mono font-bold text-emerald-950 mt-0.5">
                {simResult.meanSpeedMps.toFixed(3)} ± {simResult.speedUncertaintyMps.toFixed(3)} m/s
              </div>
              <div className="text-[10px] text-emerald-700 font-mono">
                <MathRenderer content={`$\\delta v = ${simResult.relativeSpeedUncertaintyPercent.toFixed(2)}\\%$`} />
              </div>
            </div>
          </div>
        </div>

        {/* Parameter Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-teal-600" />
            Bảng điều khiển thông số thí nghiệm
          </h4>

          <div className="space-y-3 text-xs">
            {/* Motion Mode & Timer Mode */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chế độ chuyển động</label>
                <select
                  value={motionMode}
                  onChange={e => {
                    setMotionMode(e.target.value as PhotogateMotionMode);
                    setCustomTrialTimesS(undefined);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-semibold text-slate-800"
                >
                  <option value="inclined_track">Máng nghiêng (Nhanh dần đều)</option>
                  <option value="constant_speed">Đệm khí ngang (Thẳng đều)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chế độ đồng hồ đo</label>
                <select
                  value={timerMode}
                  onChange={e => {
                    setTimerMode(e.target.value as PhotogateTimerMode);
                    setCustomTrialTimesS(undefined);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-semibold text-slate-800"
                >
                  <option value="gate_a">MODE A (Tốc độ tại cổng A)</option>
                  <option value="gate_b">MODE B (Tốc độ tại cổng B)</option>
                  <option value="gate_a_to_b">MODE A↔B (Tốc độ TB giữa A và B)</option>
                </select>
              </div>
            </div>

            {/* Interrupting Flag Width L */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-700">
                  Bề rộng tấm chắn sáng L (cờ chắn tia hồng ngoại):
                </span>
                <span className="font-mono font-bold text-rose-700">
                  {(flagWidthM * 100).toFixed(1)} cm ({flagWidthM.toFixed(3)} m)
                </span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.12}
                step={0.005}
                value={flagWidthM}
                onChange={e => {
                  setFlagWidthM(parseFloat(e.target.value));
                  setCustomTrialTimesS(undefined);
                }}
                className="w-full accent-rose-600"
              />
            </div>

            {/* Speed / Incline Angle */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div>
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700">Tốc độ đầu v₀ của xe:</span>
                  <span className="font-mono font-bold text-teal-800">
                    {initialSpeedMps.toFixed(2)} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.8}
                  step={0.05}
                  value={initialSpeedMps}
                  onChange={e => {
                    setInitialSpeedMps(parseFloat(e.target.value));
                    setCustomTrialTimesS(undefined);
                  }}
                  className="w-full accent-teal-600"
                />
              </div>

              {motionMode === 'inclined_track' && (
                <div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-700">
                      Góc nghiêng máng trượt θ (a = {simResult.trackAccelerationMps2.toFixed(2)} m/s²):
                    </span>
                    <span className="font-mono font-bold text-amber-800">{inclineAngleDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={25}
                    step={1}
                    value={inclineAngleDeg}
                    onChange={e => {
                      setInclineAngleDeg(parseInt(e.target.value, 10));
                      setCustomTrialTimesS(undefined);
                    }}
                    className="w-full accent-amber-600"
                  />
                </div>
              )}
            </div>

            {/* Gate A and Gate B Positions */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div>
                <div className="flex justify-between">
                  <span className="font-semibold text-sky-900">
                    <MathRenderer content="Vị trí cổng quang điện A ($x_A$):" />
                  </span>
                  <span className="font-mono font-bold text-sky-700">
                    {gateAPositionM.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.6}
                  step={0.05}
                  value={gateAPositionM}
                  onChange={e => {
                    const nextA = parseFloat(e.target.value);
                    setGateAPositionM(nextA);
                    if (gateBPositionM <= nextA + 0.1) {
                      setGateBPositionM(Number((nextA + 0.15).toFixed(2)));
                    }
                    setCustomTrialTimesS(undefined);
                  }}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span className="font-semibold text-amber-900">
                    <MathRenderer content="Vị trí cổng quang điện B ($x_B$):" />
                  </span>
                  <span className="font-mono font-bold text-amber-700">
                    {gateBPositionM.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={1.15}
                  step={0.05}
                  value={gateBPositionM}
                  onChange={e => {
                    const nextB = parseFloat(e.target.value);
                    setGateBPositionM(Math.max(gateAPositionM + 0.1, nextB));
                    setCustomTrialTimesS(undefined);
                  }}
                  className="w-full accent-amber-600"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Data Table & Real-time Kinematics Graph */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Repeated Trials Table */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900">
              Bảng số liệu các lần đo & Tính sai số phép đo gián tiếp
            </h4>
            {customTrialTimesS && (
              <button
                type="button"
                onClick={() => setCustomTrialTimesS(undefined)}
                className="text-xs text-rose-600 hover:text-rose-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Khôi phục 5 lần đo chuẩn
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                  <th className="py-2 px-2.5 font-bold">Lần đo</th>
                  <th className="py-2 px-2.5 font-bold">Quãng đường d / L (m)</th>
                  <th className="py-2 px-2.5 font-bold">
                    <MathRenderer content="Thời gian chắn cổng $\Delta t_i$ (s)" />
                  </th>
                  <th className="py-2 px-2.5 font-bold">
                    <MathRenderer content="Tốc độ $v_i$ (m/s)" />
                  </th>
                  <th className="py-2 px-2.5 font-bold">
                    <MathRenderer content="Sai lệch $|\Delta t_i - \overline{\Delta t}|$ (s)" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {simResult.trials.map(t => (
                  <tr key={t.trialIndex} className="hover:bg-slate-50">
                    <td className="py-2 px-2.5 font-bold text-slate-800">Lần {t.trialIndex}</td>
                    <td className="py-2 px-2.5">
                      {(timerMode === 'gate_a_to_b'
                        ? simResult.distanceABM
                        : simResult.flagWidthM
                      ).toFixed(4)}
                    </td>
                    <td className="py-2 px-2.5 text-teal-800 font-bold">{t.deltaTS.toFixed(5)}</td>
                    <td className="py-2 px-2.5 text-sky-800 font-bold">{t.speedMps.toFixed(4)}</td>
                    <td className="py-2 px-2.5 text-slate-600">
                      {t.absDeviationTimeS.toFixed(5)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-teal-50/80 border-t-2 border-teal-200 font-mono font-bold text-teal-950">
                  <td className="py-2.5 px-2.5" colSpan={2}>
                    Trung bình & Sai số
                  </td>
                  <td className="py-2.5 px-2.5">
                    Δt̄ = {simResult.meanTimeS.toFixed(5)} ± {simResult.timeUncertaintyS.toFixed(5)} s
                  </td>
                  <td className="py-2.5 px-2.5" colSpan={2}>
                    v = {simResult.meanSpeedMps.toFixed(3)} ±{' '}
                    {simResult.speedUncertaintyMps.toFixed(3)} m/s (
                    {simResult.relativeSpeedUncertaintyPercent.toFixed(2)}%)
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Speed & Position vs Position Graph */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-sm font-bold text-slate-900">
            Đồ thị Tốc độ tức thời v(x) dọc theo máng trượt & Vị trí Cổng A, B
          </h4>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.positionTimeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="positionM"
                  type="number"
                  domain={[0, 1.2]}
                  tick={{ fontSize: 11 }}
                  label={{ value: 'Vị trí trên máng x (m)', position: 'insideBottom', offset: -4, fontSize: 11 }}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  label={{ value: 'Tốc độ v (m/s)', angle: -90, position: 'insideLeft', fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  x={simResult.gateAPositionM}
                  stroke="#0284c7"
                  strokeDasharray="4 3"
                  label={{ value: 'Cổng A', fill: '#0284c7', fontSize: 10 }}
                />
                <ReferenceLine
                  x={simResult.gateBPositionM}
                  stroke="#d97706"
                  strokeDasharray="4 3"
                  label={{ value: 'Cổng B', fill: '#d97706', fontSize: 10 }}
                />
                <Line
                  type="monotone"
                  dataKey="speedMps"
                  name="Tốc độ tức thời v(x) (m/s)"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Pedagogical & LaTeX Deck */}
      <KNTTPedagogicalPanel
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        knttLessonBadge="SGK Vật lí 10 KNTT • Bài 6: Thực hành đo tốc độ của vật chuyển động"
        latexFormulas={[
          {
            label: 'Tốc độ tức thời qua 1 cổng quang điện (cờ chắn rộng L)',
            latex: 'v = \\frac{L}{\\Delta t}, \\quad \\overline{v} = \\frac{L}{\\overline{\\Delta t}}',
            description:
              'Khi bề rộng tấm chắn sáng L đủ nhỏ, thương số L/Δt biểu thị tốc độ tức thời của xe tại vị trí đặt cổng quang điện.',
          },
          {
            label: 'Tốc độ trung bình giữa hai cổng quang điện A, B & Sai số tỉ đối',
            latex:
              'v_{AB} = \\frac{s_{AB}}{\\Delta t_{AB}}, \\quad \\frac{\\Delta v}{\\overline{v}} = \\frac{\\Delta L}{\\overline{L}} + \\frac{\\Delta(\\Delta t)}{\\overline{\\Delta t}}',
            description:
              'Sai số tỉ đối của tốc độ bằng tổng sai số tỉ đối của phép đo chiều dài tấm chắn (hoặc quãng đường) và phép đo thời gian.',
          },
        ]}
        conclusionPoints={[
          'Đo tốc độ trung bình trên đoạn đường s_AB giữa hai cổng quang điện: chuyển đồng hồ sang MODE A↔B để đo khoảng thời gian Δt_AB từ lúc xe qua cổng A đến khi qua cổng B.',
          'Đo tốc độ tức thời tại một vị trí: dùng tấm chắn sáng có bề rộng L nhỏ (ví dụ 1 cm – 5 cm) và đo thời gian chắn tia hồng ngoại Δt tại một cổng quang điện.',
          'Bề rộng tấm chắn sáng L càng nhỏ thì giá trị v = L / Δt càng tiệm cận tốc độ tức thời thực của vật tại cổng quang điện.',
        ]}
        questions={[
          {
            id: 'pg-q1',
            question:
              'Một tấm chắn sáng có bề rộng L = 5.0 cm gắn trên xe trượt đi qua cổng quang điện A trong thời gian Δt = 0.080 s. Tốc độ tức thời của xe tại cổng A là:',
            options: ['0.625 m/s', '1.600 m/s', '0.400 m/s', '6.250 m/s'],
            correctIndex: 0,
            explanation:
              'Đổi L = 5.0 cm = 0.050 m. Tốc độ tức thời tại cổng A là v = L / Δt = 0.050 / 0.080 = 0.625 m/s.',
          },
          {
            id: 'pg-q2',
            question:
              'Vì sao khi đo tốc độ tức thời bằng một cổng quang điện, người ta chọn tấm chắn sáng có bề rộng L nhỏ (vài cm) thay vì rất dài?',
            options: [
              'Để thời gian Δt đủ nhỏ, khi đó tốc độ trung bình qua cổng L/Δt xấp xỉ đúng tốc độ tức thời tại vị trí cổng.',
              'Để tăng lực cản không khí lên xe trượt.',
              'Để đồng hồ hiện số nhảy số chậm hơn.',
              'Vì cổng quang điện không nhận diện được vật chắn dài hơn 5 cm.',
            ],
            correctIndex: 0,
            explanation:
              'Tốc độ tức thời là tốc độ trong khoảng thời gian rất ngắn Δt → 0. Khi xe chuyển động biến đổi đều trên máng nghiêng, tấm chắn L càng hẹp thì biến thiên vận tốc trong thời gian chắn cổng càng nhỏ.',
          },
        ]}
      />
    </div>
  );
};

// ============================================================================
// EXPERIMENT #36: exp_g10_free_fall_gravity_practical
// Thực hành: Đo gia tốc rơi tự do (KNTT Bài 10 & Bài 11)
// ============================================================================
export const FreeFallGravityPracticalSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [dropHeightM, setDropHeightM] = useState<number>(0.80);
  const [trueGravityMps2, setTrueGravityMps2] = useState<number>(9.80);
  const [enableAirResistance, setEnableAirResistance] = useState<boolean>(false);
  const [dragCoefficient, setDragCoefficient] = useState<number>(0.47);
  const [objectMassKg, setObjectMassKg] = useState<number>(0.05); // 50g steel cylinder
  const [objectDiameterM, setObjectDiameterM] = useState<number>(0.02);
  const [customTrialTimesS, setCustomTrialTimesS] = useState<number[] | undefined>(undefined);

  const [isDropping, setIsDropping] = useState<boolean>(false);
  const [fallProgress, setFallProgress] = useState<number>(0); // 0 to 1

  const simResult = useMemo(
    () =>
      calculateFreeFallGravityPractical({
        dropHeightM,
        trueGravityMps2,
        enableAirResistance,
        dragCoefficient,
        objectMassKg,
        objectDiameterM,
        trialTimesS: customTrialTimesS,
      }),
    [
      dropHeightM,
      trueGravityMps2,
      enableAirResistance,
      dragCoefficient,
      objectMassKg,
      objectDiameterM,
      customTrialTimesS,
    ]
  );

  useEffect(() => {
    if (!isDropping) return;
    const interval = setInterval(() => {
      setFallProgress(prev => {
        if (prev >= 1) {
          setIsDropping(false);
          return 1;
        }
        return Math.min(1, prev + 0.04);
      });
    }, 30);
    return () => clearInterval(interval);
  }, [isDropping]);

  const handleReset = () => {
    setIsDropping(false);
    setFallProgress(0);
    setDropHeightM(0.80);
    setTrueGravityMps2(9.80);
    setEnableAirResistance(false);
    setDragCoefficient(0.47);
    setObjectMassKg(0.05);
    setObjectDiameterM(0.02);
    setCustomTrialTimesS(undefined);
  };

  const handleAddTrial = () => {
    const baseT = simResult.effectiveFallTimeS;
    const current = customTrialTimesS ?? simResult.trials.map(t => t.fallTimeS);
    const offset = (((current.length * 5 + 2) % 9) - 4) * 0.0004;
    setCustomTrialTimesS([...current, Number(Math.max(0.01, baseT + offset).toFixed(4))]);
  };

  // Current falling displacement y = h * fallProgress^2 (since s ~ t^2)
  const currentFallDistanceM = Number((dropHeightM * fallProgress * fallProgress).toFixed(3));
  const currentElapsedS = Number((simResult.effectiveFallTimeS * fallProgress).toFixed(4));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-teal-950 rounded-2xl p-5 text-white shadow-sm border border-indigo-800/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <Timer className="w-3.5 h-3.5" />
              KNTT Vật lí 10 • Bài 10 & Bài 11 • Thí nghiệm #36 (exp_g10_free_fall_gravity_practical)
            </div>
            <h3 className="text-lg sm:text-xl font-bold">
              Thực hành: Đo gia tốc rơi tự do bằng nam châm điện và cổng quang điện
            </h3>
            <p className="text-xs text-indigo-100/85 mt-1 max-w-3xl">
              Khảo sát sự rơi tự do h = ½·g·t², xác định gia tốc rơi tự do thực nghiệm g = 2h / t̄², vẽ đồ thị tuyến tính h theo t² và đối chiếu mô hình rơi tự do lý tưởng với khi có sức cản không khí.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (fallProgress >= 1) setFallProgress(0);
                setIsDropping(d => !d);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs transition-all cursor-pointer"
            >
              {isDropping ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isDropping ? 'Tạm dừng' : 'Ngắt nam châm (Thả rơi)'}
            </button>
            <button
              type="button"
              onClick={handleAddTrial}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/40 text-teal-100 font-semibold text-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Ghi lần đo
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-all cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Vertical Drop Tower SVG + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">
              Giá thí nghiệm rơi tự do thẳng đứng, Nam châm điện & Cổng quang điện
            </h4>
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                enableAirResistance
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-300'
              }`}
            >
              {enableAirResistance
                ? 'Chế độ: Có sức cản không khí (Thực tế)'
                : 'Chế độ: Rơi tự do lý tưởng (Chân không / Bỏ qua cản)'}
            </span>
          </div>

          <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800">
            <svg viewBox="0 0 650 320" className="w-full h-auto">
              {/* Vertical Stand Column */}
              <rect x={95} y={24} width={16} height={268} rx={3} fill="#475569" />
              <rect x={55} y={288} width={150} height={14} rx={4} fill="#334155" />

              {/* Millimeter Scale Marks along 0.0m to 2.0m */}
              {[0, 0.4, 0.8, 1.2, 1.6, 2.0].map(m => {
                const py = 46 + (m / 2.0) * 220;
                return (
                  <g key={m}>
                    <line x1={111} y1={py} x2={122} y2={py} stroke="#94a3b8" strokeWidth={1.5} />
                    <text x={88} y={py + 3} fill="#94a3b8" fontSize="9" fontFamily="monospace" textAnchor="end">
                      {m.toFixed(1)}m
                    </text>
                  </g>
                );
              })}

              {/* Top Electromagnet at y = 46 */}
              <rect
                x={111}
                y={34}
                width={68}
                height={16}
                rx={3}
                fill="#6366f1"
                stroke="#a5b4fc"
                strokeWidth={1.5}
              />
              <text x={188} y={45} fill="#a5b4fc" fontSize="10" fontWeight="700">
                Nam châm điện (y = 0.00 m)
              </text>

              {/* Photogate at h = dropHeightM */}
              {(() => {
                const gateY = 46 + (simResult.dropHeightM / 2.0) * 220;
                return (
                  <g>
                    <rect
                      x={111}
                      y={gateY - 5}
                      width={75}
                      height={10}
                      rx={3}
                      fill="#0d9488"
                      stroke="#5eead4"
                      strokeWidth={1.5}
                    />
                    <line
                      x1={130}
                      y1={gateY}
                      x2={182}
                      y2={gateY}
                      stroke={fallProgress >= 0.98 ? '#ef4444' : '#2dd4bf'}
                      strokeWidth={2}
                      strokeDasharray="3 2"
                    />
                    <text x={196} y={gateY + 4} fill="#5eead4" fontSize="10" fontWeight="700">
                      Cổng quang điện (h = {simResult.dropHeightM.toFixed(2)} m)
                    </text>
                  </g>
                );
              })()}

              {/* Falling Steel Cylinder */}
              {(() => {
                const objY = 46 + (currentFallDistanceM / 2.0) * 220;
                return (
                  <g>
                    <circle
                      cx={155}
                      cy={objY + 8}
                      r={9}
                      fill="#f43f5e"
                      stroke="#fecdd3"
                      strokeWidth={1.5}
                    />
                    <SvgVectorArrow
                      x1={155}
                      y1={objY + 17}
                      x2={155}
                      y2={objY + 42}
                      color="#fb7185"
                      label="P⃗"
                    />
                    {enableAirResistance && fallProgress > 0.1 && (
                      <SvgVectorArrow
                        x1={155}
                        y1={objY - 1}
                        x2={155}
                        y2={objY - 18}
                        color="#fbbf24"
                        label="F⃗_cản"
                      />
                    )}
                  </g>
                );
              })()}

              {/* Right Side Digital Display & Model Comparison Box */}
              <rect
                x={330}
                y={28}
                width={295}
                height={118}
                rx={12}
                fill="#0f172a"
                stroke="#334155"
                strokeWidth={2}
              />
              <text x={346} y={50} fill="#94a3b8" fontSize="10" fontWeight="700">
                ĐỒNG HỒ ĐO THỜI GIAN RƠI TỰ DO (MODE A↔B)
              </text>
              <rect
                x={346}
                y={58}
                width={150}
                height={40}
                rx={6}
                fill="#022c22"
                stroke="#14b8a6"
                strokeWidth={1.5}
              />
              <text
                x={486}
                y={84}
                fill="#5eead4"
                fontSize="21"
                fontFamily="monospace"
                fontWeight="800"
                textAnchor="end"
              >
                {(isDropping ? currentElapsedS : simResult.meanTimeS).toFixed(4)} s
              </text>
              <text x={508} y={73} fill="#e2e8f0" fontSize="10" fontWeight="700">
                h = {simResult.dropHeightM.toFixed(2)} m
              </text>
              <text x={508} y={90} fill="#38bdf8" fontSize="10" fontWeight="700">
                v<tspan baselineShift="sub" fontSize="8">chạm</tspan> = {simResult.impactSpeedMps.toFixed(2)} m/s
              </text>
              <text x={346} y={124} fill="#a5b4fc" fontSize="11" fontFamily="monospace" fontWeight="700">
                g<tspan baselineShift="sub" fontSize="8">đo</tspan> = 2h/t̄² = {simResult.measuredGravityMps2.toFixed(3)} ±{' '}
                {simResult.gravityUncertaintyMps2.toFixed(3)} m/s²
              </text>

              {/* Ideal vs Air Resistance Comparison Panel */}
              <rect
                x={330}
                y={162}
                width={295}
                height={132}
                rx={12}
                fill="#0f172a"
                stroke="#1e293b"
                strokeWidth={1.5}
              />
              <text x={346} y={184} fill="#38bdf8" fontSize="10" fontWeight="700">
                ĐỐI CHIẾU MÔ HÌNH LÝ TƯỞNG & SỨC CẢN KHÔNG KHÍ
              </text>
              <text x={346} y={206} fill="#cbd5e1" fontSize="11" fontFamily="monospace">
                • t<tspan baselineShift="sub" fontSize="8">lý tưởng</tspan> (chân không): {simResult.idealFallTimeS.toFixed(4)} s
              </text>
              <text x={346} y={226} fill="#fbbf24" fontSize="11" fontFamily="monospace">
                • t<tspan baselineShift="sub" fontSize="8">có cản khí</tspan>:           {simResult.airDragFallTimeS.toFixed(4)} s
              </text>
              <text x={346} y={246} fill="#f43f5e" fontSize="11" fontFamily="monospace">
                • Độ trễ do cản khí:      +{((simResult.airDragFallTimeS - simResult.idealFallTimeS) * 1000).toFixed(2)} ms
              </text>
              <text x={346} y={268} fill="#34d399" fontSize="11" fontFamily="monospace">
                • Sai lệch so với g<tspan baselineShift="sub" fontSize="8">chuẩn</tspan>: {simResult.relativeErrorVsReferencePercent.toFixed(2)}%
              </text>
            </svg>
          </div>
        </div>

        {/* Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-600" />
            Điều chỉnh độ cao rơi h & Mô hình sức cản không khí
          </h4>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-700">Quãng đường rơi tự do h (s):</span>
                <span className="font-mono font-bold text-indigo-700">
                  {dropHeightM.toFixed(2)} m ({(dropHeightM * 100).toFixed(0)} cm)
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={2.0}
                step={0.05}
                value={dropHeightM}
                onChange={e => {
                  setDropHeightM(parseFloat(e.target.value));
                  setFallProgress(0);
                  setCustomTrialTimesS(undefined);
                }}
                className="w-full accent-indigo-600"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-700">
                  <MathRenderer content="Gia tốc trọng trường chuẩn tại nơi thí nghiệm $g_{ref}$:" />
                </span>
                <span className="font-mono font-bold text-teal-800">
                  {trueGravityMps2.toFixed(2)} m/s²
                </span>
              </div>
              <input
                type="range"
                min={9.75}
                max={9.85}
                step={0.01}
                value={trueGravityMps2}
                onChange={e => {
                  setTrueGravityMps2(parseFloat(e.target.value));
                  setCustomTrialTimesS(undefined);
                }}
                className="w-full accent-teal-600"
              />
            </div>

            {/* Optional Air Resistance Toggle */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="font-bold text-amber-950">
                    Bật sức cản không khí (Mô hình phi lý tưởng)
                  </div>
                  <div className="text-[11px] text-amber-800">
                    <MathRenderer content="So sánh sự rơi trong không khí ($F_c = \frac{1}{2} C_d \rho_{\text{khí}} A v^2$) với rơi tự do lý tưởng ($h = \frac{1}{2}gt^2$)" />
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={enableAirResistance}
                  onChange={e => {
                    setEnableAirResistance(e.target.checked);
                    setCustomTrialTimesS(undefined);
                  }}
                  className="w-4 h-4 accent-amber-600"
                />
              </label>

              {enableAirResistance && (
                <div className="space-y-2 pt-2 border-t border-amber-200/80">
                  <div>
                    <div className="flex justify-between">
                      <span>Khối lượng vật rơi m:</span>
                      <span className="font-mono font-bold">
                        {(objectMassKg * 1000).toFixed(0)} g ({objectMassKg.toFixed(3)} kg)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.005}
                      max={0.2}
                      step={0.005}
                      value={objectMassKg}
                      onChange={e => {
                        setObjectMassKg(parseFloat(e.target.value));
                        setCustomTrialTimesS(undefined);
                      }}
                      className="w-full accent-amber-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>Đường kính tiết diện cản D:</span>
                      <span className="font-mono font-bold">
                        {(objectDiameterM * 100).toFixed(1)} cm
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.01}
                      max={0.08}
                      step={0.005}
                      value={objectDiameterM}
                      onChange={e => {
                        setObjectDiameterM(parseFloat(e.target.value));
                        setCustomTrialTimesS(undefined);
                      }}
                      className="w-full accent-amber-600"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Trials Table & Linearized h vs t^2 Graph */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-sm font-bold text-slate-900">
            Bảng kết quả đo thời gian rơi tự do tại h = {simResult.dropHeightM.toFixed(2)} m
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                  <th className="py-2 px-2.5 font-bold">Lần đo</th>
                  <th className="py-2 px-2.5 font-bold">
                    <MathRenderer content="Thời gian rơi $t_i$ (s)" />
                  </th>
                  <th className="py-2 px-2.5 font-bold">
                    <MathRenderer content="$t_i^2$ ($\text{s}^2$)" />
                  </th>
                  <th className="py-2 px-2.5 font-bold">
                    <MathRenderer content="Gia tốc $g_i = 2h/t_i^2$ ($\text{m/s}^2$)" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {simResult.trials.map(t => (
                  <tr key={t.trialIndex} className="hover:bg-slate-50">
                    <td className="py-2 px-2.5 font-bold text-slate-800">Lần {t.trialIndex}</td>
                    <td className="py-2 px-2.5 text-indigo-800 font-bold">
                      {t.fallTimeS.toFixed(4)}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700">{t.fallTimeSquaredS2.toFixed(4)}</td>
                    <td className="py-2 px-2.5 text-teal-800 font-bold">
                      {t.calculatedGravityMps2.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-indigo-50/80 border-t-2 border-indigo-200 font-mono font-bold text-indigo-950">
                  <td className="py-2.5 px-2.5">Trung bình</td>
                  <td className="py-2.5 px-2.5">
                    t̄ = {simResult.meanTimeS.toFixed(4)} ± {simResult.timeUncertaintyS.toFixed(4)} s
                  </td>
                  <td className="py-2.5 px-2.5">t̄² = {simResult.meanTimeSquaredS2.toFixed(4)} s²</td>
                  <td className="py-2.5 px-2.5">
                    g = {simResult.measuredGravityMps2.toFixed(3)} ±{' '}
                    {simResult.gravityUncertaintyMps2.toFixed(3)} m/s²
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-sm font-bold text-slate-900">
            Đồ thị Tuyến tính hóa Quãng đường rơi h theo Bình phương thời gian t² (Hệ số góc = ½g)
          </h4>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.heightVsTimeSquaredCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="timeSquaredS2"
                  type="number"
                  tick={{ fontSize: 11 }}
                  label={{ value: 'Bình phương thời gian t² (s²)', position: 'insideBottom', offset: -4, fontSize: 11 }}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  label={{ value: 'Độ cao rơi h (m)', angle: -90, position: 'insideLeft', fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="heightM"
                  name="Đường thẳng h = ½·g·t² (m)"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
                <ReferenceDot
                  x={simResult.meanTimeSquaredS2}
                  y={simResult.dropHeightM}
                  r={6}
                  fill="#f43f5e"
                  stroke="#fff"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Pedagogical & LaTeX Deck */}
      <KNTTPedagogicalPanel
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        knttLessonBadge="SGK Vật lí 10 KNTT • Bài 10: Sự rơi tự do & Bài 11: Thực hành đo gia tốc rơi tự do"
        latexFormulas={[
          {
            label: 'Công thức động học sự rơi tự do lý tưởng (v₀ = 0)',
            latex: 'h = s = \\frac{1}{2}gt^2 \\implies g = \\frac{2h}{\\overline{t}^2}, \\quad v = gt = \\sqrt{2gh}',
            description:
              'Trong chân không hoặc khi lực cản không khí không đáng kể so với trọng lượng vật, mọi vật rơi tự do tại cùng một nơi có cùng gia tốc g.',
          },
          {
            label: 'Truyền sai số phép đo gián tiếp gia tốc rơi tự do g',
            latex:
              '\\frac{\\Delta g}{\\overline{g}} = \\frac{\\Delta h}{\\overline{h}} + 2\\frac{\\Delta t}{\\overline{t}} \\implies g = \\overline{g} \\pm \\Delta g',
            description:
              'Vì t có số mũ 2 trong biểu thức g = 2h/t², sai số tỉ đối của thời gian được nhân hệ số 2 khi tính sai số tỉ đối của g.',
          },
        ]}
        conclusionPoints={[
          'Đồ thị biểu diễn quãng đường rơi s (hoặc h) theo bình phương thời gian t² là một đường thẳng đi qua gốc tọa độ có hệ số góc k = ½g, suy ra g = 2k.',
          'Khi bật sức cản không khí (vật nhẹ hoặc tiết diện lớn), thời gian rơi thực tế lớn hơn thời gian rơi lý tưởng, làm giá trị g biểu kiến tính theo 2h/t² nhỏ hơn g thực.',
          'Để giảm sai số do sức cản không khí trong phòng thí nghiệm, SGK sử dụng quả trụ thép đặc có khối lượng riêng lớn và bề mặt nhẵn.',
        ]}
        questions={[
          {
            id: 'ff-q1',
            question:
              'Trong thí nghiệm đo gia tốc rơi tự do với quãng đường rơi h = 0.800 m, thời gian rơi trung bình đo được là t̄ = 0.404 s. Giá trị gia tốc rơi tự do g thu được là:',
            options: ['9.80 m/s²', '4.90 m/s²', '3.96 m/s²', '9.60 m/s²'],
            correctIndex: 0,
            explanation:
              'Áp dụng công thức g = 2h / t̄² = (2 × 0.800) / (0.404)² = 1.600 / 0.163216 ≈ 9.803 m/s².',
          },
          {
            id: 'ff-q2',
            question:
              'Nếu sai số tỉ đối của phép đo quãng đường h là 0.5% và sai số tỉ đối của phép đo thời gian t là 1.2%, thì sai số tỉ đối của phép đo gia tốc rơi tự do g = 2h/t² là:',
            options: ['2.9%', '1.7%', '1.9%', '1.45%'],
            correctIndex: 0,
            explanation:
              'Theo quy tắc tính sai số phép đo gián tiếp: δg = Δg/ḡ = Δh/h̄ + 2·(Δt/t̄) = 0.5% + 2 × 1.2% = 2.9%.',
          },
        ]}
      />
    </div>
  );
};

// ============================================================================
// EXPERIMENT #37: exp_g10_fluid_drag_lift_archimedes
// Lực cản của chất lưu và lực đẩy Archimedes (KNTT Bài 19)
// ============================================================================
export const FluidDragAndArchimedesSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [fluidDensityKgPerM3, setFluidDensityKgPerM3] = useState<number>(1000); // Water
  const [fluidDynamicViscosityPaS, setFluidDynamicViscosityPaS] = useState<number>(0.001);
  const [objectVolumeM3, setObjectVolumeM3] = useState<number>(0.0005); // 500 cm^3
  const [objectDensityKgPerM3, setObjectDensityKgPerM3] = useState<number>(2700); // Aluminum
  const [immersedFraction, setImmersedFraction] = useState<number>(1.0);
  const [shapePreset, setShapePreset] = useState<FluidBodyShapePreset>('sphere');
  const [characteristicDiameterM, setCharacteristicDiameterM] = useState<number>(0.08);
  const [flowSpeedMps, setFlowSpeedMps] = useState<number>(1.5);

  const simResult = useMemo(
    () =>
      calculateFluidDragAndArchimedes({
        fluidDensityKgPerM3,
        fluidDynamicViscosityPaS,
        objectVolumeM3,
        objectDensityKgPerM3,
        immersedFraction,
        shapePreset,
        characteristicDiameterM,
        flowSpeedMps,
      }),
    [
      fluidDensityKgPerM3,
      fluidDynamicViscosityPaS,
      objectVolumeM3,
      objectDensityKgPerM3,
      immersedFraction,
      shapePreset,
      characteristicDiameterM,
      flowSpeedMps,
    ]
  );

  const handleReset = () => {
    setFluidDensityKgPerM3(1000);
    setFluidDynamicViscosityPaS(0.001);
    setObjectVolumeM3(0.0005);
    setObjectDensityKgPerM3(2700);
    setImmersedFraction(1.0);
    setShapePreset('sphere');
    setCharacteristicDiameterM(0.08);
    setFlowSpeedMps(1.5);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-sky-950 via-slate-900 to-teal-950 rounded-2xl p-5 text-white shadow-sm border border-sky-800/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/30 text-sky-200 text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <Droplets className="w-3.5 h-3.5" />
              KNTT Vật lí 10 • Bài 19 • Thí nghiệm #37 (exp_g10_fluid_drag_lift_archimedes)
            </div>
            <h3 className="text-lg sm:text-xl font-bold">
              Lực cản của chất lưu phụ thuộc hình dạng vật & Lực đẩy Archimedes
            </h3>
            <p className="text-xs text-sky-100/85 mt-1 max-w-3xl">
              <MathRenderer content="Khảo sát lực đẩy Archimedes $F_A = \rho_{\text{lỏng}} g V_{\text{chiếm chỗ}}$, trọng lượng biểu kiến trên lực kế lò xo $P_{\text{bk}} = P - F_A$, và phân tích lực cản chất lưu theo số Reynolds $\text{Re}$ (chế độ nhớt Stokes $\text{Re} < 1$ và chế độ cản bình phương vận tốc $\text{Re} \ge 1$)." />
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* Main Grid: Dual Visual Apparatus + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">
              Mô phỏng: (Trái) Lực kế & Bình tràn Archimedes • (Phải) Khí/Thủy động lực học & Số Reynolds
            </h4>
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                simResult.dragRegime === 'stokes_laminar'
                  ? 'bg-purple-50 text-purple-800 border-purple-300'
                  : 'bg-sky-50 text-sky-800 border-sky-300'
              }`}
            >
              <MathRenderer
                content={
                  simResult.dragRegime === 'stokes_laminar'
                    ? `Re = ${simResult.reynoldsNumber.toExponential(2)} < 1: Chế độ nhớt Stokes ($F_c = 3\\pi \\eta D v$)`
                    : `Re = ${Math.round(simResult.reynoldsNumber).toLocaleString()} ≥ 1: Chế độ cản bậc hai ($F_c = \\frac{1}{2} C_d \\rho A v^2$)`
                }
              />
            </span>
          </div>

          <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800">
            <svg viewBox="0 0 660 300" className="w-full h-auto">
              {/* LEFT PANEL: Archimedes Tank & Spring Dynamometer */}
              <rect
                x={14}
                y={14}
                width={296}
                height={272}
                rx={12}
                fill="#0f172a"
                stroke="#1e293b"
                strokeWidth={1.5}
              />
              <text x={28} y={34} fill="#38bdf8" fontSize="10" fontWeight="700">
                PHẦN A: LỰC ĐẨY ARCHIMEDES (F<tspan baselineShift="sub" fontSize="8">A</tspan> = ρ·g·V<tspan baselineShift="sub" fontSize="8">chìm</tspan>)
              </text>

              {/* Spring Dynamometer */}
              <rect
                x={132}
                y={44}
                width={36}
                height={68}
                rx={5}
                fill="#1e293b"
                stroke="#94a3b8"
                strokeWidth={1.5}
              />
              <text
                x={150}
                y={70}
                fill="#f8fafc"
                fontSize="9"
                fontWeight="700"
                textAnchor="middle"
              >
                LỰC KẾ
              </text>
              <text
                x={150}
                y={88}
                fill="#34d399"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="800"
                textAnchor="middle"
              >
                {simResult.apparentWeightN.toFixed(2)}N
              </text>

              {/* Liquid Tank */}
              <rect
                x={82}
                y={136}
                width={136}
                height={128}
                rx={6}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth={2}
              />
              {/* Fluid level rises with displacedVolumeM3 */}
              {(() => {
                const fluidRisePx = Math.min(26, (simResult.displacedVolumeM3 / 0.001) * 22);
                const surfaceY = 172 - fluidRisePx;
                const objCenterY = 152 + immersedFraction * 56;
                return (
                  <g>
                    <rect
                      x={84}
                      y={surfaceY}
                      width={132}
                      height={262 - surfaceY}
                      rx={4}
                      fill="#0284c7"
                      fillOpacity={0.45}
                    />
                    <line
                      x1={84}
                      y1={surfaceY}
                      x2={216}
                      y2={surfaceY}
                      stroke="#38bdf8"
                      strokeWidth={2}
                    />
                    {/* Suspension String */}
                    <line
                      x1={150}
                      y1={112}
                      x2={150}
                      y2={objCenterY - 20}
                      stroke="#e2e8f0"
                      strokeWidth={1.5}
                    />
                    {/* Submerged Object */}
                    <rect
                      x={128}
                      y={objCenterY - 20}
                      width={44}
                      height={40}
                      rx={6}
                      fill="#f59e0b"
                      stroke="#fef3c7"
                      strokeWidth={1.5}
                    />
                    {/* Force Arrows: P down, F_A up */}
                    <SvgVectorArrow
                      x1={150}
                      y1={objCenterY + 5}
                      x2={150}
                      y2={objCenterY + 46}
                      color="#f43f5e"
                      label={`P=${simResult.weightInAirN.toFixed(1)}N`}
                    />
                    {simResult.buoyantForceN > 0.05 && (
                      <SvgVectorArrow
                        x1={178}
                        y1={objCenterY + 12}
                        x2={178}
                        y2={objCenterY - 28}
                        color="#2dd4bf"
                        label={`F_A=${simResult.buoyantForceN.toFixed(1)}N`}
                      />
                    )}
                  </g>
                );
              })()}

              <text x={26} y={278} fill="#94a3b8" fontSize="10" fontFamily="monospace">
                V<tspan baselineShift="sub" fontSize="8">chìm</tspan> = {(simResult.displacedVolumeM3 * 1e6).toFixed(0)} cm³ • Trạng thái:{' '}
                {simResult.buoyancyState === 'floating' ? (
                  <>
                    Nổi (ρ<tspan baselineShift="sub" fontSize="8">vật</tspan> &lt; ρ<tspan baselineShift="sub" fontSize="8">lỏng</tspan>)
                  </>
                ) : simResult.buoyancyState === 'neutral' ? (
                  <>
                    Lơ lửng (ρ<tspan baselineShift="sub" fontSize="8">vật</tspan> ≈ ρ<tspan baselineShift="sub" fontSize="8">lỏng</tspan>)
                  </>
                ) : (
                  <>
                    Chìm (ρ<tspan baselineShift="sub" fontSize="8">vật</tspan> &gt; ρ<tspan baselineShift="sub" fontSize="8">lỏng</tspan>)
                  </>
                )}
              </text>

              {/* RIGHT PANEL: Fluid Drag Tunnel & Shape Profile */}
              <rect
                x={324}
                y={14}
                width={322}
                height={272}
                rx={12}
                fill="#0f172a"
                stroke="#1e293b"
                strokeWidth={1.5}
              />
              <text x={338} y={34} fill="#fbbf24" fontSize="10" fontWeight="700">
                PHẦN B: SỨC CẢN CHẤT LƯU & HÌNH DẠNG KHÍ ĐỘNG HỌC
              </text>

              {/* Streamlines */}
              {[86, 112, 168, 194].map((ly, i) => (
                <path
                  key={i}
                  d={`M 345 ${ly} Q 475 ${ly + (ly < 140 ? -18 : 18)} 625 ${ly}`}
                  fill="none"
                  stroke="#38bdf8"
                  strokeOpacity={0.45}
                  strokeWidth={1.5}
                  strokeDasharray="5 4"
                />
              ))}

              {/* Object Shape visualization at center (485, 140) */}
              {shapePreset === 'sphere' && (
                <circle
                  cx={485}
                  cy={140}
                  r={24}
                  fill="#14b8a6"
                  stroke="#99f6e4"
                  strokeWidth={2}
                />
              )}
              {shapePreset === 'streamlined_teardrop' && (
                <path
                  d="M 450 140 C 450 116, 480 116, 535 140 C 480 164, 450 164, 450 140 Z"
                  fill="#10b981"
                  stroke="#a7f3d0"
                  strokeWidth={2}
                />
              )}
              {shapePreset === 'flat_disk' && (
                <rect
                  x={476}
                  y={110}
                  width={16}
                  height={60}
                  rx={3}
                  fill="#f43f5e"
                  stroke="#fecdd3"
                  strokeWidth={2}
                />
              )}
              {shapePreset === 'cylinder' && (
                <rect
                  x={463}
                  y={116}
                  width={44}
                  height={48}
                  rx={8}
                  fill="#6366f1"
                  stroke="#c7d2fe"
                  strokeWidth={2}
                />
              )}
              {shapePreset === 'hemisphere_cup' && (
                <path
                  d="M 495 112 A 28 28 0 0 0 495 168 L 495 112 Z"
                  fill="#f59e0b"
                  stroke="#fde68a"
                  strokeWidth={2}
                />
              )}

              {/* Motion velocity vector v and opposite Drag force F_c */}
              <SvgVectorArrow
                x1={450}
                y1={140}
                x2={390}
                y2={140}
                color="#38bdf8"
                label={`v⃗ (${simResult.flowSpeedMps.toFixed(2)} m/s)`}
              />
              <SvgVectorArrow
                x1={520}
                y1={140}
                x2={590}
                y2={140}
                color="#fb7185"
                label={`F⃗_cản = ${simResult.activeDragForceN.toFixed(3)} N`}
              />

              {/* Drag metrics */}
              <text x={338} y={224} fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                • Hệ số cản hình dạng: C<tspan baselineShift="sub" fontSize="8">d</tspan> = {simResult.dragCoefficient.toFixed(2)}
              </text>
              <text x={338} y={244} fill="#a5b4fc" fontSize="11" fontFamily="monospace">
                • F<tspan baselineShift="sub" fontSize="8">Stokes</tspan> (nhớt): {simResult.stokesDragForceN.toExponential(2)} N | F<tspan baselineShift="sub" fontSize="8">bậc 2</tspan>:{' '}
                {simResult.quadraticDragForceN.toFixed(3)} N
              </text>
              <text x={338} y={264} fill="#34d399" fontSize="11" fontFamily="monospace">
                • Tốc độ giới hạn (v<tspan baselineShift="sub" fontSize="8">t</tspan> khi F<tspan baselineShift="sub" fontSize="8">c</tspan> + F<tspan baselineShift="sub" fontSize="8">A</tspan> = P): {simResult.terminalVelocityMps.toFixed(2)} m/s
              </text>
            </svg>
          </div>
        </div>

        {/* Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3.5">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-600" />
            Thông số Chất lưu, Thể tích chìm & Hình dạng khí động học
          </h4>

          <div className="space-y-3 text-xs">
            {/* Fluid & Shape selectors */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Môi trường chất lưu</label>
                <select
                  value={fluidDensityKgPerM3}
                  onChange={e => {
                    const rho = Number(e.target.value);
                    setFluidDensityKgPerM3(rho);
                    if (rho === 13600) setFluidDynamicViscosityPaS(0.0015);
                    else if (rho === 1260) setFluidDynamicViscosityPaS(1.41); // Glycerin high viscosity
                    else setFluidDynamicViscosityPaS(0.001);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-semibold text-slate-800"
                >
                  <option value={1000}>Nước ngọt (1000 kg/m³)</option>
                  <option value={1025}>Nước biển (1025 kg/m³)</option>
                  <option value={800}>Dầu hỏa (800 kg/m³)</option>
                  <option value={1260}>Glycerin nhớt cao (1260 kg/m³)</option>
                  <option value={13600}>Thủy ngân (13600 kg/m³)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <MathRenderer content="Hình dạng vật (Hệ số cản $C_d$)" />
                </label>
                <select
                  value={shapePreset}
                  onChange={e => setShapePreset(e.target.value as FluidBodyShapePreset)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 font-semibold text-slate-800"
                >
                  {(Object.keys(FLUID_DRAG_SHAPE_PRESETS) as FluidBodyShapePreset[]).map(key => (
                    <option key={key} value={key}>
                      {FLUID_DRAG_SHAPE_PRESETS[key].labelVi} (Cd=
                      {FLUID_DRAG_SHAPE_PRESETS[key].dragCoefficient})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Archimedes Parameters */}
            <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200 space-y-2">
              <div className="font-bold text-sky-950">1. Thông số Lực đẩy Archimedes</div>
              <div>
                <div className="flex justify-between">
                  <span>Thể tích toàn phần của vật V:</span>
                  <span className="font-mono font-bold text-sky-900">
                    {(objectVolumeM3 * 1e6).toFixed(0)} cm³ ({objectVolumeM3.toFixed(4)} m³)
                  </span>
                </div>
                <input
                  type="range"
                  min={0.0001}
                  max={0.0015}
                  step={0.0001}
                  value={objectVolumeM3}
                  onChange={e => setObjectVolumeM3(parseFloat(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Tỉ lệ thể tích vật chìm trong chất lỏng:</span>
                  <span className="font-mono font-bold text-teal-800">
                    {(immersedFraction * 100).toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={immersedFraction}
                  onChange={e => setImmersedFraction(parseFloat(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span>
                    <MathRenderer content="Khối lượng riêng của vật $\rho_{\text{vật}}$:" />
                  </span>
                  <span className="font-mono font-bold text-amber-900">
                    {objectDensityKgPerM3} kg/m³
                  </span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={8900}
                  step={100}
                  value={objectDensityKgPerM3}
                  onChange={e => setObjectDensityKgPerM3(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
            </div>

            {/* Fluid Drag Parameters */}
            <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
              <div className="font-bold text-amber-950">2. Thông số Lực cản chất lưu</div>
              <div>
                <div className="flex justify-between">
                  <span>Tốc độ chuyển động tương đối v:</span>
                  <span className="font-mono font-bold text-amber-900">
                    {flowSpeedMps.toFixed(3)} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.001}
                  max={4.0}
                  step={0.05}
                  value={flowSpeedMps}
                  onChange={e => setFlowSpeedMps(parseFloat(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Đường kính tiết diện cản D:</span>
                  <span className="font-mono font-bold">
                    {(characteristicDiameterM * 100).toFixed(1)} cm
                  </span>
                </div>
                <input
                  type="range"
                  min={0.002}
                  max={0.2}
                  step={0.002}
                  value={characteristicDiameterM}
                  onChange={e => setCharacteristicDiameterM(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Drag Curve Graph & Pedagogical Panel */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <h4 className="text-sm font-bold text-slate-900">
          <MathRenderer content="Đồ thị Lực cản chất lưu $F_c(v)$ theo tốc độ $v$ (Đối chiếu mô hình bậc hai và mô hình nhớt Stokes)" />
        </h4>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={simResult.speedSweepCurve}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="speedMps"
                tick={{ fontSize: 11 }}
                label={{ value: 'Tốc độ v (m/s)', position: 'insideBottom', offset: -4, fontSize: 11 }}
              />
              <YAxis
                tick={{ fontSize: 11 }}
                label={{ value: 'Lực cản F_c (N)', angle: -90, position: 'insideLeft', fontSize: 11 }}
              />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                type="monotone"
                dataKey="quadraticDragN"
                name="Lực cản bậc hai F_c = ½·C_d·ρ·A·v² (N)"
                stroke="#0284c7"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="stokesDragN"
                name="Lực cản nhớt Stokes F_c = 3π·η·D·v (N)"
                stroke="#9333ea"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <KNTTPedagogicalPanel
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        knttLessonBadge="SGK Vật lí 10 KNTT • Bài 19: Lực cản và lực nâng"
        latexFormulas={[
          {
            label: 'Định luật Archimedes & Trọng lượng biểu kiến khi nhúng trong chất lưu',
            latex: 'F_A = \\rho_{\\text{lỏng}} g V_{\\text{chìm}}, \\quad P_{\\text{biểu kiến}} = P - F_A',
            description:
              'Mọi vật nhúng trong chất lưu đều chịu lực đẩy Archimedes hướng thẳng đứng lên trên, có độ lớn bằng trọng lượng phần chất lưu mà vật chiếm chỗ.',
          },
          {
            label: 'Lực cản chất lưu theo chế độ số Reynolds (Re = ρ·v·D / η)',
            latex:
              'F_c = \\begin{cases} 3\\pi \\eta D v & (\\text{Re} < 1, \\text{ Stokes}) \\\\ \\frac{1}{2} C_d \\rho A v^2 & (\\text{Re} \\ge 1, \\text{ Khí động}) \\end{cases}',
            description:
              'Lực cản phụ thuộc rất mạnh vào hình dạng vật (hình giọt nước khí động học có C_d ≈ 0.04 nhỏ hơn nhiều so với đĩa phẳng C_d ≈ 1.17).',
          },
        ]}
        conclusionPoints={[
          'Lực cản của chất lưu (không khí, nước) tác dụng ngược chiều chuyển động, phụ thuộc vào hình dạng, kích thước vật, tốc độ chuyển động và mật độ chất lưu.',
          'Hình dạng khí động học (hình giọt nước / thuôn dài ở đuôi) giúp giảm hệ số cản C_d xuống gần 30 lần so với tấm chắn phẳng cùng diện tích tiết diện ngang.',
          'Khi vật rơi trong chất lưu đủ lâu để P = F_A + F_c, hợp lực bằng 0 và vật đạt tốc độ giới hạn không đổi v_t.',
        ]}
        questions={[
          {
            id: 'fd-q1',
            question:
              'Một vật đặc có thể tích V = 500 cm³ = 0.0005 m³ nhúng chìm hoàn toàn trong nước ngọt (ρ = 1000 kg/m³, lấy g = 9.8 m/s²). Độ lớn lực đẩy Archimedes tác dụng lên vật là:',
            options: ['4.90 N', '9.80 N', '0.49 N', '5.00 N'],
            correctIndex: 0,
            explanation:
              'Áp dụng công thức F_A = ρ·g·V = 1000 × 9.8 × 0.0005 = 4.90 N.',
          },
          {
            id: 'fd-q2',
            question:
              'Trong cùng một chất lưu và cùng diện tích tiết diện ngang A, hình dạng nào sau đây chịu lực cản chất lưu nhỏ nhất khi chuyển động nhanh?',
            options: [
              'Hình giọt nước thuôn dài (khí động học, C_d ≈ 0.04)',
              'Hình cầu nhẵn (C_d ≈ 0.47)',
              'Hình trụ tròn đặt ngang (C_d ≈ 0.82)',
              'Đĩa phẳng đặt vuông góc dòng chảy (C_d ≈ 1.17)',
            ],
            correctIndex: 0,
            explanation:
              'Hình giọt nước thuôn dài hạn chế xoáy cuộn phía sau vật, có hệ số cản C_d ≈ 0.04 nhỏ nhất trong các hình dạng.',
          },
        ]}
      />
    </div>
  );
};

// ============================================================================
// EXPERIMENT #38: exp_g10_density_hydrostatic_pressure
// Khối lượng riêng và áp suất chất lỏng (KNTT Bài 34)
// ============================================================================
export const DensityAndHydrostaticPressureSim: React.FC = () => {
  const [difficultyMode, setDifficultyMode] = useState<DifficultyLevel>('intermediate');
  const [solidMassKg, setSolidMassKg] = useState<number>(0.54); // 540g Aluminum block
  const [solidVolumeM3, setSolidVolumeM3] = useState<number>(0.0002); // 200 cm^3 -> 2700 kg/m^3
  const [liquidDensityKgPerM3, setLiquidDensityKgPerM3] = useState<number>(1000);
  const [containerDepthM, setContainerDepthM] = useState<number>(1.20);
  const [sensorDepthM, setSensorDepthM] = useState<number>(0.65);
  const [referenceDepthM, setReferenceDepthM] = useState<number>(0.20);
  const [atmosphericPressurePa, setAtmosphericPressurePa] = useState<number>(101325);

  const simResult = useMemo(
    () =>
      calculateDensityAndHydrostaticPressure({
        solidMassKg,
        solidVolumeM3,
        liquidDensityKgPerM3,
        containerDepthM,
        sensorDepthM,
        referenceDepthM,
        atmosphericPressurePa,
      }),
    [
      solidMassKg,
      solidVolumeM3,
      liquidDensityKgPerM3,
      containerDepthM,
      sensorDepthM,
      referenceDepthM,
      atmosphericPressurePa,
    ]
  );

  const handleReset = () => {
    setSolidMassKg(0.54);
    setSolidVolumeM3(0.0002);
    setLiquidDensityKgPerM3(1000);
    setContainerDepthM(1.20);
    setSensorDepthM(0.65);
    setReferenceDepthM(0.20);
    setAtmosphericPressurePa(101325);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-gradient-to-r from-cyan-950 via-slate-900 to-blue-950 rounded-2xl p-5 text-white shadow-sm border border-cyan-800/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <Scale className="w-3.5 h-3.5" />
              KNTT Vật lí 10 • Bài 34 • Thí nghiệm #38 (exp_g10_density_hydrostatic_pressure)
            </div>
            <h3 className="text-lg sm:text-xl font-bold">
              <MathRenderer content="Khối lượng riêng ($\rho = m/V$) & Áp suất thủy tĩnh của chất lỏng ($p_{abs} = p_a + \rho g h$)" />
            </h3>
            <p className="text-xs text-cyan-100/85 mt-1 max-w-3xl">
              <MathRenderer content="Xác định khối lượng riêng $\rho = m/V$ bằng cân điện tử và bình chia độ; khảo sát sự phụ thuộc tuyến tính của áp suất chất lỏng vào độ sâu $h_l$, phân biệt rõ áp suất thủy tĩnh (áp suất dư $p = \rho g h$) với áp suất tuyệt đối $p_{abs} = p_a + \rho g h$." />
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* Main Grid: SVG Visualization + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">
              <MathRenderer content="Mô phỏng: (Trái) Cân điện tử & Bình chia độ $\rho = m/V$ • (Phải) Bình đo Áp suất chất lỏng & Áp kế chữ U" />
            </h4>
            <span className="text-xs font-mono font-bold text-cyan-900 bg-cyan-50 px-2.5 py-1 rounded-lg border border-cyan-200">
              <MathRenderer
                content={`$\\rho_{\\text{mẫu}} = ${simResult.solidDensityKgPerM3.toFixed(0)}\\ \\text{kg/m}^3\\ (${simResult.solidDensityGPerCm3.toFixed(2)}\\ \\text{g/cm}^3)$`}
              />
            </span>
          </div>

          <div className="bg-slate-950 rounded-2xl p-4 border border-slate-800 space-y-3">
            <svg viewBox="0 0 660 300" className="w-full h-auto">
              {/* LEFT: Density Measurement (Electronic Scale + Graduated Cylinder) */}
              <rect
                x={14}
                y={14}
                width={260}
                height={272}
                rx={12}
                fill="#0f172a"
                stroke="#1e293b"
                strokeWidth={1.5}
              />
              <text x={28} y={34} fill="#22d3ee" fontSize="10" fontWeight="700">
                PHẦN A: ĐO KHỐI LƯỢNG RIÊNG (ρ = m / V)
              </text>

              {/* Electronic Balance */}
              <rect x={42} y={180} width={110} height={36} rx={6} fill="#334155" stroke="#64748b" />
              <rect x={54} y={190} width={86} height={18} rx={3} fill="#022c22" stroke="#14b8a6" />
              <text
                x={134}
                y={203}
                fill="#5eead4"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="800"
                textAnchor="end"
              >
                {(solidMassKg * 1000).toFixed(0)} g
              </text>
              {/* Sample Block on Balance */}
              <rect
                x={74}
                y={140}
                width={46}
                height={38}
                rx={5}
                fill="#f59e0b"
                stroke="#fde68a"
                strokeWidth={1.5}
              />
              <text
                x={97}
                y={163}
                fill="#451a03"
                fontSize="10"
                fontWeight="800"
                textAnchor="middle"
              >
                Mẫu m
              </text>

              {/* Graduated Cylinder */}
              <rect
                x={182}
                y={72}
                width={54}
                height={144}
                rx={4}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={2}
              />
              <rect
                x={184}
                y={110}
                width={50}
                height={104}
                fill="#0284c7"
                fillOpacity={0.5}
              />
              <text x={209} y={64} fill="#38bdf8" fontSize="9" fontFamily="monospace" textAnchor="middle">
                V={(solidVolumeM3 * 1e6).toFixed(0)}cm³
              </text>

              <text x={28} y={244} fill="#e2e8f0" fontSize="11" fontFamily="monospace">
                • ρ = {simResult.solidDensityKgPerM3.toFixed(0)} kg/m³ ({simResult.solidDensityGPerCm3.toFixed(2)} g/cm³)
              </text>
              <text x={28} y={266} fill="#34d399" fontSize="11" fontFamily="monospace">
                • Trọng lượng riêng d = ρ·g = {simResult.specificWeightNPerM3.toFixed(0)} N/m³
              </text>

              {/* RIGHT: Hydrostatic Pressure Tank & U-tube Manometer */}
              <rect
                x={288}
                y={14}
                width={358}
                height={272}
                rx={12}
                fill="#0f172a"
                stroke="#1e293b"
                strokeWidth={1.5}
              />
              <text x={302} y={34} fill="#38bdf8" fontSize="10" fontWeight="700">
                PHẦN B: ÁP SUẤT THỦY TĨNH (p = ρgh vs p<tspan baselineShift="sub" fontSize="8">abs</tspan> = p<tspan baselineShift="sub" fontSize="8">a</tspan> + ρgh)
              </text>

              {/* Liquid Tank */}
              <rect
                x={312}
                y={64}
                width={145}
                height={186}
                rx={4}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth={2}
              />
              <rect
                x={314}
                y={74}
                width={141}
                height={174}
                fill="#0284c7"
                fillOpacity={0.42}
              />
              <line x1={314} y1={74} x2={455} y2={74} stroke="#38bdf8" strokeWidth={2} />
              <text x={384} y={60} fill="#94a3b8" fontSize="9" textAnchor="middle">
                Mặt thoáng p<tspan baselineShift="sub" fontSize="7.5">a</tspan> = {(simResult.atmosphericPressurePa / 1000).toFixed(2)} kPa
              </text>

              {/* Reference depth h_1 and Sensor depth h_l */}
              {(() => {
                const refY = 74 + (simResult.referenceDepthM / simResult.containerDepthM) * 168;
                const senY = 74 + (simResult.sensorDepthM / simResult.containerDepthM) * 168;
                return (
                  <g>
                    {/* Reference line h_1 */}
                    <line
                      x1={314}
                      y1={refY}
                      x2={455}
                      y2={refY}
                      stroke="#a5b4fc"
                      strokeWidth={1.2}
                      strokeDasharray="4 3"
                    />
                    <text x={320} y={refY - 4} fill="#a5b4fc" fontSize="9" fontFamily="monospace">
                      h<tspan baselineShift="sub" fontSize="7.5">1</tspan>={simResult.referenceDepthM.toFixed(2)}m
                    </text>

                    {/* Pressure Capsule Sensor at h_l */}
                    <circle
                      cx={384}
                      cy={senY}
                      r={10}
                      fill="#f43f5e"
                      stroke="#fecdd3"
                      strokeWidth={2}
                    />
                    <line
                      x1={384}
                      y1={74}
                      x2={384}
                      y2={senY - 10}
                      stroke="#fda4af"
                      strokeWidth={1.5}
                      strokeDasharray="3 2"
                    />
                    <text x={400} y={senY + 4} fill="#fecdd3" fontSize="10" fontWeight="700">
                      h<tspan baselineShift="sub" fontSize="7.5">l</tspan> = {simResult.sensorDepthM.toFixed(2)} m
                    </text>
                  </g>
                );
              })()}

              {/* Right Digital Readout Box inside SVG rendered with formatted tspan subscripts */}
              <rect
                x={472}
                y={64}
                width={160}
                height={186}
                rx={8}
                fill="#020617"
                stroke="#334155"
                strokeWidth={1.5}
              />
              <text x={484} y={84} fill="#94a3b8" fontSize="9" fontWeight="700">
                1. ÁP SUẤT THỦY TĨNH (DƯ)
              </text>
              <text x={484} y={102} fill="#38bdf8" fontSize="13" fontFamily="monospace" fontWeight="800">
                p = {(simResult.hydrostaticGaugePressurePa / 1000).toFixed(2)} kPa
              </text>
              <text x={484} y={116} fill="#64748b" fontSize="9" fontFamily="monospace">
                ({simResult.hydrostaticGaugePressurePa.toFixed(0)} Pa)
              </text>

              <text x={484} y={142} fill="#94a3b8" fontSize="9" fontWeight="700">
                2. ÁP SUẤT TUYỆT ĐỐI
              </text>
              <text x={484} y={160} fill="#34d399" fontSize="13" fontFamily="monospace" fontWeight="800">
                p<tspan baselineShift="sub" fontSize="9">abs</tspan> = {(simResult.absolutePressurePa / 1000).toFixed(2)} kPa
              </text>
              <text x={484} y={174} fill="#64748b" fontSize="9" fontFamily="monospace">
                ({simResult.absolutePressurePa.toFixed(0)} Pa)
              </text>

              <text x={484} y={200} fill="#94a3b8" fontSize="9" fontWeight="700">
                3. ĐỘ CHÊNH ÁP SUẤT Δp(h<tspan baselineShift="sub" fontSize="7.5">1</tspan>→h<tspan baselineShift="sub" fontSize="7.5">l</tspan>)
              </text>
              <text x={484} y={218} fill="#fbbf24" fontSize="12" fontFamily="monospace" fontWeight="800">
                Δp = {(simResult.pressureDifferenceFromRefPa / 1000).toFixed(2)} kPa
              </text>
              <text x={484} y={236} fill="#cbd5e1" fontSize="9" fontFamily="monospace">
                Áp kế chữ U: Δh = {simResult.manometerWaterColumnCm.toFixed(1)} cmH<tspan baselineShift="sub" fontSize="7.5">2</tspan>O
              </text>
            </svg>

            {/* KaTeX-rendered 3-Section Hydrostatic Pressure Readout Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="p-3 rounded-xl bg-slate-900/95 border border-slate-800 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  1. ÁP SUẤT THỦY TĨNH (DƯ)
                </div>
                <div className="text-sm font-bold text-sky-400">
                  <MathRenderer
                    content={`$p = ${(simResult.hydrostaticGaugePressurePa / 1000).toFixed(2)}\\ \\text{kPa}$`}
                  />
                </div>
                <div className="text-[11px] text-slate-400">
                  <MathRenderer
                    content={`$(${simResult.hydrostaticGaugePressurePa.toFixed(0)}\\ \\text{Pa})$`}
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/95 border border-slate-800 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  2. ÁP SUẤT TUYỆT ĐỐI
                </div>
                <div className="text-sm font-bold text-emerald-400">
                  <MathRenderer
                    content={`$p_{abs} = ${(simResult.absolutePressurePa / 1000).toFixed(2)}\\ \\text{kPa}$`}
                  />
                </div>
                <div className="text-[11px] text-slate-400">
                  <MathRenderer
                    content={`$(${simResult.absolutePressurePa.toFixed(0)}\\ \\text{Pa})$`}
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/95 border border-slate-800 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  3. ĐỘ CHÊNH ÁP SUẤT{' '}
                  <MathRenderer content="$\Delta p(h_1 \rightarrow h_l)$" />
                </div>
                <div className="text-sm font-bold text-amber-400">
                  <MathRenderer
                    content={`$\\Delta p = ${(simResult.pressureDifferenceFromRefPa / 1000).toFixed(2)}\\ \\text{kPa}$`}
                  />
                </div>
                <div className="text-[11px] text-slate-300">
                  Áp kế chữ U:{' '}
                  <MathRenderer
                    content={`$\\Delta h = ${simResult.manometerWaterColumnCm.toFixed(1)}\\ \\text{cmH}_2\\text{O}$`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3.5">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-600" />
            <MathRenderer content="Điều chỉnh Mẫu vật rắn ($m, V$) & Độ sâu cảm biến áp suất $h_l$" />
          </h4>

          <div className="space-y-3 text-xs">
            {/* Part A: Solid Density Controls */}
            <div className="p-3 rounded-xl bg-cyan-50/60 border border-cyan-200 space-y-2">
              <div className="font-bold text-cyan-950">
                <MathRenderer content="Phần A: Đo Khối lượng riêng vật rắn ($\rho = m/V$)" />
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Khối lượng vật rắn m (cân điện tử):</span>
                  <span className="font-mono font-bold text-cyan-900">
                    {(solidMassKg * 1000).toFixed(0)} g ({solidMassKg.toFixed(3)} kg)
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={2.0}
                  step={0.01}
                  value={solidMassKg}
                  onChange={e => setSolidMassKg(parseFloat(e.target.value))}
                  className="w-full accent-cyan-600"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span>Thể tích nước dâng trong bình chia độ V:</span>
                  <span className="font-mono font-bold text-cyan-900">
                    {(solidVolumeM3 * 1e6).toFixed(0)} cm³ ({solidVolumeM3.toFixed(5)} m³)
                  </span>
                </div>
                <input
                  type="range"
                  min={0.00005}
                  max={0.0008}
                  step={0.00001}
                  value={solidVolumeM3}
                  onChange={e => setSolidVolumeM3(parseFloat(e.target.value))}
                  className="w-full accent-cyan-600"
                />
              </div>
            </div>

            {/* Part B: Hydrostatic Pressure Controls */}
            <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200 space-y-2">
              <div className="font-bold text-sky-950">
                <MathRenderer content="Phần B: Áp suất chất lỏng theo độ sâu $h_l$" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  <MathRenderer content="Chất lỏng trong bình ($\rho_{\text{lỏng}}$)" />
                </label>
                <select
                  value={liquidDensityKgPerM3}
                  onChange={e => setLiquidDensityKgPerM3(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-800"
                >
                  <option value={1000}>Nước tinh khiết (1000 kg/m³)</option>
                  <option value={1030}>Nước muối (1030 kg/m³)</option>
                  <option value={800}>Dầu hỏa (800 kg/m³)</option>
                  <option value={1260}>Glycerin (1260 kg/m³)</option>
                  <option value={13600}>Thủy ngân (13600 kg/m³)</option>
                </select>
              </div>
              <div>
                <div className="flex justify-between">
                  <span>
                    <MathRenderer content="Độ sâu cảm biến áp suất $h_l$:" />
                  </span>
                  <span className="font-mono font-bold text-rose-700">
                    {sensorDepthM.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={containerDepthM}
                  step={0.05}
                  value={sensorDepthM}
                  onChange={e => setSensorDepthM(parseFloat(e.target.value))}
                  className="w-full accent-rose-600"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span>
                    <MathRenderer content="Độ sâu mốc đối chiếu $h_1$ (tính $\Delta p = \rho g(h_l - h_1)$):" />
                  </span>
                  <span className="font-mono font-bold text-indigo-700">
                    {referenceDepthM.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={containerDepthM}
                  step={0.05}
                  value={referenceDepthM}
                  onChange={e => setReferenceDepthM(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pressure vs Depth Graph */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <h4 className="text-sm font-bold text-slate-900">
          <MathRenderer content="Đồ thị Áp suất thủy tĩnh $p = \rho g h$ (kPa) và Áp suất tuyệt đối $p_{abs} = p_a + \rho g h$ (kPa) theo độ sâu $h_l$" />
        </h4>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={simResult.depthProfileCurve}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="depthM"
                tick={{ fontSize: 11 }}
                label={{ value: 'Độ sâu h (m)', position: 'insideBottom', offset: -4, fontSize: 11 }}
              />
              <YAxis
                tick={{ fontSize: 11 }}
                label={{ value: 'Áp suất (kPa)', angle: -90, position: 'insideLeft', fontSize: 11 }}
              />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                type="monotone"
                dataKey="gaugePressureKPa"
                name="Áp suất thủy tĩnh p = ρgh (kPa)"
                stroke="#0284c7"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
              <Line
                type="monotone"
                dataKey="absolutePressureKPa"
                name="Áp suất tuyệt đối p = pa + ρgh (kPa)"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 2.5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <KNTTPedagogicalPanel
        difficultyMode={difficultyMode}
        onSelectDifficulty={setDifficultyMode}
        knttLessonBadge="SGK Vật lí 10 KNTT • Bài 34: Khối lượng riêng. Áp suất chất lỏng"
        latexFormulas={[
          {
            label: 'Khối lượng riêng & Trọng lượng riêng của một chất',
            latex: '\\rho = \\frac{m}{V} \\; (\\text{kg/m}^3), \\quad d = \\frac{P}{V} = \\rho g \\; (\\text{N/m}^3)',
            description:
              'Khối lượng riêng của một chất là khối lượng của một đơn vị thể tích chất đó (1 g/cm³ = 1000 kg/m³).',
          },
          {
            label: 'Áp suất thủy tĩnh, Áp suất tuyệt đối & Độ chênh áp suất chất lỏng',
            latex:
              'p_{\\text{dư}} = \\rho g h, \\quad p = p_a + \\rho g h, \\quad \\Delta p = \\rho g \\Delta h',
            description:
              'Áp suất tại một điểm trong chất lỏng đứng yên tỉ lệ thuận với độ sâu h tính từ mặt thoáng và khối lượng riêng ρ của chất lỏng.',
          },
        ]}
        conclusionPoints={[
          'Khối lượng riêng ρ = m/V là đại lượng đặc trưng cho mật độ khối lượng của vật chất, không phụ thuộc kích thước mẫu vật nếu vật đồng chất.',
          'Phân biệt rõ: Áp suất do riêng cột chất lỏng gây ra tại độ sâu h là áp suất thủy tĩnh (áp suất dư) p_dư = ρgh; còn áp suất tổng cộng (tuyệt đối) tính cả áp suất khí quyển p_a trên mặt thoáng là p = p_a + ρgh.',
          'Độ chênh lệch áp suất giữa hai độ sâu h₁ và h₂ trong cùng chất lỏng đứng yên là Δp = ρg·(h₂ - h₁), không phụ thuộc vào áp suất khí quyển p_a.',
        ]}
        questions={[
          {
            id: 'dh-q1',
            question:
              'Một khối hợp kim nhôm đặc có khối lượng m = 540 g và thể tích đo bằng bình tràn là V = 200 cm³. Khối lượng riêng của mẫu nhôm này theo đơn vị SI (kg/m³) là:',
            options: ['2700 kg/m³', '2.7 kg/m³', '270 kg/m³', '5400 kg/m³'],
            correctIndex: 0,
            explanation:
              'Ta có ρ = m / V = 540 g / 200 cm³ = 2.70 g/cm³ = 2.70 × 1000 kg/m³ = 2700 kg/m³.',
          },
          {
            id: 'dh-q2',
            question:
              'Tại độ sâu h = 5.0 m dưới mặt hồ nước ngọt (ρ = 1000 kg/m³, g = 9.8 m/s², áp suất khí quyển p_a = 101.3 kPa), áp suất thủy tĩnh (áp suất dư) và áp suất tuyệt đối lần lượt là:',
            options: [
              'p_dư = 49.0 kPa và p_tuyệt_đối = 150.3 kPa',
              'p_dư = 150.3 kPa và p_tuyệt_đối = 49.0 kPa',
              'p_dư = 4.9 kPa và p_tuyệt_đối = 106.2 kPa',
              'p_dư = 98.0 kPa và p_tuyệt_đối = 199.3 kPa',
            ],
            correctIndex: 0,
            explanation:
              'Áp suất thủy tĩnh p_dư = ρgh = 1000 × 9.8 × 5.0 = 49 000 Pa = 49.0 kPa. Áp suất tuyệt đối p = p_a + p_dư = 101.3 + 49.0 = 150.3 kPa.',
          },
        ]}
      />
    </div>
  );
};
