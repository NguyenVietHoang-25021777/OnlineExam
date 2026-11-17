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
  Zap,
  Activity,
  Atom,
  Sun,
  ShieldAlert,
  Magnet,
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
  calculateFaradayInduction,
  calculateSeriesRLC,
  calculateNuclearDecay,
  calculatePhotoelectricEffect,
  NUCLIDE_PRESETS,
  NuclidePresetId,
  NuclearDecayMode,
  PHOTOELECTRIC_CATHODE_PRESETS,
  PhotoelectricCathodeId,
} from './physicsEngine';
import {
  PhysicsExperimentId,
  PhysicsExperimentIdOrAlias,
  TargetCorePhysicsExperimentId,
  resolveCanonicalExperimentId,
} from './physicsCatalog';
import {
  FirstLawThermodynamicsLab,
  MagneticForceCurrentBalanceLab,
  NuclearFissionReactorLab,
} from './Grade12KNTTPracticalSimulations';
import { renderSvgMathText, enhanceMathTree } from '../common/MathRenderer';

interface Grade12ExpansionSimProps {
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
          x={x2 + 8 * Math.cos(angle)}
          y={y2 + 8 * Math.sin(angle) - 4}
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

// ============================================================================
// 1. EXPERIMENT #31: FARADAY INDUCTION, LENZ'S LAW & AC GENERATOR LAB
// ============================================================================
export const FaradayInductionLab: React.FC = () => {
  const [mode, setMode] = useState<'moving_magnet' | 'flux_step' | 'ac_generator'>('moving_magnet');
  const [turnsN, setTurnsN] = useState<number>(200);
  const [coilAreaCm2, setCoilAreaCm2] = useState<number>(50); // 50 cm² = 0.005 m²
  const [coilResistanceOhms, setCoilResistanceOhms] = useState<number>(10);

  // Moving magnet controls
  const [magnetPole, setMagnetPole] = useState<'N' | 'S'>('N');
  const [magnetVelocityMps, setMagnetVelocityMps] = useState<number>(1.5); // >0 approaching, <0 receding
  const [magnetDistanceCm, setMagnetDistanceCm] = useState<number>(8); // 8 cm = 0.08 m
  const [magnetSurfaceB, setMagnetSurfaceB] = useState<number>(0.8);

  // Flux step controls
  const [initialB, setInitialB] = useState<number>(0.2);
  const [finalB, setFinalB] = useState<number>(0.8);
  const [initialAngleDeg, setInitialAngleDeg] = useState<number>(0);
  const [finalAngleDeg, setFinalAngleDeg] = useState<number>(0);
  const [deltaTimeSec, setDeltaTimeSec] = useState<number>(0.2);

  // AC Generator controls
  const [generatorFreqHz, setGeneratorFreqHz] = useState<number>(2.0);
  const [generatorFieldB, setGeneratorFieldB] = useState<number>(0.5);
  const [timeSec, setTimeSec] = useState<number>(0.08);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [loggedRows, setLoggedRows] = useState<
    Array<{
      trial: number;
      modeLabel: string;
      turnsN: number;
      deltaFluxMilliWb: number;
      emfVolts: number;
      currentMilliAmps: number;
      lenzRule: string;
    }>
  >([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!isPlaying || mode !== 'ac_generator') return;
    const interval = setInterval(() => {
      setTimeSec(prev => {
        const next = prev + 0.02;
        return next > 2.0 ? 0 : Number(next.toFixed(3));
      });
    }, 40);
    return () => clearInterval(interval);
  }, [isPlaying, mode]);

  const result = useMemo(
    () =>
      calculateFaradayInduction({
        mode,
        turnsN,
        coilAreaM2: coilAreaCm2 * 1e-4,
        coilResistanceOhms,
        magnetPoleFacingCoil: magnetPole,
        magnetVelocityMps,
        magnetDistanceMeters: magnetDistanceCm * 0.01,
        magnetSurfaceFieldTesla: magnetSurfaceB,
        initialFieldTesla: mode === 'ac_generator' ? generatorFieldB : initialB,
        finalFieldTesla: finalB,
        initialAngleDeg,
        finalAngleDeg,
        deltaTimeSeconds: deltaTimeSec,
        generatorFrequencyHz: generatorFreqHz,
        timeSeconds: timeSec,
      }),
    [
      mode,
      turnsN,
      coilAreaCm2,
      coilResistanceOhms,
      magnetPole,
      magnetVelocityMps,
      magnetDistanceCm,
      magnetSurfaceB,
      generatorFieldB,
      initialB,
      finalB,
      initialAngleDeg,
      finalAngleDeg,
      deltaTimeSec,
      generatorFreqHz,
      timeSec,
    ]
  );

  const generatorChartData = useMemo(() => {
    const pts: Array<{ tMs: number; fluxMilliWb: number; emfVolts: number }> = [];
    const period = result.generatorPeriodSeconds > 0 ? result.generatorPeriodSeconds : 0.5;
    const totalT = period * 1.5;
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * totalT;
      const stepCalc = calculateFaradayInduction({
        mode: 'ac_generator',
        turnsN,
        coilAreaM2: coilAreaCm2 * 1e-4,
        coilResistanceOhms,
        initialFieldTesla: generatorFieldB,
        generatorFrequencyHz: generatorFreqHz,
        timeSeconds: t,
      });
      pts.push({
        tMs: Number((t * 1000).toFixed(0)),
        fluxMilliWb: Number((stepCalc.generatorInstantaneousFluxWb * 1000).toFixed(3)),
        emfVolts: Number(stepCalc.generatorInstantaneousEmfVolts.toFixed(3)),
      });
    }
    return pts;
  }, [turnsN, coilAreaCm2, coilResistanceOhms, generatorFieldB, generatorFreqHz, result.generatorPeriodSeconds]);

  const handleLogRow = () => {
    setLoggedRows(prev => [
      ...prev,
      {
        trial: prev.length + 1,
        modeLabel:
          mode === 'moving_magnet'
            ? `Nam châm (${magnetPole}, v=${magnetVelocityMps}m/s)`
            : mode === 'flux_step'
              ? `Biến thiên ΔΦ/Δt`
              : `Máy phát AC (f=${generatorFreqHz}Hz)`,
        turnsN,
        deltaFluxMilliWb: Number((result.deltaFluxWb * 1000).toFixed(4)),
        emfVolts: Number(result.inducedEmfVolts.toFixed(3)),
        currentMilliAmps: Number((result.inducedCurrentAmps * 1000).toFixed(2)),
        lenzRule:
          result.lenzOppositionMode === 'opposes_external_field'
            ? 'B_c ↑↓ B_ngoài (Chống tăng |Φ|)'
            : result.lenzOppositionMode === 'reinforces_external_field'
              ? 'B_c ↑↑ B_ngoài (Chống giảm |Φ|)'
              : 'ΔΦ = 0 (Không cảm ứng)',
      },
    ]);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setTurnsN(200);
    setCoilAreaCm2(50);
    setCoilResistanceOhms(10);
    setMagnetPole('N');
    setMagnetVelocityMps(1.5);
    setMagnetDistanceCm(8);
    setInitialB(0.2);
    setFinalB(0.8);
    setInitialAngleDeg(0);
    setFinalAngleDeg(0);
    setDeltaTimeSec(0.2);
    setGeneratorFreqHz(2.0);
    setGeneratorFieldB(0.5);
    setTimeSec(0.08);
  };

  const galvanometerAngleDeg = Math.max(-55, Math.min(55, result.inducedEmfVolts * 18));

  const quizItems = [
    {
      question:
        'Câu 1: Phát biểu nào sau đây diễn đạt ĐÚNG bản chất vật lý của Định luật Lenz về chiều dòng điện cảm ứng?',
      options: [
        'Từ trường cảm ứng B⃗_c luôn ngược chiều với từ trường ngoài B⃗ trong mọi trường hợp.',
        'Từ trường cảm ứng B⃗_c luôn chống lại SỰ BIẾN THIÊN từ thông qua mạch (ngược chiều B⃗ khi |Φ| tăng, cùng chiều B⃗ khi |Φ| giảm).',
        'Dòng điện cảm ứng xuất hiện ngay cả khi nam châm đứng yên trong lòng ống dây có từ trường rất mạnh.',
        'Suất điện động cảm ứng chỉ phụ thuộc vào độ lớn từ thông Φ chứ không phụ thuộc tốc độ biến thiên ΔΦ/Δt.',
      ],
      correctIndex: 1,
      explanation:
        'Định luật Lenz khẳng định dòng điện cảm ứng chống lại SỰ BIẾN THIÊN của từ thông ΔΦ: nếu |Φ| tăng thì B⃗_c ngược chiều B⃗; nếu |Φ| giảm thì B⃗_c cùng chiều B⃗ để duy trì từ thông.',
    },
    {
      question:
        'Câu 2: Một cuộn dây phẳng N = 200 vòng, diện tích mỗi vòng A = 50 cm² = 0.005 m² đặt vuông góc với từ trường đều (θ = 0°). Trong khoảng thời gian Δt = 0.2 s, cảm ứng từ tăng đều từ B₁ = 0.2 T lên B₂ = 0.8 T. Độ lớn suất điện động cảm ứng |e_c| trong cuộn dây là:',
      options: ['0.5 V', '1.5 V', '3.0 V', '6.0 V'],
      correctIndex: 2,
      explanation:
        'Ta có ΔΦ = (B₂ - B₁)·A·cos0° = (0.8 - 0.2) × 0.005 = 0.003 Wb. Theo định luật Faraday: |e_c| = N·|ΔΦ|/Δt = 200 × 0.003 / 0.2 = 3.0 V.',
    },
    {
      question:
        'Câu 3: Trong máy phát điện xoay chiều, khi khung dây quay đều với tần số góc ω trong từ trường đều B, từ thông Φ(t) = BA·cos(ωt) và suất điện động cảm ứng e(t) = NBAω·sin(ωt) có mối quan hệ pha như thế nào?',
      options: [
        'Khi từ thông Φ(t) đạt cực đại thì độ lớn suất điện động |e(t)| bằng 0 (hai đại lượng vuông pha π/2).',
        'Khi từ thông Φ(t) bằng 0 thì suất điện động e(t) cũng bằng 0.',
        'Từ thông Φ(t) và suất điện động e(t) luôn biến thiên cùng pha với nhau.',
        'Suất điện động cực đại E₀ không phụ thuộc vào tốc độ góc ω của khung dây.',
      ],
      correctIndex: 0,
      explanation:
        'Do e(t) = -N·dΦ/dt, đạo hàm của hàm cos(ωt) là -ω·sin(ωt), nên suất điện động lệch pha π/2 so với từ thông: tại vị trí Φ cực đại thì tốc độ biến thiên dΦ/dt = 0 nên e = 0.',
    },
  ];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Top Mode Selector & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white p-4 rounded-2xl shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setIsPlaying(false);
              setMode('moving_magnet');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              mode === 'moving_magnet'
                ? 'bg-violet-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            1. Thí nghiệm Nam châm & Cuộn dây (Lenz)
          </button>
          <button
            onClick={() => {
              setIsPlaying(false);
              setMode('flux_step');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              mode === 'flux_step'
                ? 'bg-violet-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            2. Định luật Faraday (ΔΦ / Δt)
          </button>
          <button
            onClick={() => setMode('ac_generator')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              mode === 'ac_generator'
                ? 'bg-violet-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            3. Khung dây quay — Máy phát AC
          </button>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'ac_generator' && (
            <>
              <button
                onClick={() => setIsPlaying(p => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Tạm dừng' : 'Quay khung dây'}
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setTimeSec(t => Number(((t + 0.025) % 2.0).toFixed(3)));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
                title="Bước tiến thời gian"
              >
                <StepForward className="w-3.5 h-3.5" />
                +25 ms
              </button>
            </>
          )}
          <button
            onClick={handleLogRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            Ghi số liệu
          </button>
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* Main Grid: Left Interactive Canvas + Right Parameter Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Interactive SVG Apparatus & Lenz Diagnostic */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Magnet className="w-4 h-4 text-violet-600" />
                Mô phỏng Trực quan Từ thông, Chiều cảm ứng Lenz & Điện kế G
              </h3>
              <p className="text-xs text-slate-500">
                Quan sát vectơ cảm ứng từ ngoài B⃗, từ trường cảm ứng B⃗_c và độ lệch kim điện kế G
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                result.lenzOppositionMode === 'opposes_external_field'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : result.lenzOppositionMode === 'reinforces_external_field'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {result.lenzOppositionMode === 'opposes_external_field'
                ? '|Φ| TĂNG ⇒ B⃗_c ↑↓ B⃗_ngoài'
                : result.lenzOppositionMode === 'reinforces_external_field'
                  ? '|Φ| GIẢM ⇒ B⃗_c ↑↑ B⃗_ngoài'
                  : 'ΔΦ = 0 ⇒ e_c = 0 V'}
            </span>
          </div>

          <svg
            viewBox="0 0 640 300"
            className="w-full h-auto rounded-xl bg-slate-950 border border-slate-800"
          >
            <defs>
              <linearGradient id="coilGrad31" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>

            {/* Grid lines */}
            {[60, 120, 180, 240].map(y => (
              <line
                key={y}
                x1={0}
                y1={y}
                x2={640}
                y2={y}
                stroke="#1e293b"
                strokeDasharray="3 3"
              />
            ))}

            {mode !== 'ac_generator' ? (
              <>
                {/* Bar Magnet or Uniform Field Source on the Left */}
                {mode === 'moving_magnet' ? (
                  <g
                    transform={`translate(${Math.max(30, 190 - magnetDistanceCm * 8)}, 125)`}
                  >
                    <rect
                      x={0}
                      y={0}
                      width={65}
                      height={44}
                      rx={4}
                      fill={magnetPole === 'N' ? '#2563eb' : '#dc2626'}
                    />
                    <rect
                      x={65}
                      y={0}
                      width={65}
                      height={44}
                      rx={4}
                      fill={magnetPole === 'N' ? '#dc2626' : '#2563eb'}
                    />
                    <text x={32} y={27} fill="#fff" fontSize="15" fontWeight="800" textAnchor="middle">
                      {magnetPole === 'N' ? 'S' : 'N'}
                    </text>
                    <text x={97} y={27} fill="#fff" fontSize="15" fontWeight="800" textAnchor="middle">
                      {magnetPole}
                    </text>
                    {/* Velocity arrow */}
                    {Math.abs(magnetVelocityMps) > 0.01 && (
                      <SvgArrow
                        x1={65}
                        y1={-16}
                        x2={65 + magnetVelocityMps * 18}
                        y2={-16}
                        color="#38bdf8"
                        label={`v = ${magnetVelocityMps.toFixed(1)} m/s`}
                      />
                    )}
                  </g>
                ) : (
                  <g transform="translate(55, 95)">
                    <rect
                      x={0}
                      y={0}
                      width={130}
                      height={105}
                      rx={10}
                      fill="#0f172a"
                      stroke="#334155"
                      strokeWidth={1.5}
                    />
                    <text x={65} y={24} fill="#94a3b8" fontSize="11" fontWeight="700" textAnchor="middle">
                      TỪ TRƯỜNG ĐỀU B(t)
                    </text>
                    <text x={65} y={48} fill="#38bdf8" fontSize="13" fontWeight="800" textAnchor="middle">
                      B₁ = {initialB.toFixed(2)} T → B₂ = {finalB.toFixed(2)} T
                    </text>
                    <text x={65} y={70} fill="#cbd5e1" fontSize="11" textAnchor="middle">
                      θ₁ = {initialAngleDeg}° → θ₂ = {finalAngleDeg}°
                    </text>
                    <text x={65} y={90} fill="#a78bfa" fontSize="11" fontWeight="700" textAnchor="middle">
                      Δt = {deltaTimeSec.toFixed(2)} s
                    </text>
                  </g>
                )}

                {/* Solenoid / Multi-turn Coil in Center */}
                <g transform="translate(275, 88)">
                  <rect
                    x={-8}
                    y={10}
                    width={126}
                    height={100}
                    rx={12}
                    fill="#1e293b"
                    stroke="#475569"
                  />
                  {[0, 22, 44, 66, 88].map((offset, idx) => (
                    <ellipse
                      key={idx}
                      cx={12 + offset}
                      cy={60}
                      rx={14}
                      ry={52}
                      fill="none"
                      stroke="url(#coilGrad31)"
                      strokeWidth={4}
                    />
                  ))}
                  <text x={55} y={-6} fill="#fbbf24" fontSize="12" fontWeight="700" textAnchor="middle">
                    Cuộn dây N = {turnsN} vòng (A = {coilAreaCm2} cm²)
                  </text>
                </g>

                {/* External Field Vector B_ext and Induced Field Vector B_ind */}
                <SvgArrow
                  x1={230}
                  y1={148}
                  x2={result.finalFluxWb >= 0 ? 395 : 200}
                  y2={148}
                  color="#3b82f6"
                  label="B⃗_ngoài"
                  strokeWidth={3}
                />
                {result.lenzInducedFieldRelativeToExternal !== 'none' && (
                  <SvgArrow
                    x1={330}
                    y1={182}
                    x2={
                      (result.finalFluxWb >= 0 &&
                        result.lenzInducedFieldRelativeToExternal === 'antiparallel') ||
                      (result.finalFluxWb < 0 &&
                        result.lenzInducedFieldRelativeToExternal === 'parallel')
                        ? 245
                        : 415
                    }
                    y2={182}
                    color="#f43f5e"
                    label="B⃗_cảm ứng (Lenz)"
                    strokeWidth={3}
                  />
                )}
              </>
            ) : (
              /* AC Generator Rotating Coil View */
              <g transform="translate(45, 45)">
                {/* N and S Stator Poles */}
                <rect x={0} y={35} width={55} height={140} rx={6} fill="#dc2626" />
                <text x={27} y={110} fill="#fff" fontSize="20" fontWeight="800" textAnchor="middle">
                  N
                </text>
                <rect x={285} y={35} width={55} height={140} rx={6} fill="#2563eb" />
                <text x={312} y={110} fill="#fff" fontSize="20" fontWeight="800" textAnchor="middle">
                  S
                </text>

                {/* Uniform B field lines */}
                {[60, 105, 150].map(y => (
                  <SvgArrow
                    key={y}
                    x1={62}
                    y1={y}
                    x2={278}
                    y2={y}
                    color="#38bdf8"
                    strokeWidth={1.5}
                    dashed
                  />
                ))}

                {/* Rotating Coil Cross-Section */}
                {(() => {
                  const angle = result.generatorOmegaRadPerSec * timeSec;
                  const r = 64;
                  const cx = 170;
                  const cy = 105;
                  const xA = cx - r * Math.sin(angle);
                  const yA = cy - r * Math.cos(angle);
                  const xB = cx + r * Math.sin(angle);
                  const yB = cy + r * Math.cos(angle);
                  const nx = cx + 42 * Math.cos(angle);
                  const ny = cy - 42 * Math.sin(angle);
                  return (
                    <g>
                      <line
                        x1={xA}
                        y1={yA}
                        x2={xB}
                        y2={yB}
                        stroke="#fbbf24"
                        strokeWidth={6}
                        strokeLinecap="round"
                      />
                      <circle cx={xA} cy={yA} r={7} fill="#f43f5e" />
                      <circle cx={xB} cy={yB} r={7} fill="#10b981" />
                      <SvgArrow
                        x1={cx}
                        y1={cy}
                        x2={nx}
                        y2={ny}
                        color="#a78bfa"
                        label="n̂"
                        strokeWidth={2}
                      />
                      <text
                        x={cx}
                        y={202}
                        fill="#e2e8f0"
                        fontSize="11"
                        fontWeight="700"
                        textAnchor="middle"
                      >
                        Góc quay ωt = {(((angle * 180) / Math.PI) % 360).toFixed(0)}° | E₀ ={' '}
                        {result.generatorPeakEmfVolts.toFixed(2)} V
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}

            {/* Zero-Centered Galvanometer G on the Right */}
            <g transform="translate(525, 145)">
              <circle
                cx={0}
                cy={0}
                r={76}
                fill="#0f172a"
                stroke="#475569"
                strokeWidth={3}
              />
              <path
                d="M -52 -20 A 56 56 0 0 1 52 -20"
                fill="none"
                stroke="#334155"
                strokeWidth={6}
              />
              <text x={0} y={-44} fill="#94a3b8" fontSize="10" fontWeight="700" textAnchor="middle">
                0
              </text>
              <text x={-44} y={-24} fill="#f43f5e" fontSize="10" fontWeight="700" textAnchor="middle">
                -
              </text>
              <text x={44} y={-24} fill="#10b981" fontSize="10" fontWeight="700" textAnchor="middle">
                +
              </text>
              {/* Needle */}
              <line
                x1={0}
                y1={12}
                x2={52 * Math.sin((galvanometerAngleDeg * Math.PI) / 180)}
                y2={12 - 52 * Math.cos((galvanometerAngleDeg * Math.PI) / 180)}
                stroke="#fbbf24"
                strokeWidth={3}
                strokeLinecap="round"
              />
              <circle cx={0} cy={12} r={5} fill="#fbbf24" />
              <text x={0} y={36} fill="#f8fafc" fontSize="12" fontWeight="800" textAnchor="middle">
                ĐIỆN KẾ G
              </text>
              <text x={0} y={54} fill="#38bdf8" fontSize="11" fontWeight="700" textAnchor="middle">
                e_c = {result.inducedEmfVolts.toFixed(2)} V
              </text>
            </g>
          </svg>

          {/* Lenz's Law Physical Explanation Banner */}
          <div className="p-3.5 rounded-xl bg-violet-50/90 border border-violet-200 text-xs text-violet-950 space-y-1">
            <div className="font-bold flex items-center gap-1.5 text-violet-900">
              <Sparkles className="w-4 h-4 text-violet-600 shrink-0" />
              Phân tích Vật lý Định luật Lenz & Định luật Faraday:
            </div>
            <p className="leading-relaxed">{result.lenzExplanationVi}</p>
            <p className="text-[11px] text-violet-700 font-medium">
              Lưu ý quan trọng: Định luật Lenz chống lại <strong>sự biến thiên từ thông ΔΦ</strong>,
              không phải lúc nào cũng chống lại từ trường ngoài B⃗. Khi từ thông giảm, B⃗_c cùng chiều
              với B⃗ để bù đắp sự giảm đó.
            </p>
          </div>
        </div>

        {/* Right 5 Cols: Parameter Sliders & Real-time Readout Cards */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-violet-600" />
            Thông số Cuộn dây & Nguồn Từ thông
          </h3>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Số vòng dây N (vòng)</span>
                <span className="font-mono text-violet-700 font-bold">{turnsN} vòng</span>
              </div>
              <input
                type="range"
                min={20}
                max={1000}
                step={20}
                value={turnsN}
                onChange={e => setTurnsN(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Tiết diện A (cm²)</span>
                  <span className="font-mono text-violet-700 font-bold">{coilAreaCm2} cm²</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={coilAreaCm2}
                  onChange={e => setCoilAreaCm2(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Điện trở mạch R (Ω)</span>
                  <span className="font-mono text-violet-700 font-bold">{coilResistanceOhms} Ω</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={100}
                  step={2}
                  value={coilResistanceOhms}
                  onChange={e => setCoilResistanceOhms(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </div>
            </div>

            {mode === 'moving_magnet' && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Cực nam châm hướng vào cuộn dây:</span>
                  <div className="flex gap-1.5">
                    {(['N', 'S'] as const).map(p => (
                      <button
                        key={p}
                        onClick={() => setMagnetPole(p)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                          magnetPole === p
                            ? p === 'N'
                              ? 'bg-rose-600 text-white'
                              : 'bg-blue-600 text-white'
                            : 'bg-white border border-slate-300 text-slate-700'
                        }`}
                      >
                        Cực {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Vận tốc dịch chuyển v (+ lại gần / - ra xa)</span>
                    <span className="font-mono text-indigo-700 font-bold">
                      {magnetVelocityMps.toFixed(1)} m/s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-4.0}
                    max={4.0}
                    step={0.5}
                    value={magnetVelocityMps}
                    onChange={e => setMagnetVelocityMps(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                    <button
                      onClick={() => setMagnetVelocityMps(-2.0)}
                      className="underline hover:text-slate-800"
                    >
                      Kéo ra xa (-2 m/s)
                    </button>
                    <button
                      onClick={() => setMagnetVelocityMps(0)}
                      className="underline hover:text-slate-800 font-semibold"
                    >
                      Đứng yên (v = 0)
                    </button>
                    <button
                      onClick={() => setMagnetVelocityMps(2.0)}
                      className="underline hover:text-slate-800"
                    >
                      Đưa lại gần (+2 m/s)
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Khoảng cách nam châm – cuộn dây z (cm)</span>
                    <span className="font-mono text-indigo-700 font-bold">{magnetDistanceCm} cm</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={20}
                    step={1}
                    value={magnetDistanceCm}
                    onChange={e => setMagnetDistanceCm(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            )}

            {mode === 'flux_step' && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Cảm ứng từ đầu B₁ (T)</span>
                      <span className="font-mono font-bold">{initialB.toFixed(2)} T</span>
                    </div>
                    <input
                      type="range"
                      min={-2.0}
                      max={2.0}
                      step={0.05}
                      value={initialB}
                      onChange={e => setInitialB(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Cảm ứng từ sau B₂ (T)</span>
                      <span className="font-mono font-bold">{finalB.toFixed(2)} T</span>
                    </div>
                    <input
                      type="range"
                      min={-2.0}
                      max={2.0}
                      step={0.05}
                      value={finalB}
                      onChange={e => setFinalB(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Góc đầu θ₁ (°)</span>
                      <span className="font-mono font-bold">{initialAngleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={180}
                      step={15}
                      value={initialAngleDeg}
                      onChange={e => setInitialAngleDeg(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Góc sau θ₂ (°)</span>
                      <span className="font-mono font-bold">{finalAngleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={180}
                      step={15}
                      value={finalAngleDeg}
                      onChange={e => setFinalAngleDeg(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Thời gian Δt (s)</span>
                      <span className="font-mono font-bold">{deltaTimeSec.toFixed(2)} s</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1.0}
                      step={0.05}
                      value={deltaTimeSec}
                      onChange={e => setDeltaTimeSec(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {mode === 'ac_generator' && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Tần số quay f (Hz)</span>
                      <span className="font-mono font-bold">{generatorFreqHz.toFixed(1)} Hz</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={10.0}
                      step={0.5}
                      value={generatorFreqHz}
                      onChange={e => setGeneratorFreqHz(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>Từ trường Stator B (T)</span>
                      <span className="font-mono font-bold">{generatorFieldB.toFixed(2)} T</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={1.5}
                      step={0.1}
                      value={generatorFieldB}
                      onChange={e => setGeneratorFieldB(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Readout Cards */}
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500 font-medium">Biến thiên từ thông ΔΦ</div>
              <div className="text-base font-bold text-slate-900 font-mono">
                {(result.deltaFluxWb * 1000).toFixed(3)} mWb
              </div>
              <div className="text-[11px] text-slate-500">
                dΦ/dt = {(result.fluxRateOfChangeWbPerSec * 1000).toFixed(2)} mWb/s
              </div>
            </div>
            <div className="p-3 rounded-xl bg-violet-50 border border-violet-200">
              <div className="text-[11px] text-violet-700 font-medium">Suất điện động e_c = -N·dΦ/dt</div>
              <div className="text-base font-bold text-violet-950 font-mono">
                {result.inducedEmfVolts.toFixed(3)} V
              </div>
              <div className="text-[11px] text-violet-700">
                |e_c| = {result.inducedEmfMagnitudeVolts.toFixed(3)} V
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-700 font-medium">Dòng điện cảm ứng i_c = e_c/R</div>
              <div className="text-base font-bold text-emerald-950 font-mono">
                {(result.inducedCurrentAmps * 1000).toFixed(2)} mA
              </div>
              <div className="text-[11px] text-emerald-700">
                Δq = {(result.inducedChargeCoulombs * 1000).toFixed(2)} mC
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-[11px] text-amber-800 font-medium">Máy phát AC (E₀ & E_rms)</div>
              <div className="text-base font-bold text-amber-950 font-mono">
                E₀ = {result.generatorPeakEmfVolts.toFixed(2)} V
              </div>
              <div className="text-[11px] text-amber-800">
                E_rms = {result.generatorRmsEmfVolts.toFixed(2)} V
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AC Generator Waveform Chart */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-slate-900">
              Đồ thị Từ thông Φ(t) = BA·cos(ωt) và Suất điện động e(t) = NBAω·sin(ωt)
            </h4>
            <p className="text-xs text-slate-500">
              Minh họa độ lệch pha π/2: khi |Φ(t)| cực đại thì e(t) = 0; khi Φ(t) = 0 thì |e(t)| đạt cực đại E₀
            </p>
          </div>
          <div className="text-xs font-mono bg-slate-100 px-3 py-1.5 rounded-lg text-slate-800">
            ω = {result.generatorOmegaRadPerSec.toFixed(2)} rad/s | E₀ = NBAω ={' '}
            {result.generatorPeakEmfVolts.toFixed(2)} V
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={generatorChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="tMs"
                tick={{ fontSize: 11 }}
                label={{ value: 'Thời gian t (ms)', position: 'insideBottomRight', offset: -4, fontSize: 11 }}
              />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={0} stroke="#64748b" />
              <Line
                type="monotone"
                dataKey="fluxMilliWb"
                name="Từ thông 1 vòng Φ(t) (mWb)"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="emfVolts"
                name="Suất điện động e(t) (V)"
                stroke="#e11d48"
                strokeWidth={2.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Logged Data Table */}
      {loggedRows.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900">Bảng Ghi Số Liệu Thí Nghiệm (#31)</h4>
            <button
              onClick={() => setLoggedRows([])}
              className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa bảng
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3">Lần đo</th>
                  <th className="py-2 px-3">Chế độ khảo sát</th>
                  <th className="py-2 px-3">Số vòng N</th>
                  <th className="py-2 px-3">ΔΦ (mWb)</th>
                  <th className="py-2 px-3">e_c (V)</th>
                  <th className="py-2 px-3">i_c (mA)</th>
                  <th className="py-2 px-3">Quy tắc Lenz</th>
                </tr>
              </thead>
              <tbody>
                {loggedRows.map(row => (
                  <tr key={row.trial} className="border-b border-slate-100">
                    <td className="py-2 px-3 font-bold">{row.trial}</td>
                    <td className="py-2 px-3">{row.modeLabel}</td>
                    <td className="py-2 px-3 font-mono">{row.turnsN}</td>
                    <td className="py-2 px-3 font-mono">{row.deltaFluxMilliWb}</td>
                    <td className="py-2 px-3 font-mono font-bold text-violet-700">{row.emfVolts}</td>
                    <td className="py-2 px-3 font-mono text-emerald-700">{row.currentMilliAmps}</td>
                    <td className="py-2 px-3">{row.lenzRule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Self-Check Questions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-violet-600" />
          Câu hỏi Tự kiểm tra Kiến thức (#31 — Cảm ứng điện từ Faraday & Lenz)
        </h4>
        <div className="space-y-4">
          {quizItems.map((item, qIdx) => {
            const selected = quizAnswers[qIdx];
            const isAnswered = selected !== undefined;
            const isCorrect = selected === item.correctIndex;
            return (
              <div key={qIdx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-bold text-slate-900">{item.question}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.options.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      onClick={() => setQuizAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                      className={`text-left p-2.5 rounded-lg text-xs border transition-all ${
                        selected === oIdx
                          ? oIdx === item.correctIndex
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                            : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {isAnswered && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                      isCorrect ? 'bg-emerald-100/70 text-emerald-900' : 'bg-amber-100/70 text-amber-900'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>{item.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// 2. EXPERIMENT #32: ALTERNATING CURRENT & SERIES RLC CIRCUIT LAB
// ============================================================================
export const AlternatingCurrentRLCLab: React.FC = () => {
  const [rmsVoltageV, setRmsVoltageV] = useState<number>(200);
  const [frequencyHz, setFrequencyHz] = useState<number>(50);
  const [resistanceOhms, setResistanceOhms] = useState<number>(100);
  const [inductanceMilliH, setInductanceMilliH] = useState<number>(318.3); // ~ 1/π H -> Z_L ≈ 100 Ω at 50 Hz
  const [capacitanceMicroF, setCapacitanceMicroF] = useState<number>(15.9); // ~ 1/(2π*100) F -> Z_C ≈ 200 Ω at 50 Hz

  const [loggedRows, setLoggedRows] = useState<
    Array<{
      trial: number;
      fHz: number;
      zlOhms: number;
      zcOhms: number;
      zOhms: number;
      iRmsAmps: number;
      phiDeg: number;
      cosPhi: number;
      powerWatts: number;
    }>
  >([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const rlcState = useMemo(
    () =>
      calculateSeriesRLC({
        rmsVoltageV,
        frequencyHz,
        resistanceOhms,
        inductanceHenries: inductanceMilliH * 1e-3,
        capacitanceFarads: capacitanceMicroF * 1e-6,
      }),
    [rmsVoltageV, frequencyHz, resistanceOhms, inductanceMilliH, capacitanceMicroF]
  );

  // Instantaneous u(t) and i(t) over 2 periods
  const waveformChartData = useMemo(() => {
    const pts: Array<{ tMs: number; uVolts: number; iScaledAmps: number }> = [];
    const T = rlcState.periodSeconds;
    const steps = 64;
    for (let k = 0; k <= steps; k++) {
      const t = (k / steps) * (2 * T);
      const step = calculateSeriesRLC({
        rmsVoltageV,
        frequencyHz,
        resistanceOhms,
        inductanceHenries: inductanceMilliH * 1e-3,
        capacitanceFarads: capacitanceMicroF * 1e-6,
        timeSeconds: t,
      });
      pts.push({
        tMs: Number((t * 1000).toFixed(2)),
        uVolts: Number(step.instantaneousVoltageV.toFixed(1)),
        iScaledAmps: Number((step.instantaneousCurrentAmps * 50).toFixed(2)), // scaled x50 for dual-trace visibility
      });
    }
    return pts;
  }, [rmsVoltageV, frequencyHz, resistanceOhms, inductanceMilliH, capacitanceMicroF, rlcState.periodSeconds]);

  // Resonance curve I_rms(f) across frequency sweep
  const resonanceCurveData = useMemo(() => {
    const pts: Array<{ fHz: number; iRmsAmps: number; zOhms: number }> = [];
    const f0 = rlcState.resonantFrequencyHz;
    const fMin = Math.max(10, Math.round(f0 * 0.25));
    const fMax = Math.min(500, Math.round(f0 * 2.2));
    const steps = 50;
    for (let k = 0; k <= steps; k++) {
      const f = fMin + (k / steps) * (fMax - fMin);
      const step = calculateSeriesRLC({
        rmsVoltageV,
        frequencyHz: f,
        resistanceOhms,
        inductanceHenries: inductanceMilliH * 1e-3,
        capacitanceFarads: capacitanceMicroF * 1e-6,
      });
      pts.push({
        fHz: Number(f.toFixed(1)),
        iRmsAmps: Number(step.rmsCurrentAmps.toFixed(3)),
        zOhms: Number(step.impedanceOhms.toFixed(1)),
      });
    }
    return pts;
  }, [rmsVoltageV, resistanceOhms, inductanceMilliH, capacitanceMicroF, rlcState.resonantFrequencyHz]);

  const setToResonance = () => {
    setFrequencyHz(Number(rlcState.resonantFrequencyHz.toFixed(2)));
  };

  const handleLogRow = () => {
    setLoggedRows(prev => [
      ...prev,
      {
        trial: prev.length + 1,
        fHz: Number(rlcState.frequencyHz.toFixed(2)),
        zlOhms: Number(rlcState.inductiveReactanceOhms.toFixed(1)),
        zcOhms: Number(rlcState.capacitiveReactanceOhms.toFixed(1)),
        zOhms: Number(rlcState.impedanceOhms.toFixed(2)),
        iRmsAmps: Number(rlcState.rmsCurrentAmps.toFixed(3)),
        phiDeg: Number(rlcState.phaseDifferenceDeg.toFixed(1)),
        cosPhi: Number(rlcState.powerFactorCosPhi.toFixed(3)),
        powerWatts: Number(rlcState.activePowerWatts.toFixed(1)),
      },
    ]);
  };

  const quizItems = [
    {
      question:
        'Câu 1: Trong đoạn mạch xoay chiều RLC mắc nối tiếp, điều kiện để xảy ra hiện tượng cộng hưởng điện là gì và khi đó đại lượng nào đạt cực đại?',
      options: [
        'Z_L = Z_C (hay ω₀ = 1/√(LC)); khi đó tổng trở Z_min = R, cường độ hiệu dụng I_max = U/R và cosφ = 1.',
        'Z_L = R; khi đó điện áp hiệu dụng trên cuộn cảm bằng không.',
        'Z_C = R; khi đó hệ số công suất cosφ = 0.',
        'Z_L + Z_C = 0; khi đó tổng trở Z = 0 Ω và dòng điện tiến tới vô cùng.',
      ],
      correctIndex: 0,
      explanation:
        'Cộng hưởng điện xảy ra khi cảm kháng bằng dung kháng Z_L = Z_C ⇔ ω₀ = 1/√(LC). Khi đó Z = √(R² + 0) = R đạt cực tiểu, I_max = U/R, u và i cùng pha (φ = 0, cosφ = 1), công suất P_max = U²/R.',
    },
    {
      question:
        'Câu 2: Đặt điện áp xoay chiều có giá trị hiệu dụng U = 200 V vào hai đầu mạch RLC nối tiếp có R = 100 Ω, Z_L = 100 Ω, Z_C = 200 Ω. Tổng trở Z và độ lệch pha φ của điện áp so với dòng điện là:',
      options: [
        'Z = 400 Ω và φ = 0°',
        'Z = 100√2 Ω ≈ 141.4 Ω và φ = -45° (u trễ pha π/4 so với i)',
        'Z = 100√2 Ω ≈ 141.4 Ω và φ = +45° (u sớm pha π/4 so với i)',
        'Z = 200 Ω và φ = -60°',
      ],
      correctIndex: 1,
      explanation:
        'Ta có Z = √(R² + (Z_L - Z_C)²) = √(100² + (100 - 200)²) = 100√2 ≈ 141.42 Ω. Vì Z_L < Z_C nên mạch có tính dung kháng: tanφ = (100 - 200)/100 = -1 ⇒ φ = -45° (-π/4 rad).',
    },
    {
      question:
        'Câu 3: Công suất tiêu thụ trung bình (công suất tác dụng) P của đoạn mạch xoay chiều RLC nối tiếp có cuộn dây thuần cảm được tính bởi biểu thức nào?',
      options: [
        'P = U · I (bằng tích điện áp hiệu dụng và dòng điện hiệu dụng trong mọi trường hợp)',
        'P = U · I · cosφ = I² · R (chỉ tiêu thụ năng lượng trên điện trở thuần R)',
        'P = I² · (Z_L - Z_C)',
        'P = U₀ · I₀ · cosφ',
      ],
      correctIndex: 1,
      explanation:
        'Cuộn cảm thuần L và tụ điện lý tưởng C chỉ trao đổi năng lượng điện - từ với nguồn mà không tiêu hao năng lượng trung bình trong một chu kỳ; công suất tiêu thụ P = UIcosφ = I²R.',
    },
  ];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white p-4 rounded-2xl shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
            Mạch RLC Nối tiếp (#32)
          </span>
          <span className="text-xs font-mono text-slate-300">
            f₀ cộng hưởng = <strong className="text-emerald-400">{rlcState.resonantFrequencyHz.toFixed(2)} Hz</strong>
          </span>
          <button
            onClick={setToResonance}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold transition-all"
          >
            <Zap className="w-3.5 h-3.5" />
            Đặt Cộng hưởng (f = f₀ = {rlcState.resonantFrequencyHz.toFixed(1)} Hz)
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleLogRow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            Ghi số liệu
          </button>
          <button
            onClick={() => {
              setRmsVoltageV(200);
              setFrequencyHz(50);
              setResistanceOhms(100);
              setInductanceMilliH(318.3);
              setCapacitanceMicroF(15.9);
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* Main Grid: Left Fresnel Phasor & Schematic + Right Parameter Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-amber-600" />
                Sơ đồ Mạch RLC nối tiếp & Giản đồ Vectơ Pha Fresnel
              </h3>
              <p className="text-xs text-slate-500">
                U⃗ = U⃗_R + U⃗_L + U⃗_C | U = √(U_R² + (U_L - U_C)²) = {rlcState.rmsVoltageV.toFixed(1)} V
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                rlcState.circuitRegime === 'resonant'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                  : rlcState.circuitRegime === 'inductive'
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {rlcState.circuitRegime === 'resonant'
                ? 'CỘNG HƯỞNG ĐIỆN (Z_L ≈ Z_C, φ = 0°)'
                : rlcState.circuitRegime === 'inductive'
                  ? `CẢM KHÁNG (Z_L > Z_C, φ = +${rlcState.phaseDifferenceDeg.toFixed(1)}°)`
                  : `DUNG KHÁNG (Z_C > Z_L, φ = ${rlcState.phaseDifferenceDeg.toFixed(1)}°)`}
            </span>
          </div>

          <svg
            viewBox="0 0 640 295"
            className="w-full h-auto rounded-xl bg-slate-950 border border-slate-800"
          >
            {/* Left half: Series RLC Schematic */}
            <g transform="translate(20, 30)">
              <text x={135} y={0} fill="#94a3b8" fontSize="11" fontWeight="700" textAnchor="middle">
                SƠ ĐỒ MẠCH ĐIỆN XOAY CHIỀU R – L – C NỐI TIẾP
              </text>
              {/* Top wire with R, L, C */}
              <line x1={20} y1={55} x2={55} y2={55} stroke="#cbd5e1" strokeWidth={2.5} />
              {/* Resistor R */}
              <rect
                x={55}
                y={41}
                width={52}
                height={28}
                rx={4}
                fill="#1e293b"
                stroke="#10b981"
                strokeWidth={2.5}
              />
              <text x={81} y={59} fill="#10b981" fontSize="12" fontWeight="800" textAnchor="middle">
                R
              </text>
              <text x={81} y={32} fill="#10b981" fontSize="10" fontWeight="700" textAnchor="middle">
                U_R={rlcState.rmsVoltageResistorV.toFixed(1)}V
              </text>

              <line x1={107} y1={55} x2={132} y2={55} stroke="#cbd5e1" strokeWidth={2.5} />
              {/* Inductor L */}
              <path
                d="M 132 55 Q 140 32 148 55 Q 156 32 164 55 Q 172 32 180 55 Q 188 32 196 55"
                fill="none"
                stroke="#38bdf8"
                strokeWidth={2.5}
              />
              <text x={164} y={76} fill="#38bdf8" fontSize="12" fontWeight="800" textAnchor="middle">
                L
              </text>
              <text x={164} y={30} fill="#38bdf8" fontSize="10" fontWeight="700" textAnchor="middle">
                U_L={rlcState.rmsVoltageInductorV.toFixed(1)}V
              </text>

              <line x1={196} y1={55} x2={225} y2={55} stroke="#cbd5e1" strokeWidth={2.5} />
              {/* Capacitor C */}
              <line x1={225} y1={37} x2={225} y2={73} stroke="#f59e0b" strokeWidth={3} />
              <line x1={237} y1={37} x2={237} y2={73} stroke="#f59e0b" strokeWidth={3} />
              <text x={231} y={90} fill="#f59e0b" fontSize="12" fontWeight="800" textAnchor="middle">
                C
              </text>
              <text x={231} y={30} fill="#f59e0b" fontSize="10" fontWeight="700" textAnchor="middle">
                U_C={rlcState.rmsVoltageCapacitorV.toFixed(1)}V
              </text>

              <line x1={237} y1={55} x2={265} y2={55} stroke="#cbd5e1" strokeWidth={2.5} />
              <line x1={265} y1={55} x2={265} y2={175} stroke="#cbd5e1" strokeWidth={2.5} />
              <line x1={20} y1={55} x2={20} y2={175} stroke="#cbd5e1" strokeWidth={2.5} />
              <line x1={20} y1={175} x2={118} y2={175} stroke="#cbd5e1" strokeWidth={2.5} />
              <line x1={168} y1={175} x2={265} y2={175} stroke="#cbd5e1" strokeWidth={2.5} />

              {/* AC Source */}
              <circle cx={143} cy={175} r={24} fill="#0f172a" stroke="#a855f7" strokeWidth={2.5} />
              <path
                d="M 131 175 Q 137 163 143 175 Q 149 187 155 175"
                fill="none"
                stroke="#c084fc"
                strokeWidth={2.5}
              />
              <text x={143} y={215} fill="#e2e8f0" fontSize="11" fontWeight="700" textAnchor="middle">
                u(t) = {rlcState.peakVoltageV.toFixed(0)}·cos(2π·{rlcState.frequencyHz.toFixed(1)}t) V
              </text>
              <text x={143} y={232} fill="#38bdf8" fontSize="11" fontWeight="700" textAnchor="middle">
                I_rms = {rlcState.rmsCurrentAmps.toFixed(3)} A (I₀ = {rlcState.peakCurrentAmps.toFixed(2)} A)
              </text>
            </g>

            {/* Right half: Fresnel Phasor Diagram */}
            {(() => {
              const cx = 465;
              const cy = 148;
              const maxV = Math.max(
                rlcState.rmsVoltageV,
                rlcState.rmsVoltageResistorV,
                rlcState.rmsVoltageInductorV,
                rlcState.rmsVoltageCapacitorV,
                1
              );
              const scale = 82 / maxV;
              const urPx = rlcState.rmsVoltageResistorV * scale;
              const ulPx = rlcState.rmsVoltageInductorV * scale;
              const ucPx = rlcState.rmsVoltageCapacitorV * scale;
              const uNetY = (rlcState.rmsVoltageInductorV - rlcState.rmsVoltageCapacitorV) * scale;
              return (
                <g>
                  <text x={cx} y={24} fill="#94a3b8" fontSize="11" fontWeight="700" textAnchor="middle">
                    GIẢN ĐỒ VECTƠ PHA FRESNEL
                  </text>
                  <circle cx={cx} cy={cy} r={92} fill="none" stroke="#1e293b" strokeDasharray="4 4" />
                  <line x1={cx - 100} y1={cy} x2={cx + 110} y2={cy} stroke="#334155" />
                  <line x1={cx} y1={cy - 100} x2={cx} y2={cy + 100} stroke="#334155" />

                  {/* Reference Current axis I */}
                  <SvgArrow
                    x1={cx}
                    y1={cy}
                    x2={cx + 98}
                    y2={cy}
                    color="#94a3b8"
                    label="I⃗"
                    strokeWidth={1.5}
                    dashed
                  />
                  {/* U_R along I */}
                  <SvgArrow
                    x1={cx}
                    y1={cy}
                    x2={cx + urPx}
                    y2={cy}
                    color="#10b981"
                    label="U⃗_R"
                    strokeWidth={3}
                  />
                  {/* U_L upward (-y in SVG) */}
                  <SvgArrow
                    x1={cx}
                    y1={cy}
                    x2={cx}
                    y2={cy - ulPx}
                    color="#38bdf8"
                    label="U⃗_L"
                    strokeWidth={2.5}
                  />
                  {/* U_C downward (+y in SVG) */}
                  <SvgArrow
                    x1={cx}
                    y1={cy}
                    x2={cx}
                    y2={cy + ucPx}
                    color="#f59e0b"
                    label="U⃗_C"
                    strokeWidth={2.5}
                  />
                  {/* Parallelogram dashed lines & Total U */}
                  <line
                    x1={cx + urPx}
                    y1={cy}
                    x2={cx + urPx}
                    y2={cy - uNetY}
                    stroke="#64748b"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={cx}
                    y1={cy - uNetY}
                    x2={cx + urPx}
                    y2={cy - uNetY}
                    stroke="#64748b"
                    strokeDasharray="3 3"
                  />
                  <SvgArrow
                    x1={cx}
                    y1={cy}
                    x2={cx + urPx}
                    y2={cy - uNetY}
                    color="#f43f5e"
                    label="U⃗"
                    strokeWidth={3.2}
                  />
                  <text x={cx} y={266} fill="#cbd5e1" fontSize="11" fontWeight="700" textAnchor="middle">
                    Độ lệch pha φ = φ_u - φ_i = {rlcState.phaseDifferenceDeg.toFixed(1)}° | cosφ ={' '}
                    {rlcState.powerFactorCosPhi.toFixed(3)}
                  </text>
                </g>
              );
            })()}
          </svg>

          {/* Summary Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Cảm kháng Z_L = ωL</div>
              <div className="text-sm font-bold font-mono text-sky-700">
                {rlcState.inductiveReactanceOhms.toFixed(1)} Ω
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Dung kháng Z_C = 1/(ωC)</div>
              <div className="text-sm font-bold font-mono text-amber-700">
                {rlcState.capacitiveReactanceOhms.toFixed(1)} Ω
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Tổng trở Z</div>
              <div className="text-sm font-bold font-mono text-slate-900">
                {rlcState.impedanceOhms.toFixed(2)} Ω
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-700">Công suất P = UIcosφ</div>
              <div className="text-sm font-bold font-mono text-emerald-900">
                {rlcState.activePowerWatts.toFixed(1)} W (S={rlcState.apparentPowerVA.toFixed(0)} VA)
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Sliders */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-600" />
            Điều chỉnh Thông số Nguồn AC & Phần tử R, L, C
          </h3>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện áp hiệu dụng U (V) [U₀ = {rlcState.peakVoltageV.toFixed(1)} V]</span>
                <span className="font-mono text-amber-700 font-bold">{rmsVoltageV} V</span>
              </div>
              <input
                type="range"
                min={20}
                max={240}
                step={10}
                value={rmsVoltageV}
                onChange={e => setRmsVoltageV(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Tần số dòng điện xoay chiều f (Hz)</span>
                <span className="font-mono text-indigo-700 font-bold">{frequencyHz.toFixed(1)} Hz</span>
              </div>
              <input
                type="range"
                min={20}
                max={150}
                step={0.5}
                value={frequencyHz}
                onChange={e => setFrequencyHz(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện trở thuần R (Ω)</span>
                <span className="font-mono text-emerald-700 font-bold">{resistanceOhms} Ω</span>
              </div>
              <input
                type="range"
                min={20}
                max={300}
                step={10}
                value={resistanceOhms}
                onChange={e => setResistanceOhms(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Độ tự cảm L (mH)</span>
                <span className="font-mono text-sky-700 font-bold">{inductanceMilliH.toFixed(1)} mH</span>
              </div>
              <input
                type="range"
                min={50}
                max={800}
                step={5}
                value={inductanceMilliH}
                onChange={e => setInductanceMilliH(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện dung tụ điện C (μF)</span>
                <span className="font-mono text-amber-700 font-bold">{capacitanceMicroF.toFixed(1)} μF</span>
              </div>
              <input
                type="range"
                min={5}
                max={80}
                step={0.5}
                value={capacitanceMicroF}
                onChange={e => setCapacitanceMicroF(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 space-y-1.5">
            <div className="font-bold text-amber-900">So sánh Trạng thái hiện tại & Đỉnh Cộng hưởng:</div>
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div>I hiện tại = {rlcState.rmsCurrentAmps.toFixed(3)} A</div>
              <div>I_max (cộng hưởng) = {rlcState.maxResonantRmsCurrentAmps.toFixed(3)} A</div>
              <div>P hiện tại = {rlcState.activePowerWatts.toFixed(1)} W</div>
              <div>P_max (cộng hưởng) = {rlcState.maxResonantActivePowerWatts.toFixed(1)} W</div>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Charts: Instantaneous Waveforms + Resonance Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-2">
          <h4 className="text-sm font-bold text-slate-900">
            Dao động ký: Điện áp tức thời u(t) và Dòng điện i(t)
          </h4>
          <p className="text-xs text-slate-500">
            Quan sát độ lệch pha φ = {rlcState.phaseDifferenceDeg.toFixed(1)}° giữa u(t) và i(t)
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={waveformChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="tMs" tick={{ fontSize: 11 }} label={{ value: 't (ms)', position: 'insideBottomRight', offset: -4, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine y={0} stroke="#64748b" />
                <Line type="monotone" dataKey="uVolts" name="Điện áp u(t) (V)" stroke="#e11d48" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="iScaledAmps" name="Dòng điện i(t) × 50 (A)" stroke="#0284c7" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-2">
          <h4 className="text-sm font-bold text-slate-900">
            Đường cong Cộng hưởng Điện I_rms(f) theo Tần số
          </h4>
          <p className="text-xs text-slate-500">
            Đỉnh cộng hưởng tại f₀ = {rlcState.resonantFrequencyHz.toFixed(2)} Hz (I_max ={' '}
            {rlcState.maxResonantRmsCurrentAmps.toFixed(2)} A)
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={resonanceCurveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="fHz"
                  type="number"
                  domain={['dataMin', 'dataMax']}
                  tick={{ fontSize: 11 }}
                  label={{ value: 'f (Hz)', position: 'insideBottomRight', offset: -4, fontSize: 11 }}
                />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine
                  x={Number(rlcState.resonantFrequencyHz.toFixed(1))}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  label={{ value: 'f₀', fill: '#059669', fontSize: 11 }}
                />
                <ReferenceDot
                  x={Number(rlcState.frequencyHz.toFixed(1))}
                  y={Number(rlcState.rmsCurrentAmps.toFixed(3))}
                  r={5}
                  fill="#e11d48"
                  stroke="#fff"
                />
                <Line
                  type="monotone"
                  dataKey="iRmsAmps"
                  name="Cường độ hiệu dụng I(f) (A)"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Logged Data Table */}
      {loggedRows.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900">Bảng Ghi Số Liệu Mạch RLC (#32)</h4>
            <button
              onClick={() => setLoggedRows([])}
              className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Xóa bảng
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <th className="py-2 px-3">Lần</th>
                  <th className="py-2 px-3">f (Hz)</th>
                  <th className="py-2 px-3">Z_L (Ω)</th>
                  <th className="py-2 px-3">Z_C (Ω)</th>
                  <th className="py-2 px-3">Z (Ω)</th>
                  <th className="py-2 px-3">I (A)</th>
                  <th className="py-2 px-3">φ (°)</th>
                  <th className="py-2 px-3">cosφ</th>
                  <th className="py-2 px-3">P (W)</th>
                </tr>
              </thead>
              <tbody>
                {loggedRows.map(row => (
                  <tr key={row.trial} className="border-b border-slate-100 font-mono">
                    <td className="py-2 px-3 font-bold">{row.trial}</td>
                    <td className="py-2 px-3">{row.fHz}</td>
                    <td className="py-2 px-3">{row.zlOhms}</td>
                    <td className="py-2 px-3">{row.zcOhms}</td>
                    <td className="py-2 px-3 font-bold">{row.zOhms}</td>
                    <td className="py-2 px-3 text-indigo-700 font-bold">{row.iRmsAmps}</td>
                    <td className="py-2 px-3">{row.phiDeg}°</td>
                    <td className="py-2 px-3">{row.cosPhi}</td>
                    <td className="py-2 px-3 text-emerald-700 font-bold">{row.powerWatts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Self-Check Quiz */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-amber-600" />
          Câu hỏi Tự kiểm tra Kiến thức (#32 — Dòng điện xoay chiều & Mạch RLC)
        </h4>
        <div className="space-y-4">
          {quizItems.map((item, qIdx) => {
            const selected = quizAnswers[qIdx];
            const isAnswered = selected !== undefined;
            const isCorrect = selected === item.correctIndex;
            return (
              <div key={qIdx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-bold text-slate-900">{item.question}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.options.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      onClick={() => setQuizAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                      className={`text-left p-2.5 rounded-lg text-xs border transition-all ${
                        selected === oIdx
                          ? oIdx === item.correctIndex
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                            : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {isAnswered && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                      isCorrect ? 'bg-emerald-100/70 text-emerald-900' : 'bg-amber-100/70 text-amber-900'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>{item.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// 3. EXPERIMENT #33: NUCLEAR STRUCTURE, BINDING ENERGY & RADIOACTIVE DECAY LAB
// ============================================================================
export const NuclearDecayLab: React.FC = () => {
  const [presetId, setPresetId] = useState<Exclude<NuclidePresetId, 'custom'>>('Po-210');
  const [overrideDecayMode, setOverrideDecayMode] = useState<NuclearDecayMode | 'preset_default'>(
    'preset_default'
  );
  const [elapsedHalfLives, setElapsedHalfLives] = useState<number>(1.0); // t / T_1/2 in [0..5]
  const [initialMassGrams, setInitialMassGrams] = useState<number>(100);
  const [ensembleSizeM, setEnsembleSizeM] = useState<number>(400);
  const [randomSeed, setRandomSeed] = useState<number>(137);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const presetSpec = NUCLIDE_PRESETS[presetId];
  const elapsedTime =
    Number.isFinite(presetSpec.halfLifeValue) && presetSpec.halfLifeValue > 0
      ? elapsedHalfLives * presetSpec.halfLifeValue
      : 0;

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setElapsedHalfLives(prev => {
        if (prev >= 5.0) {
          setIsPlaying(false);
          return 5.0;
        }
        return Number((prev + 0.1).toFixed(2));
      });
    }, 180);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const nucState = useMemo(
    () =>
      calculateNuclearDecay({
        presetId,
        decayMode: overrideDecayMode === 'preset_default' ? undefined : overrideDecayMode,
        elapsedTime,
        initialMassGrams,
        initialNucleiCount: 1e15,
        statisticalEnsembleSize: ensembleSizeM,
        randomSeed,
      }),
    [presetId, overrideDecayMode, elapsedTime, initialMassGrams, ensembleSizeM, randomSeed]
  );

  // Decay Curve across 0..5 half-lives
  const decayChartData = useMemo(() => {
    const pts: Array<{
      kHalfLives: number;
      expectedPercent: number;
      statisticalPercent: number;
      decayedPercent: number;
    }> = [];
    for (let i = 0; i <= 25; i++) {
      const k = i * 0.2;
      const tVal = Number.isFinite(presetSpec.halfLifeValue) ? k * presetSpec.halfLifeValue : 0;
      const step = calculateNuclearDecay({
        presetId,
        elapsedTime: tVal,
        initialMassGrams,
        statisticalEnsembleSize: ensembleSizeM,
        randomSeed: randomSeed + i * 7,
      });
      pts.push({
        kHalfLives: Number(k.toFixed(1)),
        expectedPercent: Number((step.remainingFraction * 100).toFixed(2)),
        statisticalPercent: Number(
          ((step.statisticalRealizedRemaining / step.statisticalEnsembleSize) * 100).toFixed(2)
        ),
        decayedPercent: Number((step.decayedFraction * 100).toFixed(2)),
      });
    }
    return pts;
  }, [presetId, presetSpec.halfLifeValue, initialMassGrams, ensembleSizeM, randomSeed]);

  const quizItems = [
    {
      question:
        'Câu 1: Hạt nhân Polonium ²¹⁰₈₄Po phóng xạ hạt α (⁴₂He) tạo thành hạt nhân chì bền. Theo định luật bảo toàn số khối A và điện tích Z, hạt nhân con tạo thành có cấu tạo là:',
      options: [
        '²⁰⁶₈₂Pb (82 proton và 124 neutron)',
        '²⁰⁸₈₂Pb (82 proton và 126 neutron)',
        '²¹⁰₈₅At (85 proton và 125 neutron)',
        '²⁰⁶₈₀Hg (80 proton và 126 neutron)',
      ],
      correctIndex: 0,
      explanation:
        'Phân rã α giảm số khối 4 đơn vị (A\' = 210 - 4 = 206) và giảm nguyên tử số 2 đơn vị (Z\' = 84 - 2 = 82). Hạt nhân chì ²⁰⁶₈₂Pb có Z\' = 82 proton và N\' = 206 - 82 = 124 neutron.',
    },
    {
      question:
        'Câu 2: Đại lượng nào đặc trưng cho mức độ bền vững của một hạt nhân nguyên tử?',
      options: [
        'Số khối A càng lớn thì hạt nhân càng bền vững.',
        'Năng lượng liên kết riêng ε = W_lk / A (năng lượng liên kết tính trên một nucleon) càng lớn thì hạt nhân càng bền vững.',
        'Tổng năng lượng liên kết W_lk càng lớn thì hạt nhân càng bền vững.',
        'Chu kỳ bán rã T₁/₂ càng ngắn thì hạt nhân càng bền vững.',
      ],
      correctIndex: 1,
      explanation:
        'Mức độ bền vững của hạt nhân phụ thuộc vào năng lượng liên kết riêng W_lk/A (MeV/nucleon). Các hạt nhân trung bình cỡ ⁵⁶₂₆Fe có W_lk/A lớn nhất (~8.79 MeV/nucleon) nên bền vững nhất.',
    },
    {
      question:
        'Câu 3: Sau thời gian t = 3T₁/₂ (3 chu kỳ bán rã), tỉ lệ phần trăm số hạt nhân phóng xạ còn lại chưa phân rã N(t)/N₀ là bao nhiêu?',
      options: ['33.33%', '25.00%', '12.50% (tức 1/8 số hạt ban đầu)', '6.25% (tức 1/16 số hạt ban đầu)'],
      correctIndex: 2,
      explanation:
        'Theo định luật phóng xạ: N(t)/N₀ = 2^(-t/T₁/₂) = 2⁻³ = 1/8 = 12.50%. Khi đó 87.50% số hạt nhân ban đầu đã phân rã thành hạt nhân con.',
    },
  ];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Radiation Safety & Educational Disclaimer Banner */}
      <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
        <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-bold text-amber-900">
            Lưu ý An toàn Bức xạ & Mô hình Giáo dục Vật lý Hạt nhân (GDPT 2018):
          </div>
          <p className="leading-relaxed">
            Mô phỏng này chỉ trình bày lý thuyết cấu trúc hạt nhân, năng lượng liên kết riêng và quy luật
            thống kê chu kỳ bán rã trong chương trình Vật lý 12. Trong thực tế, nguồn phóng xạ phải tuân thủ
            nghiêm ngặt 3 nguyên tắc an toàn bức xạ (ALARA): giảm thời gian tiếp xúc, tăng khoảng cách và sử
            dụng tấm chắn thích hợp (chì, bê tông).
          </p>
        </div>
      </div>

      {/* Top Nuclide Preset Bar */}
      <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
            Chọn Đồng vị Hạt nhân Khảo sát (#33):
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying(p => !p)}
              disabled={nucState.decayMode === 'stable'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-bold"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Tạm dừng' : 'Chạy phân rã'}
            </button>
            <button
              onClick={() => setRandomSeed(s => s + 29)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Mẫu thống kê mới
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setOverrideDecayMode('preset_default');
                setElapsedHalfLives(1.0);
                setInitialMassGrams(100);
                setEnsembleSizeM(400);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(NUCLIDE_PRESETS) as Array<Exclude<NuclidePresetId, 'custom'>>).map(id => {
            const spec = NUCLIDE_PRESETS[id];
            return (
              <button
                key={id}
                onClick={() => {
                  setIsPlaying(false);
                  setPresetId(id);
                  setOverrideDecayMode('preset_default');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  presetId === id
                    ? 'bg-rose-600 text-white shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {spec.symbol} ({id})
              </button>
            );
          })}
        </div>

        {/* Decay Mode Conservation Inspector */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800">
          <span className="text-[11px] font-semibold text-slate-400 mr-1">
            Kiểm chứng Bảo toàn A & Z theo Cơ chế Phân rã:
          </span>
          {(
            [
              { id: 'preset_default', label: `Mặc định đồng vị (${presetSpec.decayMode})` },
              { id: 'alpha', label: 'Phân rã α (⁴₂He)' },
              { id: 'beta_minus', label: 'Phân rã β⁻ (⁰₋₁e)' },
              { id: 'beta_plus', label: 'Phân rã β⁺ (⁰₊₁e)' },
              { id: 'electron_capture', label: 'Bắt electron (EC)' },
              { id: 'gamma', label: 'Phát tia γ (⁰₀γ)' },
            ] as const
          ).map(m => (
            <button
              key={m.id}
              onClick={() => setOverrideDecayMode(m.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                overrideDecayMode === m.id
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Nuclear Composition, Conservation Equation & Lattice Visualizer */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Atom className="w-4 h-4 text-rose-600" />
                {presetSpec.nameVi}
              </h3>
              <p className="text-xs text-slate-500">{presetSpec.applicationVi}</p>
            </div>
            <span className="px-3 py-1 rounded-lg bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800 font-mono">
              {nucState.decayEquationText}
            </span>
          </div>

          {/* Conservation Verification Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs flex items-center justify-between">
              <div>
                <div className="font-bold text-emerald-900">Bảo toàn Số khối (Số nucleon A)</div>
                <div className="font-mono text-emerald-800">
                  A_mẹ ({nucState.massNumberA}) = A_con ({nucState.daughterMassNumberA}) + A_hạt (
                  {nucState.emittedParticleA})
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs flex items-center justify-between">
              <div>
                <div className="font-bold text-emerald-900">Bảo toàn Điện tích (Nguyên tử số Z)</div>
                <div className="font-mono text-emerald-800">
                  Z_mẹ ({nucState.atomicNumberZ}) = Z_con ({nucState.daughterAtomicNumberZ}) + Z_hạt (
                  {nucState.emittedParticleZ})
                </div>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            </div>
          </div>

          {/* 10x10 Visual Ensemble Lattice of Undecayed vs Decayed Nuclei */}
          <div className="p-4 rounded-xl bg-slate-950 text-white space-y-3">
            <div className="flex flex-wrap items-center justify-between text-xs">
              <span className="font-bold text-slate-200">
                Mô phỏng Lưới Hạt nhân tại t = {elapsedHalfLives.toFixed(2)} T₁/₂:
              </span>
              <div className="flex items-center gap-4 text-[11px]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                  Hạt nhân mẹ chưa phân rã ({nucState.statisticalRealizedRemaining}/
                  {nucState.statisticalEnsembleSize})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                  Hạt nhân con đã phân rã (
                  {nucState.statisticalEnsembleSize - nucState.statisticalRealizedRemaining})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-20 gap-1.5 py-1">
              {Array.from({ length: 100 }).map((_, idx) => {
                const thresholdCount = Math.round(
                  (nucState.statisticalRealizedRemaining / nucState.statisticalEnsembleSize) * 100
                );
                const isAlive = idx < thresholdCount;
                return (
                  <div
                    key={idx}
                    className={`h-3 rounded-full transition-colors ${
                      isAlive ? 'bg-rose-500 shadow-sm shadow-rose-500/40' : 'bg-sky-500/35'
                    }`}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-300 pt-1 border-t border-slate-800">
              <span>
                Kỳ vọng hàm mũ lý thuyết: N(t)/N₀ = 2^(-{elapsedHalfLives.toFixed(2)}) ={' '}
                <strong className="text-emerald-400">
                  {(nucState.remainingFraction * 100).toFixed(2)}%
                </strong>{' '}
                ({nucState.statisticalExpectedRemaining.toFixed(1)} hạt)
              </span>
              <span>
                Thực nghiệm ngẫu nhiên (M={nucState.statisticalEnsembleSize}):{' '}
                <strong className="text-amber-300">
                  {(
                    (nucState.statisticalRealizedRemaining / nucState.statisticalEnsembleSize) *
                    100
                  ).toFixed(2)}
                  %
                </strong>{' '}
                (Lệch thống kê: {nucState.statisticalRelativeDeviationPercent.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Mass Defect, Binding Energy & Decay Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-rose-600" />
            Độ hụt khối Δm, Năng lượng liên kết & Thời gian phân rã
          </h3>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="font-bold text-slate-800">
              1. Cấu tạo Hạt nhân & Năng lượng liên kết ({presetSpec.symbol}):
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono text-center">
              <div className="bg-white p-2 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500">Số proton Z</div>
                <div className="text-sm font-bold text-rose-600">{nucState.atomicNumberZ}</div>
              </div>
              <div className="bg-white p-2 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500">Số neutron N=A-Z</div>
                <div className="text-sm font-bold text-indigo-600">{nucState.neutronNumberN}</div>
              </div>
              <div className="bg-white p-2 rounded-lg border border-slate-200">
                <div className="text-[10px] text-slate-500">Số khối A</div>
                <div className="text-sm font-bold text-slate-900">{nucState.massNumberA}</div>
              </div>
            </div>
            <div className="space-y-1 pt-1 font-mono text-[11px] text-slate-700">
              <div className="flex justify-between">
                <span>Tổng khối lượng nucleon (Z·m_p + N·m_n):</span>
                <strong>{nucState.constituentNucleonsMassAmu.toFixed(5)} amu</strong>
              </div>
              <div className="flex justify-between">
                <span>Khối lượng hạt nhân m_X:</span>
                <strong>{nucState.nuclearMassAmu.toFixed(5)} amu</strong>
              </div>
              <div className="flex justify-between text-rose-700">
                <span>Độ hụt khối Δm:</span>
                <strong>{nucState.massDefectAmu.toFixed(5)} amu</strong>
              </div>
              <div className="flex justify-between text-indigo-700">
                <span>Năng lượng liên kết W_lk = Δm·931.5:</span>
                <strong>{nucState.bindingEnergyMeV.toFixed(2)} MeV</strong>
              </div>
              <div className="flex justify-between text-emerald-700 text-xs pt-0.5 border-t border-slate-200">
                <span>Năng lượng liên kết riêng W_lk / A:</span>
                <strong>{nucState.bindingEnergyPerNucleonMeV.toFixed(3)} MeV/nucleon</strong>
              </div>
            </div>
            <div className="text-[10px] text-slate-500 leading-relaxed pt-1 border-t border-slate-200/80">
              {nucState.massConventionNoteVi}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Thời gian phân rã t / T₁/₂ (số chu kỳ bán rã)</span>
                <span className="font-mono text-rose-700 font-bold">
                  t = {elapsedHalfLives.toFixed(2)} T₁/₂ (
                  {Number.isFinite(presetSpec.halfLifeValue)
                    ? `${elapsedTime.toFixed(1)} ${presetSpec.halfLifeUnit}`
                    : 'Bền'}
                  )
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={5.0}
                step={0.1}
                disabled={nucState.decayMode === 'stable'}
                value={elapsedHalfLives}
                onChange={e => setElapsedHalfLives(Number(e.target.value))}
                className="w-full accent-rose-600"
              />
              <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                {[0, 1, 2, 3, 4, 5].map(k => (
                  <button
                    key={k}
                    onClick={() => setElapsedHalfLives(k)}
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 font-mono"
                  >
                    {k}T
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Khối lượng mẫu m₀ (g)</span>
                  <span className="font-mono font-bold">{initialMassGrams} g</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={500}
                  step={10}
                  value={initialMassGrams}
                  onChange={e => setInitialMassGrams(Number(e.target.value))}
                  className="w-full accent-rose-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Cỡ mẫu thống kê M</span>
                  <span className="font-mono font-bold">{ensembleSizeM} hạt</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={2000}
                  step={50}
                  value={ensembleSizeM}
                  onChange={e => setEnsembleSizeM(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                <div className="text-[11px] text-rose-700">Khối lượng còn lại m(t)</div>
                <div className="text-sm font-bold font-mono text-rose-950">
                  {nucState.remainingMassGrams.toFixed(2)} g ({(nucState.remainingFraction * 100).toFixed(1)}%)
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                <div className="text-[11px] text-sky-700">Khối lượng đã phân rã Δm</div>
                <div className="text-sm font-bold font-mono text-sky-950">
                  {nucState.decayedMassGrams.toFixed(2)} g ({(nucState.decayedFraction * 100).toFixed(1)}%)
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Exponential vs Statistical Decay Curve */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-2">
        <h4 className="text-sm font-bold text-slate-900">
          Đồ thị Định luật Phóng xạ Hàm mũ N(t) = N₀·2^(-t/T₁/₂) so với Thống kê Ngẫu nhiên
        </h4>
        <p className="text-xs text-slate-500">
          Khi cỡ mẫu M càng lớn, đường thống kê ngẫu nhiên càng hội tụ sát vào đường cong hàm mũ tất định
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={decayChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="kHalfLives"
                tick={{ fontSize: 11 }}
                label={{ value: 'Số chu kỳ bán rã t / T₁/₂', position: 'insideBottomRight', offset: -4, fontSize: 11 }}
              />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="expectedPercent"
                name="Lý thuyết N(t)/N₀ = 2^(-t/T) (%)"
                stroke="#e11d48"
                strokeWidth={2.5}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="statisticalPercent"
                name={`Thống kê ngẫu nhiên (M=${ensembleSizeM} hạt) (%)`}
                stroke="#7c3aed"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
              <Line
                type="monotone"
                dataKey="decayedPercent"
                name="Tỉ lệ hạt đã phân rã ΔN(t)/N₀ (%)"
                stroke="#0284c7"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Self-Check Quiz */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-rose-600" />
          Câu hỏi Tự kiểm tra Kiến thức (#33 — Vật lý Hạt nhân & Phóng xạ)
        </h4>
        <div className="space-y-4">
          {quizItems.map((item, qIdx) => {
            const selected = quizAnswers[qIdx];
            const isAnswered = selected !== undefined;
            const isCorrect = selected === item.correctIndex;
            return (
              <div key={qIdx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-bold text-slate-900">{item.question}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.options.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      onClick={() => setQuizAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                      className={`text-left p-2.5 rounded-lg text-xs border transition-all ${
                        selected === oIdx
                          ? oIdx === item.correctIndex
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                            : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {isAnswered && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                      isCorrect ? 'bg-emerald-100/70 text-emerald-900' : 'bg-amber-100/70 text-amber-900'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>{item.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// 4. EXPERIMENT #34: PHOTOELECTRIC EFFECT & QUANTUM LIGHT LAB
// ============================================================================
export const PhotoelectricQuantumLab: React.FC = () => {
  const [cathodeId, setCathodeId] = useState<Exclude<PhotoelectricCathodeId, 'custom'>>('Na');
  const [wavelengthNm, setWavelengthNm] = useState<number>(400); // 400 nm violet light (> threshold for Na λ0 ≈ 500 nm)
  const [opticalPowerMw, setOpticalPowerMw] = useState<number>(20);
  const [anodeVoltageV, setAnodeVoltageV] = useState<number>(3.0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});

  const peState = useMemo(
    () =>
      calculatePhotoelectricEffect({
        cathodeId,
        wavelengthNm,
        opticalPowerMilliWatts: opticalPowerMw,
        appliedAnodeVoltageV: anodeVoltageV,
      }),
    [cathodeId, wavelengthNm, opticalPowerMw, anodeVoltageV]
  );

  // Volt-Ampere I(U_AK) Curve at current wavelength & intensity vs doubled intensity
  const ivCurveData = useMemo(() => {
    const pts: Array<{ uVolts: number; iCurrentUa: number; iDoubleIntensityUa: number }> = [];
    for (let u = -4.5; u <= 6.0; u += 0.25) {
      const c1 = calculatePhotoelectricEffect({
        cathodeId,
        wavelengthNm,
        opticalPowerMilliWatts: opticalPowerMw,
        appliedAnodeVoltageV: u,
      });
      const c2 = calculatePhotoelectricEffect({
        cathodeId,
        wavelengthNm,
        opticalPowerMilliWatts: opticalPowerMw * 2,
        appliedAnodeVoltageV: u,
      });
      pts.push({
        uVolts: Number(u.toFixed(2)),
        iCurrentUa: Number(c1.instantaneousPhotocurrentMicroAmps.toFixed(2)),
        iDoubleIntensityUa: Number(c2.instantaneousPhotocurrentMicroAmps.toFixed(2)),
      });
    }
    return pts;
  }, [cathodeId, wavelengthNm, opticalPowerMw]);

  // Einstein Linear K_max(f) graph
  const einsteinGraphData = useMemo(() => {
    const pts: Array<{ fTHz: number; kMaxEv: number }> = [];
    const f0THz = peState.thresholdFrequencyHz / 1e12;
    const fStart = Math.max(200, Math.round(f0THz * 0.6));
    const fEnd = Math.round(f0THz * 2.2);
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const fTHz = fStart + (i / steps) * (fEnd - fStart);
      const calc = calculatePhotoelectricEffect({
        cathodeId,
        frequencyHz: fTHz * 1e12,
        opticalPowerMilliWatts: opticalPowerMw,
      });
      pts.push({
        fTHz: Number(fTHz.toFixed(0)),
        kMaxEv: Number(calc.maxKineticEnergyEv.toFixed(3)),
      });
    }
    return pts;
  }, [cathodeId, opticalPowerMw, peState.thresholdFrequencyHz]);

  const beamColorHex =
    wavelengthNm < 380
      ? '#a855f7'
      : wavelengthNm < 450
        ? '#6366f1'
        : wavelengthNm < 495
          ? '#06b6d4'
          : wavelengthNm < 570
            ? '#10b981'
            : wavelengthNm < 620
              ? '#f59e0b'
              : '#ef4444';

  const quizItems = [
    {
      question:
        'Câu 1: Chiếu chùm sáng đơn sắc có tần số f nhỏ hơn tần số giới hạn quang điện f₀ (tức λ > λ₀) vào catốt của tế bào quang điện. Nếu ta tăng cường độ chùm sáng lên gấp 10 lần thì hiện tượng gì xảy ra?',
      options: [
        'Vẫn KHÔNG có quang electron nào bứt ra khỏi catốt và dòng quang điện bão hòa I_bh = 0 μA.',
        'Các electron tích lũy dần năng lượng sóng và bứt ra sau vài giây.',
        'Dòng quang điện bão hòa tăng lên gấp 10 lần.',
        'Động năng ban đầu cực đại của quang electron tăng gấp 10 lần.',
      ],
      correctIndex: 0,
      explanation:
        'Theo thuyết photon của Einstein, sự hấp thụ ánh sáng mang tính lượng tử (1 electron hấp thụ 1 photon mang năng lượng ε = hf). Khi f < f₀ ⇒ hf < W₀, mỗi photon riêng lẻ không đủ năng lượng thắng công thoát W₀ nên dù tăng cường độ sáng lớn đến đâu cũng không xảy ra quang điện.',
    },
    {
      question:
        'Câu 2: Khi hiện tượng quang điện ngoài đã xảy ra (f ≥ f₀), nếu giữ nguyên tần số ánh sáng f nhưng tăng cường độ chùm sáng kích thích lên gấp đôi thì:',
      options: [
        'Động năng cực đại K_max và hiệu điện thế hãm U_s tăng gấp đôi; dòng quang điện bão hòa I_bh không đổi.',
        'Động năng cực đại K_max và hiệu điện thế hãm U_s KHÔNG ĐỔI; còn cường độ dòng quang điện bão hòa I_bh tăng gấp đôi.',
        'Cả K_max, U_s và I_bh đều tăng gấp đôi.',
        'Giới hạn quang điện λ₀ của kim loại giảm đi một nửa.',
      ],
      correctIndex: 1,
      explanation:
        'Theo phương trình Einstein K_max = eU_s = hf - W₀, động năng cực đại K_max và thế hãm U_s chỉ phụ thuộc vào tần số f và bản chất kim loại (W₀), độc lập với cường độ sáng. Tăng cường độ sáng gấp đôi làm số photon tới catốt mỗi giây tăng gấp đôi nên dòng quang điện bão hòa I_bh tăng gấp đôi.',
    },
    {
      question:
        'Câu 3: Kim loại Natri (Na) có công thoát W₀ = 2.48 eV (λ₀ ≈ 500 nm). Chiếu vào Natri bức xạ tử ngoại có năng lượng photon ε = 3.10 eV (λ ≈ 400 nm). Động năng cực đại K_max của quang electron và hiệu điện thế hãm U_s là:',
      options: [
        'K_max = 0.62 eV và U_s = 0.62 V',
        'K_max = 5.58 eV và U_s = 5.58 V',
        'K_max = 2.48 eV và U_s = 3.10 V',
        'K_max = 0 eV (không xảy ra quang điện)',
      ],
      correctIndex: 0,
      explanation:
        'Ta có K_max = ε - W₀ = 3.10 - 2.48 = 0.62 eV. Hiệu điện thế hãm thỏa mãn e·U_s = K_max ⇒ U_s = 0.62 V.',
    },
  ];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Cathode Material Selector Bar */}
      <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-300">
            Chọn Kim loại làm Catốt Tế bào Quang điện (#34):
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                setWavelengthNm(Number(peState.thresholdWavelengthNm.toFixed(2)))
              }
              className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-xs font-bold"
            >
              Đặt đúng Ngưỡng λ₀ = {peState.thresholdWavelengthNm.toFixed(2)} nm (f = f₀)
            </button>
            {peState.isAboveThreshold && (
              <button
                onClick={() =>
                  setAnodeVoltageV(Number((-peState.stoppingPotentialVolts).toFixed(2)))
                }
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold"
              >
                Đặt Thế hãm U_AK = -U_s = -{peState.stoppingPotentialVolts.toFixed(2)} V
              </button>
            )}
            <button
              onClick={() => {
                setCathodeId('Na');
                setWavelengthNm(400);
                setOpticalPowerMw(20);
                setAnodeVoltageV(3.0);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            Object.keys(PHOTOELECTRIC_CATHODE_PRESETS) as Array<
              Exclude<PhotoelectricCathodeId, 'custom'>
            >
          ).map(id => {
            const spec = PHOTOELECTRIC_CATHODE_PRESETS[id];
            return (
              <button
                key={id}
                onClick={() => setCathodeId(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  cathodeId === id
                    ? 'bg-teal-600 text-white shadow'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {spec.symbol} (W₀ = {spec.workFunctionEv.toFixed(2)} eV)
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Vacuum Photocell Apparatus SVG */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sun className="w-4 h-4 text-teal-600" />
                Buồng Tế bào Quang điện Chân không ({peState.cathodeNameVi})
              </h3>
              <p className="text-xs text-slate-500">
                Giới hạn quang điện λ₀ = {peState.thresholdWavelengthNm.toFixed(1)} nm (f₀ ={' '}
                {(peState.thresholdFrequencyHz / 1e12).toFixed(0)} THz)
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-md text-xs font-bold ${
                !peState.isAboveThreshold
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : peState.isAtExactThreshold
                    ? 'bg-amber-50 text-amber-900 border border-amber-300'
                    : peState.isStoppedByRetardingPotential
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {!peState.isAboveThreshold
                ? 'KHÔNG QUANG ĐIỆN (f < f₀, λ > λ₀)'
                : peState.isAtExactThreshold
                  ? 'TẠI NGƯỠNG QUANG ĐIỆN (f = f₀, λ = λ₀: K_max = 0 eV, U_s = 0 V)'
                  : peState.isStoppedByRetardingPotential
                    ? 'BỊ HÃM BỞI ĐIỆN TRƯỜNG CẢN (U_AK ≤ -U_s)'
                    : 'ĐANG PHÁT XẠ QUANG ELECTRON (f > f₀, λ < λ₀)'}
            </span>
          </div>

          <svg
            viewBox="0 0 640 275"
            className="w-full h-auto rounded-xl bg-slate-950 border border-slate-800"
          >
            {/* Quartz Vacuum Tube */}
            <ellipse
              cx={310}
              cy={125}
              rx={175}
              ry={92}
              fill="#0f172a"
              stroke="#475569"
              strokeWidth={3}
            />
            {/* Cathode Plate C on Left */}
            <path
              d="M 195 62 Q 165 125 195 188"
              fill="none"
              stroke="#fbbf24"
              strokeWidth={8}
              strokeLinecap="round"
            />
            <text x={158} y={130} fill="#fbbf24" fontSize="13" fontWeight="800" textAnchor="end">
              Catốt C ({cathodeId})
            </text>

            {/* Anode Electrode A on Right */}
            <line
              x1={425}
              y1={80}
              x2={425}
              y2={170}
              stroke="#38bdf8"
              strokeWidth={7}
              strokeLinecap="round"
            />
            <text x={442} y={130} fill="#38bdf8" fontSize="13" fontWeight="800">
              Anốt A
            </text>

            {/* Incident Photon Rays from Top-Left */}
            {[0, 1, 2].map(i => (
              <g key={i}>
                <SvgArrow
                  x1={55 + i * 22}
                  y1={18 + i * 12}
                  x2={178}
                  y2={92 + i * 26}
                  color={beamColorHex}
                  strokeWidth={2.5}
                  dashed
                />
              </g>
            ))}
            <text x={85} y={24} fill={beamColorHex} fontSize="11" fontWeight="800">
              Photon λ = {wavelengthNm} nm (ε = {peState.photonEnergyEv.toFixed(2)} eV)
            </text>

            {/* Emitted Photoelectrons inside tube */}
            {peState.isAboveThreshold && opticalPowerMw > 0 ? (
              peState.isStoppedByRetardingPotential ? (
                /* Photoelectrons turn back before reaching Anode */
                <g>
                  {[95, 125, 155].map((y, idx) => (
                    <g key={idx}>
                      <path
                        d={`M 195 ${y} Q 315 ${y - 16} 210 ${y + 12}`}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                      <circle cx={265} cy={y - 6} r={5} fill="#fbbf24" />
                      <text x={265} y={y - 13} fill="#fbbf24" fontSize="9" textAnchor="middle">
                        e⁻
                      </text>
                    </g>
                  ))}
                  <text
                    x={310}
                    y={202}
                    fill="#fbbf24"
                    fontSize="11"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    Điện áp cản U_AK = {anodeVoltageV.toFixed(2)} V ≤ -U_s = -
                    {peState.stoppingPotentialVolts.toFixed(2)} V ⇒ I = 0 μA
                  </text>
                </g>
              ) : (
                /* Photoelectrons reach Anode */
                <g>
                  {[92, 115, 138, 160].map((y, idx) => (
                    <g key={idx}>
                      <SvgArrow
                        x1={198}
                        y1={y}
                        x2={416}
                        y2={y}
                        color="#34d399"
                        strokeWidth={2}
                      />
                      <circle cx={275 + idx * 28} cy={y} r={5.5} fill="#10b981" />
                      <text
                        x={275 + idx * 28}
                        y={y + 3}
                        fill="#fff"
                        fontSize="8"
                        fontWeight="800"
                        textAnchor="middle"
                      >
                        e⁻
                      </text>
                    </g>
                  ))}
                  <text
                    x={310}
                    y={202}
                    fill="#34d399"
                    fontSize="11"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    K_max = {peState.maxKineticEnergyEv.toFixed(2)} eV | v_max ={' '}
                    {(peState.maxPhotoelectronSpeedMps / 1e5).toFixed(2)} × 10⁵ m/s | I ={' '}
                    {peState.instantaneousPhotocurrentMicroAmps.toFixed(1)} μA
                  </text>
                </g>
              )
            ) : (
              <text
                x={310}
                y={130}
                fill="#f43f5e"
                fontSize="12"
                fontWeight="800"
                textAnchor="middle"
              >
                ε = {peState.photonEnergyEv.toFixed(2)} eV &lt; W₀ ={' '}
                {peState.workFunctionEv.toFixed(2)} eV ⇒ KHÔNG CÓ ELECTRON BỨT RA
              </text>
            )}

            {/* External Microammeter & Variable Voltage Source */}
            <text x={310} y={252} fill="#e2e8f0" fontSize="12" fontWeight="700" textAnchor="middle">
              U_AK = {anodeVoltageV.toFixed(2)} V | Thế hãm U_s ={' '}
              {peState.stoppingPotentialVolts.toFixed(2)} V | Dòng bão hòa I_bh ={' '}
              {peState.saturationCurrentMicroAmps.toFixed(1)} μA
            </text>
          </svg>

          {/* Key Quantum Distinction Box */}
          <div className="p-3.5 rounded-xl bg-teal-50/90 border border-teal-200 text-xs text-teal-950 space-y-1">
            <div className="font-bold text-teal-900">
              Sự khác biệt cốt lõi giữa Tần số f và Cường độ sáng P_opt trong Thuyết Photon:
            </div>
            <p>
              • <strong>Tần số f (hay bước sóng λ)</strong> quyết định năng lượng mỗi photon ε = hf, do đó
              quyết định <strong>động năng ban đầu cực đại K_max = hf - W₀</strong> và{' '}
              <strong>hiệu điện thế hãm U_s = K_max/e</strong>.
            </p>
            <p>
              • <strong>Cường độ chùm sáng P_opt</strong> quyết định số photon đập vào catốt mỗi giây, do đó
              chỉ làm tăng <strong>dòng quang điện bão hòa I_bh</strong> (khi và chỉ khi f ≥ f₀).
            </p>
          </div>
        </div>

        {/* Right 5 Cols: Sliders & Readout */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-teal-600" />
            Điều khiển Bước sóng λ, Cường độ sáng & Điện áp U_AK
          </h3>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Bước sóng ánh sáng kích thích λ (nm)</span>
                <span className="font-mono font-bold" style={{ color: beamColorHex }}>
                  {wavelengthNm.toFixed(1)} nm (f = {(peState.incidentFrequencyHz / 1e12).toFixed(1)} THz)
                </span>
              </div>
              <input
                type="range"
                min={180}
                max={750}
                step={1}
                value={wavelengthNm}
                onChange={e => setWavelengthNm(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-0.5">
                <span>Tử ngoại UV (180–380 nm)</span>
                <span>Khả kiến (380–750 nm)</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Công suất (Cường độ) chùm sáng P_opt (mW)</span>
                <span className="font-mono text-amber-700 font-bold">{opticalPowerMw} mW</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={opticalPowerMw}
                onChange={e => setOpticalPowerMw(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Hiệu điện thế Anốt – Catốt U_AK (V)</span>
                <span className="font-mono text-indigo-700 font-bold">{anodeVoltageV.toFixed(2)} V</span>
              </div>
              <input
                type="range"
                min={-4.5}
                max={6.0}
                step={0.05}
                value={anodeVoltageV}
                onChange={e => setAnodeVoltageV(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Năng lượng Photon ε = hc/λ</div>
              <div className="text-sm font-bold font-mono text-slate-900">
                {peState.photonEnergyEv.toFixed(3)} eV
              </div>
              <div className="text-[10px] text-slate-500 font-mono">
                {(peState.photonEnergyJoules * 1e19).toFixed(3)} × 10⁻¹⁹ J
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Công thoát kim loại W₀</div>
              <div className="text-sm font-bold font-mono text-slate-900">
                {peState.workFunctionEv.toFixed(2)} eV
              </div>
              <div className="text-[10px] text-slate-500 font-mono">
                λ₀ = {peState.thresholdWavelengthNm.toFixed(1)} nm
              </div>
            </div>
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200">
              <div className="text-[11px] text-teal-800">Động năng cực đại K_max & U_s</div>
              <div className="text-sm font-bold font-mono text-teal-950">
                K_max = {peState.maxKineticEnergyEv.toFixed(3)} eV
              </div>
              <div className="text-[10px] text-teal-700 font-mono">
                Hiệu điện thế hãm U_s = {peState.stoppingPotentialVolts.toFixed(3)} V
              </div>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
              <div className="text-[11px] text-indigo-800">Dòng quang điện I(U_AK) & I_bh</div>
              <div className="text-sm font-bold font-mono text-indigo-950">
                I = {peState.instantaneousPhotocurrentMicroAmps.toFixed(1)} μA
              </div>
              <div className="text-[10px] text-indigo-700 font-mono">
                I_bh = {peState.saturationCurrentMicroAmps.toFixed(1)} μA | λ_dB(e⁻) ={' '}
                {peState.photoelectronDeBroglieWavelengthNm.toFixed(2)} nm
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Charts: I(U_AK) Curve + Einstein Linear K_max(f) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-2">
          <h4 className="text-sm font-bold text-slate-900">
            Đặc tuyến Vôn – Ampe Tế bào Quang điện I(U_AK)
          </h4>
          <p className="text-xs text-slate-500">
            Cùng bước sóng λ = {wavelengthNm} nm: hai cường độ sáng P và 2P có CÙNG thế hãm -U_s = -
            {peState.stoppingPotentialVolts.toFixed(2)} V nhưng dòng bão hòa I_bh gấp đôi
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={ivCurveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="uVolts" tick={{ fontSize: 11 }} label={{ value: 'U_AK (V)', position: 'insideBottomRight', offset: -4, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit=" μA" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine x={0} stroke="#64748b" />
                <Line
                  type="monotone"
                  dataKey="iCurrentUa"
                  name={`I(U_AK) với P = ${opticalPowerMw} mW`}
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="iDoubleIntensityUa"
                  name={`I(U_AK) với 2P = ${opticalPowerMw * 2} mW`}
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-2">
          <h4 className="text-sm font-bold text-slate-900">
            Đồ thị Tuyến tính Einstein K_max(f) = h·f - W₀
          </h4>
          <p className="text-xs text-slate-500">
            Hệ số góc bằng hằng số Planck h; cắt trục hoành tại tần số ngưỡng f₀ ={' '}
            {(peState.thresholdFrequencyHz / 1e12).toFixed(0)} THz
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={einsteinGraphData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="fTHz" tick={{ fontSize: 11 }} label={{ value: 'f (THz)', position: 'insideBottomRight', offset: -4, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} unit=" eV" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine
                  x={Math.round(peState.thresholdFrequencyHz / 1e12)}
                  stroke="#e11d48"
                  strokeDasharray="4 4"
                  label={{ value: 'f₀', fill: '#e11d48', fontSize: 11 }}
                />
                <Line
                  type="monotone"
                  dataKey="kMaxEv"
                  name="Động năng cực đại K_max (eV)"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Self-Check Quiz */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-teal-600" />
          Câu hỏi Tự kiểm tra Kiến thức (#34 — Hiện tượng Quang điện & Lượng tử ánh sáng)
        </h4>
        <div className="space-y-4">
          {quizItems.map((item, qIdx) => {
            const selected = quizAnswers[qIdx];
            const isAnswered = selected !== undefined;
            const isCorrect = selected === item.correctIndex;
            return (
              <div key={qIdx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-bold text-slate-900">{item.question}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.options.map((opt, oIdx) => (
                    <button
                      key={oIdx}
                      onClick={() => setQuizAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                      className={`text-left p-2.5 rounded-lg text-xs border transition-all ${
                        selected === oIdx
                          ? oIdx === item.correctIndex
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                            : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {isAnswered && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
                      isCorrect ? 'bg-emerald-100/70 text-emerald-900' : 'bg-amber-100/70 text-amber-900'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>{item.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// MAIN ROUTER COMPONENT FOR GRADE 12 EXPANSION SIMULATIONS (#31–#34 & #42–#44)
// ============================================================================
export const Grade12ExpansionSimulations: React.FC<Grade12ExpansionSimProps> = ({
  experimentId,
}) => {
  const canonicalId = resolveCanonicalExperimentId(experimentId) ?? experimentId;
  switch (canonicalId) {
    case 'exp_planned_g12_faraday_induction':
      return <FaradayInductionLab />;
    case 'exp_planned_g12_ac_rlc_circuit':
      return <AlternatingCurrentRLCLab />;
    case 'exp_planned_g12_nuclear_decay':
      return <NuclearDecayLab />;
    case 'exp_planned_g12_photoelectric_quantum':
      return <PhotoelectricQuantumLab />;
    case 'exp_g12_first_law_thermodynamics':
      return <FirstLawThermodynamicsLab />;
    case 'exp_g12_magnetic_force_current_balance':
      return <MagneticForceCurrentBalanceLab />;
    case 'exp_g12_nuclear_fission_reactor':
      return <NuclearFissionReactorLab />;
    default:
      return <FaradayInductionLab />;
  }
};
