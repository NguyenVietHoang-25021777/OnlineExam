import React, { useState, useMemo, useEffect } from 'react';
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
} from 'recharts';
import {
  Play,
  Pause,
  RotateCcw,
  Flame,
  Magnet,
  Atom,
  HelpCircle,
  CheckCircle2,
  ShieldAlert,
  Plus,
  StepForward,
} from 'lucide-react';
import { DifficultyLevel } from './physicsCatalog';
import { MathRenderer } from '../common/MathRenderer';
import {
  calculateFirstLawThermodynamics,
  ThermodynamicProcessMode,
  IdealGasAtomicity,
  calculateMagneticForceOnConductor,
  ConductorCurrentDirection,
  UniformMagneticFieldDirection,
  calculateNuclearFissionReactor,
  REPRESENTATIVE_U235_FISSION_CHANNELS,
} from './physicsEngine';

const LatexText: React.FC<{ text: string }> = ({ text }) => (
  <MathRenderer content={text} />
);

export interface Grade12KNTTSimProps {
  difficulty?: DifficultyLevel;
}

// ============================================================================
// 1. EXPERIMENT #42 — THE FIRST LAW OF THERMODYNAMICS
//    Canonical ID: exp_g12_first_law_thermodynamics
//    KNTT Grade 12 Main Textbook — Chương I, Bài 2
// ============================================================================

interface ThermoTrialSnapshot {
  id: number;
  modeLabel: string;
  gasLabel: string;
  heatQJ: number;
  workByGasWJ: number;
  deltaUJ: number;
  initialTK: number;
  finalTK: number;
}

export const FirstLawThermodynamicsLab: React.FC<Grade12KNTTSimProps> = () => {
  const [processMode, setProcessMode] =
    useState<ThermodynamicProcessMode>('isobaric');
  const [gasType, setGasType] = useState<IdealGasAtomicity>('monatomic');
  const [moles, setMoles] = useState<number>(1.0);
  const [initialTemperatureK, setInitialTemperatureK] = useState<number>(300);
  const [initialVolumeLiters, setInitialVolumeLiters] = useState<number>(10.0);
  const [heatInputJoules, setHeatInputJoules] = useState<number>(2000);
  const [targetFinalVolumeLiters, setTargetFinalVolumeLiters] =
    useState<number>(18.0);
  const [showAnswers, setShowAnswers] = useState<boolean>(false);
  const [snapshots, setSnapshots] = useState<ThermoTrialSnapshot[]>([]);

  const simResult = useMemo(
    () =>
      calculateFirstLawThermodynamics({
        processMode,
        gasType,
        moles,
        initialTemperatureK,
        initialVolumeM3: initialVolumeLiters / 1000,
        heatInputJoules,
        targetFinalVolumeM3: targetFinalVolumeLiters / 1000,
      }),
    [
      processMode,
      gasType,
      moles,
      initialTemperatureK,
      initialVolumeLiters,
      heatInputJoules,
      targetFinalVolumeLiters,
    ]
  );

  const modeLabels: Record<ThermodynamicProcessMode, string> = {
    isochoric: 'Mode A: Đẳng tích (V = const, W = 0)',
    isobaric: 'Mode B: Đẳng áp (P = const, W = P·ΔV)',
    isothermal: 'Mode C: Đẳng nhiệt (T = const, ΔU = 0)',
    adiabatic: 'Mode D: Đoạn nhiệt (Q = 0, ΔU = -W)',
  };

  const handleRecordSnapshot = () => {
    setSnapshots((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        modeLabel: modeLabels[processMode],
        gasLabel:
          gasType === 'monatomic' ? 'Đơn nguyên tử (i=3)' : 'Lưỡng nguyên tử (i=5)',
        heatQJ: Number(simResult.heatQJoules.toFixed(1)),
        workByGasWJ: Number(simResult.workByGasWJoules.toFixed(1)),
        deltaUJ: Number(simResult.deltaUJoules.toFixed(1)),
        initialTK: Number(simResult.initialTemperatureK.toFixed(1)),
        finalTK: Number(simResult.finalTemperatureK.toFixed(1)),
      },
    ]);
  };

  const handleReset = () => {
    setProcessMode('isobaric');
    setGasType('monatomic');
    setMoles(1.0);
    setInitialTemperatureK(300);
    setInitialVolumeLiters(10.0);
    setHeatInputJoules(2000);
    setTargetFinalVolumeLiters(18.0);
    setSnapshots([]);
  };

  // Visual piston position based on finalVolumeM3 (mapped between 2 L and 25 L)
  const clampedVolL = Math.max(
    2,
    Math.min(25, simResult.finalVolumeM3 * 1000)
  );
  const pistonX = 120 + ((clampedVolL - 2) / 23) * 260;

  return (
    <div className="space-y-6 text-slate-900">
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-900 via-amber-900 to-slate-900 text-white rounded-2xl p-6 shadow-lg border border-orange-700/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-orange-500/20 border border-orange-400/30 text-orange-200 text-xs font-semibold uppercase tracking-wider mb-2">
              <Flame className="w-3.5 h-3.5" />
              Vật lí 12 KNTT • Chương I • Bài 2 (#42)
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Nội năng & Định luật I của Nhiệt động lực học
            </h2>
            <p className="text-orange-100 text-sm mt-1">
              Khảo sát bảo toàn năng lượng nhiệt động lực học{' '}
              <LatexText text="$\Delta U = Q - W$" /> (với{' '}
              <LatexText text="$Q > 0$" /> hệ nhận nhiệt,{' '}
              <LatexText text="$W > 0$" /> khí thực hiện công lên ngoại vật; hay{' '}
              <LatexText text="$\Delta U = Q + A$" /> với{' '}
              <LatexText text="$A = -W$" />).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRecordSnapshot}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-sm shadow transition"
            >
              <Plus className="w-4 h-4" /> Ghi vào bảng đo
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm border border-white/15 transition"
            >
              <RotateCcw className="w-4 h-4" /> Đặt lại
            </button>
          </div>
        </div>

        {/* 4 Process Mode Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-5">
          {(
            ['isochoric', 'isobaric', 'isothermal', 'adiabatic'] as const
          ).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setProcessMode(m)}
              className={`px-3.5 py-2.5 rounded-xl text-left border transition ${
                processMode === m
                  ? 'bg-white text-slate-950 border-white font-bold shadow-sm'
                  : 'bg-orange-950/50 text-orange-100 border-orange-700/50 hover:bg-orange-900/60'
              }`}
            >
              <div className="text-xs font-bold">{modeLabels[m]}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-2">
            Thông số khối khí lí tưởng & Quá trình nhiệt động
          </h3>

          {/* Gas Atomicity */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Loại khí lí tưởng:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setGasType('monatomic')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                  gasType === 'monatomic'
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Đơn nguyên tử (He, Ar: U = 3/2 nRT)
              </button>
              <button
                type="button"
                onClick={() => setGasType('diatomic')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                  gasType === 'diatomic'
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Lưỡng nguyên tử (N₂, O₂: U = 5/2 nRT)
              </button>
            </div>
          </div>

          {/* Moles n */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Số mol khí n (mol)</span>
              <span className="text-orange-700 font-mono">
                {moles.toFixed(2)} mol
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.1}
              value={moles}
              onChange={(e) => setMoles(parseFloat(e.target.value))}
              className="w-full accent-orange-600"
            />
          </div>

          {/* Initial Temperature T1 */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Nhiệt độ ban đầu T₁ (K)</span>
              <span className="text-orange-700 font-mono">
                {initialTemperatureK.toFixed(0)} K
              </span>
            </div>
            <input
              type="range"
              min={150}
              max={600}
              step={10}
              value={initialTemperatureK}
              onChange={(e) =>
                setInitialTemperatureK(parseFloat(e.target.value))
              }
              className="w-full accent-orange-600"
            />
          </div>

          {/* Initial Volume V1 */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Thể tích ban đầu V₁ (Lít)</span>
              <span className="text-orange-700 font-mono">
                {initialVolumeLiters.toFixed(1)} L ({(initialVolumeLiters / 1000).toFixed(4)} m³)
              </span>
            </div>
            <input
              type="range"
              min={4.0}
              max={16.0}
              step={0.5}
              value={initialVolumeLiters}
              onChange={(e) =>
                setInitialVolumeLiters(parseFloat(e.target.value))
              }
              className="w-full accent-orange-600"
            />
          </div>

          {/* Mode A & Mode B: Heat Q supplied */}
          {(processMode === 'isochoric' || processMode === 'isobaric') && (
            <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-200 space-y-2">
              <div className="flex justify-between text-xs font-bold text-orange-950">
                <span>Nhiệt lượng truyền cho khí Q (J)</span>
                <span className="font-mono">
                  {heatInputJoules >= 0 ? `+${heatInputJoules}` : heatInputJoules} J
                </span>
              </div>
              <input
                type="range"
                min={-2500}
                max={4500}
                step={100}
                value={heatInputJoules}
                onChange={(e) =>
                  setHeatInputJoules(parseFloat(e.target.value))
                }
                className="w-full accent-orange-600"
              />
              <div className="text-[11px] text-orange-800">
                Q &gt; 0: Đốt nóng (hệ nhận nhiệt) • Q &lt; 0: Làm lạnh (hệ nhả nhiệt)
              </div>
            </div>
          )}

          {/* Mode C & Mode D: Final Volume V2 */}
          {(processMode === 'isothermal' || processMode === 'adiabatic') && (
            <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
              <div className="flex justify-between text-xs font-bold text-sky-950">
                <span>Thể tích cuối V₂ sau khi dịch pít-tông (Lít)</span>
                <span className="font-mono">
                  {targetFinalVolumeLiters.toFixed(1)} L ({(targetFinalVolumeLiters / 1000).toFixed(4)} m³)
                </span>
              </div>
              <input
                type="range"
                min={3.0}
                max={24.0}
                step={0.5}
                value={targetFinalVolumeLiters}
                onChange={(e) =>
                  setTargetFinalVolumeLiters(parseFloat(e.target.value))
                }
                className="w-full accent-sky-600"
              />
              <div className="text-[11px] text-sky-800">
                V₂ &gt; V₁: Khí giãn nở sinh công (W &gt; 0) • V₂ &lt; V₁: Nén khí (W &lt; 0)
              </div>
            </div>
          )}

          {/* Model Assumptions Box */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
            <div className="font-bold text-slate-800">
              Giả thiết mô hình chuẩn:
            </div>
            <div>
              • Khí lí tưởng tuân theo phương trình trạng thái{' '}
              <LatexText text="$PV = nRT$" /> trong quá trình cân bằng chuẩn
              tĩnh.
            </div>
            <div>
              • Nội năng chỉ phụ thuộc nhiệt độ tuyệt đối:{' '}
              <LatexText
                text={
                  gasType === 'monatomic'
                    ? '$U = \\frac{3}{2}nRT$'
                    : '$U = \\frac{5}{2}nRT$'
                }
              />
              .
            </div>
          </div>
        </div>

        {/* SVG Piston-Cylinder & First-Law Energy Balance */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 text-white shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-orange-300">
                Mô hình Xilanh – Pít-tông & Vi mô phân tử khí lí tưởng
              </span>
              <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                Bảo toàn năng lượng: ΔU = Q - W ({simResult.deltaUJoules.toFixed(1)} J)
              </span>
            </div>

            <svg
              viewBox="0 0 620 250"
              className="w-full h-60 bg-slate-900/90 rounded-xl border border-slate-800"
            >
              {/* Cylinder Walls */}
              <rect
                x="70"
                y="45"
                width="350"
                height="150"
                rx="6"
                fill="#0f172a"
                stroke={processMode === 'adiabatic' ? '#94a3b8' : '#f97316'}
                strokeWidth={processMode === 'adiabatic' ? 6 : 3}
              />

              {/* Gas Volume Fill */}
              <rect
                x="74"
                y="49"
                width={Math.max(30, pistonX - 74)}
                height="142"
                fill={
                  simResult.finalTemperatureK > simResult.initialTemperatureK
                    ? '#ef4444'
                    : simResult.finalTemperatureK < simResult.initialTemperatureK
                    ? '#38bdf8'
                    : '#f59e0b'
                }
                fillOpacity="0.22"
              />

              {/* Microscopic Gas Particles */}
              {[0.18, 0.35, 0.52, 0.68, 0.84].map((rx, i) =>
                [0.25, 0.5, 0.75].map((ry, j) => {
                  const cx = 82 + rx * Math.max(25, pistonX - 96);
                  const cy = 55 + ry * 130;
                  return (
                    <circle
                      key={`${i}-${j}`}
                      cx={cx}
                      cy={cy}
                      r="4.5"
                      fill={
                        simResult.finalTemperatureK >= 320
                          ? '#fca5a5'
                          : '#93c5fd'
                      }
                    />
                  );
                })
              )}

              {/* Movable Piston */}
              <rect
                x={pistonX}
                y="48"
                width="18"
                height="144"
                rx="3"
                fill="#cbd5e1"
                stroke="#64748b"
                strokeWidth="2"
              />
              {/* Piston Rod */}
              <rect
                x={pistonX + 18}
                y="112"
                width="75"
                height="16"
                rx="3"
                fill="#94a3b8"
              />

              {/* Isochoric lock pin if Mode A */}
              {processMode === 'isochoric' && (
                <g>
                  <rect
                    x={pistonX + 20}
                    y="45"
                    width="8"
                    height="150"
                    fill="#ef4444"
                  />
                  <text
                    x={pistonX + 35}
                    y="70"
                    fill="#fca5a5"
                    fontSize="10"
                    fontWeight="bold"
                  >
                    CHỐT CỐ ĐỊNH V (W = 0)
                  </text>
                </g>
              )}

              {/* Heat Transfer Q Indicator */}
              <text
                x="210"
                y="222"
                textAnchor="middle"
                fill={
                  simResult.heatQJoules > 0
                    ? '#fb923c'
                    : simResult.heatQJoules < 0
                    ? '#38bdf8'
                    : '#94a3b8'
                }
                fontSize="12"
                fontWeight="bold"
              >
                {processMode === 'adiabatic'
                  ? 'Vỏ cách nhiệt hoàn toàn: Q = 0 J'
                  : `Nhiệt lượng trao đổi: Q = ${simResult.heatQJoules.toFixed(1)} J`}
              </text>

              {/* State Summary Panel inside SVG */}
              <rect
                x="438"
                y="45"
                width="168"
                height="150"
                rx="8"
                fill="#0f172a"
                stroke="#334155"
              />
              <text
                x="450"
                y="66"
                fill="#fdba74"
                fontSize="11"
                fontWeight="bold"
              >
                Trạng thái cuối (SI):
              </text>
              <text x="450" y="88" fill="#e2e8f0" fontSize="11">
                P₂ = {(simResult.finalPressurePa / 1000).toFixed(2)} kPa
              </text>
              <text x="450" y="108" fill="#e2e8f0" fontSize="11">
                V₂ = {simResult.finalVolumeM3.toFixed(4)} m³
              </text>
              <text x="450" y="128" fill="#e2e8f0" fontSize="11">
                T₂ = {simResult.finalTemperatureK.toFixed(1)} K
              </text>
              <text x="450" y="152" fill="#34d399" fontSize="11" fontWeight="bold">
                W = {simResult.workByGasWJoules.toFixed(1)} J
              </text>
              <text x="450" y="172" fill="#fde047" fontSize="11" fontWeight="bold">
                ΔU = {simResult.deltaUJoules.toFixed(1)} J
              </text>
            </svg>
          </div>

          {/* First-Law Energy Balance Readout Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Nhiệt lượng hệ nhận Q
              </div>
              <div className="text-xl font-bold text-orange-600 font-mono mt-0.5">
                {simResult.heatQJoules >= 0
                  ? `+${simResult.heatQJoules.toFixed(1)}`
                  : simResult.heatQJoules.toFixed(1)}{' '}
                J
              </div>
              <div className="text-[11px] text-slate-500">
                {simResult.heatQJoules > 0
                  ? 'Khí nhận nhiệt (Q > 0)'
                  : simResult.heatQJoules < 0
                  ? 'Khí tỏa nhiệt (Q < 0)'
                  : 'Đoạn nhiệt (Q = 0)'}
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Công do khí thực hiện W
              </div>
              <div className="text-xl font-bold text-sky-700 font-mono mt-0.5">
                {simResult.workByGasWJoules >= 0
                  ? `+${simResult.workByGasWJoules.toFixed(1)}`
                  : simResult.workByGasWJoules.toFixed(1)}{' '}
                J
              </div>
              <div className="text-[11px] text-slate-500">
                Công hệ nhận A = -W ={' '}
                {simResult.workOnGasAJoules.toFixed(1)} J
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Độ biến thiên nội năng ΔU = Q - W
              </div>
              <div className="text-xl font-bold text-emerald-700 font-mono mt-0.5">
                {simResult.deltaUJoules >= 0
                  ? `+${simResult.deltaUJoules.toFixed(1)}`
                  : simResult.deltaUJoules.toFixed(1)}{' '}
                J
              </div>
              <div className="text-[11px] text-slate-500">
                ΔT = {simResult.deltaTemperatureK.toFixed(1)} K
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* P-V Diagram & Measurement Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 mb-1">
            Đồ thị trạng thái P – V (So sánh đường quá trình với Đẳng nhiệt &
            Đoạn nhiệt)
          </h4>
          <p className="text-xs text-slate-500 mb-3">
            Đường đoạn nhiệt (<LatexText text="$PV^\gamma = \text{const}$" />)
            dốc hơn đường đẳng nhiệt (<LatexText text="$PV = \text{const}$" />
            ). Diện tích dưới đường cong biểu diễn công <LatexText text="$W$" />.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.pvCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="volumeLiters"
                  label={{
                    value: 'V (Lít)',
                    position: 'insideBottomRight',
                    offset: -5,
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  label={{
                    value: 'P (kPa)',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="pressureKPa"
                  name={`Quá trình đang chọn (${modeLabels[processMode]})`}
                  stroke="#ea580c"
                  strokeWidth={3}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="isothermalRefKPa"
                  name="Tham chiếu Đẳng nhiệt (T = T₁)"
                  stroke="#0284c7"
                  strokeDasharray="4 4"
                  strokeWidth={1.8}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="adiabaticRefKPa"
                  name="Tham chiếu Đoạn nhiệt (Q = 0)"
                  stroke="#7c3aed"
                  strokeDasharray="3 3"
                  strokeWidth={1.8}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Comparison Table of 4 Canonical Processes + Recorded Snapshots */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h4 className="text-sm font-bold text-slate-900 mb-3">
            Bảng tổng hợp số liệu cân bằng năng lượng ΔU = Q - W
          </h4>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="py-2 px-2 font-semibold">Quá trình</th>
                <th className="py-2 px-2 font-semibold">Q (J)</th>
                <th className="py-2 px-2 font-semibold">W (J)</th>
                <th className="py-2 px-2 font-semibold">ΔU (J)</th>
                <th className="py-2 px-2 font-semibold">T₂ (K)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-orange-50/60 font-semibold">
                <td className="py-2 px-2">Hiện tại ({processMode})</td>
                <td className="py-2 px-2 font-mono">
                  {simResult.heatQJoules.toFixed(1)}
                </td>
                <td className="py-2 px-2 font-mono">
                  {simResult.workByGasWJoules.toFixed(1)}
                </td>
                <td className="py-2 px-2 font-mono text-emerald-700">
                  {simResult.deltaUJoules.toFixed(1)}
                </td>
                <td className="py-2 px-2 font-mono">
                  {simResult.finalTemperatureK.toFixed(1)}
                </td>
              </tr>
              {snapshots.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 px-2">{s.modeLabel}</td>
                  <td className="py-2 px-2 font-mono">{s.heatQJ}</td>
                  <td className="py-2 px-2 font-mono">{s.workByGasWJ}</td>
                  <td className="py-2 px-2 font-mono text-emerald-700">
                    {s.deltaUJ}
                  </td>
                  <td className="py-2 px-2 font-mono">{s.finalTK}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inquiry Questions */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <HelpCircle className="w-4 h-4 text-orange-600" />
            Câu hỏi khám phá nhiệt động lực học (Vật lí 12 KNTT – Bài 2)
          </div>
          <button
            type="button"
            onClick={() => setShowAnswers((s) => !s)}
            className="text-xs font-semibold text-orange-700 hover:text-orange-900"
          >
            {showAnswers ? 'Ẩn lời giải' : 'Xem gợi ý & lời giải'}
          </button>
        </div>
        {showAnswers && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <div className="font-bold text-slate-900 mb-1">
                1. Vì sao khi giãn nở đoạn nhiệt (Mode D), nhiệt độ khối khí
                giảm?
              </div>
              Trong quá trình đoạn nhiệt (<LatexText text="$Q = 0$" />
              ), khí giãn nở sinh công dương (<LatexText text="$W > 0$" />) lên
              pít-tông. Theo định luật I (<LatexText text="$\Delta U = Q - W = -W < 0$" />
              ), nội năng giảm nên nhiệt độ tuyệt đối <LatexText text="$T$" />{' '}
              của khí giảm.
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <div className="font-bold text-slate-900 mb-1">
                2. So sánh truyền nhiệt đẳng tích (Mode A) và đẳng áp (Mode B):
              </div>
              Khi cấp cùng nhiệt lượng <LatexText text="$Q > 0$" />, quá trình
              đẳng tích (<LatexText text="$W = 0$" />) dùng toàn bộ{' '}
              <LatexText text="$Q$" /> để tăng nội năng (
              <LatexText text="$\Delta U = Q$" />
              ), trong khi quá trình đẳng áp phải dùng một phần năng lượng để
              sinh công giãn nở <LatexText text="$W = P\Delta V$" />.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 2. EXPERIMENT #43 — MAGNETIC FORCE ON A CURRENT-CARRYING CONDUCTOR
//    Canonical ID: exp_g12_magnetic_force_current_balance
//    KNTT Grade 12 Main Textbook — Chương III, Bài 15
// ============================================================================

export const MagneticForceCurrentBalanceLab: React.FC<Grade12KNTTSimProps> =
  () => {
    const [magneticFluxDensityTesla, setMagneticFluxDensityTesla] =
      useState<number>(0.5);
    const [currentAmperes, setCurrentAmperes] = useState<number>(4.0);
    const [conductorLengthMeters, setConductorLengthMeters] =
      useState<number>(0.1);
    const [angleThetaDeg, setAngleThetaDeg] = useState<number>(90);
    const [currentDirection, setCurrentDirection] =
      useState<ConductorCurrentDirection>('forward');
    const [fieldDirection, setFieldDirection] =
      useState<UniformMagneticFieldDirection>('N_to_S');
    const [activeGraphTab, setActiveGraphTab] = useState<
      'current' | 'field' | 'length' | 'angle'
    >('current');
    const [showAnswers, setShowAnswers] = useState<boolean>(false);

    const simResult = useMemo(
      () =>
        calculateMagneticForceOnConductor({
          magneticFluxDensityTesla,
          currentAmperes,
          conductorLengthMeters,
          angleThetaDeg,
          currentDirection,
          fieldDirection,
        }),
      [
        magneticFluxDensityTesla,
        currentAmperes,
        conductorLengthMeters,
        angleThetaDeg,
        currentDirection,
        fieldDirection,
      ]
    );

    const handleReset = () => {
      setMagneticFluxDensityTesla(0.5);
      setCurrentAmperes(4.0);
      setConductorLengthMeters(0.1);
      setAngleThetaDeg(90);
      setCurrentDirection('forward');
      setFieldDirection('N_to_S');
    };

    return (
      <div className="space-y-6 text-slate-900">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-950 via-indigo-900 to-slate-900 text-white rounded-2xl p-6 shadow-lg border border-blue-700/40">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold uppercase tracking-wider mb-2">
                <Magnet className="w-3.5 h-3.5" />
                Vật lí 12 KNTT • Chương III • Bài 15 (#43)
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Lực từ tác dụng lên dây dẫn mang dòng điện & Cân dòng điện
              </h2>
              <p className="text-blue-200 text-sm mt-1">
                Khảo sát biểu thức vectơ{' '}
                <LatexText text="$\vec{F} = I\vec{L}\times\vec{B}$" />, độ lớn{' '}
                <LatexText text="$F = BIL\sin\theta$" /> và quy tắc bàn tay trái
                trong thí nghiệm cân dòng điện.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm border border-white/15 transition"
            >
              <RotateCcw className="w-4 h-4" /> Đặt lại
            </button>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-2">
              Thông số Từ trường B, Dòng điện I & Đoạn dây L
            </h3>

            {/* Magnetic flux density B */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Cảm ứng từ đều B (Tesla)</span>
                <span className="text-blue-700 font-mono">
                  {magneticFluxDensityTesla.toFixed(2)} T
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.0}
                step={0.05}
                value={magneticFluxDensityTesla}
                onChange={(e) =>
                  setMagneticFluxDensityTesla(parseFloat(e.target.value))
                }
                className="w-full accent-blue-600"
              />
            </div>

            {/* Current I */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Cường độ dòng điện I (A)</span>
                <span className="text-blue-700 font-mono">
                  {currentAmperes.toFixed(2)} A
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10.0}
                step={0.2}
                value={currentAmperes}
                onChange={(e) => setCurrentAmperes(parseFloat(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            {/* Conductor length L */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Chiều dài đoạn dây trong từ trường L (m)</span>
                <span className="text-blue-700 font-mono">
                  {conductorLengthMeters.toFixed(3)} m (
                  {(conductorLengthMeters * 100).toFixed(1)} cm)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.2}
                step={0.01}
                value={conductorLengthMeters}
                onChange={(e) =>
                  setConductorLengthMeters(parseFloat(e.target.value))
                }
                className="w-full accent-blue-600"
              />
            </div>

            {/* Angle theta */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Góc hợp bởi dây dẫn và đường sức từ θ (độ)</span>
                <span className="text-blue-700 font-mono">
                  {angleThetaDeg}° (sin θ = {simResult.sinTheta.toFixed(3)})
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={180}
                step={5}
                value={angleThetaDeg}
                onChange={(e) => setAngleThetaDeg(parseFloat(e.target.value))}
                className="w-full accent-blue-600"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[0, 30, 60, 90, 180].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setAngleThetaDeg(deg)}
                    className={`px-2.5 py-1 text-xs rounded-md font-semibold border transition ${
                      angleThetaDeg === deg
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-blue-50'
                    }`}
                  >
                    θ = {deg}°
                  </button>
                ))}
              </div>
            </div>

            {/* Polarity Reversal Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  setCurrentDirection((d) =>
                    d === 'forward' ? 'reverse' : 'forward'
                  )
                }
                className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold transition"
              >
                Đảo chiều dòng điện I:{' '}
                {currentDirection === 'forward' ? 'Thuận (+I)' : 'Ngược (-I)'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setFieldDirection((d) =>
                    d === 'N_to_S' ? 'S_to_N' : 'N_to_S'
                  )
                }
                className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-300 text-xs font-bold transition"
              >
                Đảo cực từ trường B:{' '}
                {fieldDirection === 'N_to_S' ? 'N → S' : 'S → N'}
              </button>
            </div>
          </div>

          {/* SVG Apparatus & Readouts */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 text-white shadow-inner">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                  Hệ thống Nam châm chữ U – Đoạn dây dẫn – Cân dòng điện hiện số
                </span>
                <span className="px-2.5 py-1 rounded-md bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold">
                  Chiều lực từ F: {simResult.forceDirectionLabelVi}
                </span>
              </div>

              <svg
                viewBox="0 0 620 250"
                className="w-full h-60 bg-slate-900/90 rounded-xl border border-slate-800"
              >
                {/* Left Magnet Pole */}
                <rect
                  x="90"
                  y="45"
                  width="65"
                  height="160"
                  rx="8"
                  fill={fieldDirection === 'N_to_S' ? '#ef4444' : '#3b82f6'}
                />
                <text
                  x="122"
                  y="132"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="24"
                  fontWeight="bold"
                >
                  {fieldDirection === 'N_to_S' ? 'N' : 'S'}
                </text>

                {/* Right Magnet Pole */}
                <rect
                  x="415"
                  y="45"
                  width="65"
                  height="160"
                  rx="8"
                  fill={fieldDirection === 'N_to_S' ? '#3b82f6' : '#ef4444'}
                />
                <text
                  x="447"
                  y="132"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="24"
                  fontWeight="bold"
                >
                  {fieldDirection === 'N_to_S' ? 'S' : 'N'}
                </text>

                {/* Uniform Magnetic Field Lines B */}
                {[75, 110, 145, 180].map((yPos, idx) => (
                  <g key={idx} opacity={0.45}>
                    <line
                      x1="160"
                      y1={yPos}
                      x2="410"
                      y2={yPos}
                      stroke="#38bdf8"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                  </g>
                ))}
                <text
                  x="285"
                  y="36"
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="11"
                  fontWeight="bold"
                >
                  Từ trường đều B = {magneticFluxDensityTesla.toFixed(2)} T (
                  {fieldDirection === 'N_to_S' ? 'Trái → Phải' : 'Phải → Trái'})
                </text>

                {/* Conductor Segment in center */}
                <line
                  x1={285 - 65 * Math.cos(simResult.angleThetaRad)}
                  y1={125 - 25 * Math.sin(simResult.angleThetaRad)}
                  x2={285 + 65 * Math.cos(simResult.angleThetaRad)}
                  y2={125 + 25 * Math.sin(simResult.angleThetaRad)}
                  stroke="#fbbf24"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <circle cx="285" cy="125" r="8" fill="#f59e0b" />

                {/* Magnetic Force Vector F */}
                {simResult.forceDirection !== 'zero' && (
                  <g>
                    <line
                      x1="285"
                      y1="125"
                      x2="285"
                      y2={simResult.forceDirection === 'upward' ? 50 : 200}
                      stroke="#10b981"
                      strokeWidth="4"
                    />
                    <polygon
                      points={
                        simResult.forceDirection === 'upward'
                          ? '285,42 277,56 293,56'
                          : '285,208 277,194 293,194'
                      }
                      fill="#10b981"
                    />
                    <text
                      x="300"
                      y={simResult.forceDirection === 'upward' ? 62 : 196}
                      fill="#34d399"
                      fontSize="12"
                      fontWeight="bold"
                    >
                      F = {simResult.forceMagnitudeNewtons.toFixed(3)} N
                    </text>
                  </g>
                )}

                {/* Digital Force Sensor / Balance Readout */}
                <rect
                  x="495"
                  y="65"
                  width="110"
                  height="120"
                  rx="8"
                  fill="#0f172a"
                  stroke="#334155"
                />
                <text
                  x="550"
                  y="88"
                  textAnchor="middle"
                  fill="#93c5fd"
                  fontSize="10"
                  fontWeight="bold"
                >
                  CÂN DÒNG ĐIỆN
                </text>
                <text
                  x="550"
                  y="114"
                  textAnchor="middle"
                  fill="#34d399"
                  fontSize="13"
                  fontWeight="bold"
                >
                  {simResult.forceMagnitudeNewtons.toFixed(4)} N
                </text>
                <text
                  x="550"
                  y="134"
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="11"
                >
                  ({simResult.forceMagnitudeMillinewtons.toFixed(1)} mN)
                </text>
                <text
                  x="550"
                  y="160"
                  textAnchor="middle"
                  fill="#fde047"
                  fontSize="10"
                >
                  Δm = {simResult.balanceApparentMassDeltaGrams.toFixed(2)} g
                </text>
              </svg>
            </div>

            {/* Readout Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Độ lớn lực từ F = BIL·sinθ
                </div>
                <div className="text-lg font-bold text-emerald-700 font-mono mt-0.5">
                  {simResult.forceMagnitudeNewtons.toFixed(4)} N
                </div>
                <div className="text-[11px] text-slate-500">
                  {simResult.forceMagnitudeMillinewtons.toFixed(2)} mN
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Lực cực đại khi θ = 90°
                </div>
                <div className="text-lg font-bold text-blue-700 font-mono mt-0.5">
                  {simResult.perpendicularMaxForceNewtons.toFixed(4)} N
                </div>
                <div className="text-[11px] text-slate-500">
                  <LatexText text="$F_{\max} = B \cdot I \cdot L$" />
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Hệ số góc sin(θ)
                </div>
                <div className="text-lg font-bold text-indigo-700 font-mono mt-0.5">
                  {simResult.sinTheta.toFixed(4)}
                </div>
                <div className="text-[11px] text-slate-500">
                  Góc θ = {simResult.angleThetaDeg}°
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Cảm ứng từ suy ra B = F/(ILsinθ)
                </div>
                <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                  {simResult.reconstructedMagneticFieldTesla !== null
                    ? `${simResult.reconstructedMagneticFieldTesla.toFixed(3)} T`
                    : '— (F = 0)'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Đơn vị chuẩn SI: Tesla (T)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Experimental Investigation Graphs & Table */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Khảo sát 4 quy luật phụ thuộc tuyến tính của lực từ F = B·I·L·sinθ
              </h4>
              <p className="text-xs text-slate-500">
                Chọn phép đo khảo sát để quan sát đồ thị và bảng số liệu tương ứng
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveGraphTab('current')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  activeGraphTab === 'current'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                1. F theo I
              </button>
              <button
                type="button"
                onClick={() => setActiveGraphTab('field')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  activeGraphTab === 'field'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                2. F theo B
              </button>
              <button
                type="button"
                onClick={() => setActiveGraphTab('length')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  activeGraphTab === 'length'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                3. F theo L
              </button>
              <button
                type="button"
                onClick={() => setActiveGraphTab('angle')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  activeGraphTab === 'angle'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                4. F theo sin(θ)
              </button>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={
                  (activeGraphTab === 'current'
                    ? simResult.forceVsCurrentSeries
                    : activeGraphTab === 'field'
                    ? simResult.forceVsFieldSeries
                    : activeGraphTab === 'length'
                    ? simResult.forceVsLengthSeries
                    : simResult.forceVsSinThetaSeries) as Array<Record<string, number>>
                }
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={
                    activeGraphTab === 'current'
                      ? 'currentA'
                      : activeGraphTab === 'field'
                      ? 'fieldT'
                      : activeGraphTab === 'length'
                      ? 'lengthM'
                      : 'angleDeg'
                  }
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  label={{
                    value: 'F (N)',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="forceN"
                  name="Lực từ F (N)"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Inquiry Section */}
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <HelpCircle className="w-4 h-4 text-blue-600" />
              Câu hỏi thực hành & Quy tắc bàn tay trái (Vật lí 12 KNTT – Bài 15)
            </div>
            <button
              type="button"
              onClick={() => setShowAnswers((s) => !s)}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900"
            >
              {showAnswers ? 'Ẩn lời giải' : 'Xem gợi ý & lời giải'}
            </button>
          </div>
          {showAnswers && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">
                  1. Khi nào dây dẫn mang dòng điện đặt trong từ trường không
                  chịu lực từ?
                </div>
                Khi dây dẫn đặt song song với đường sức từ (
                <LatexText text="$\theta = 0^\circ$" /> hoặc{' '}
                <LatexText text="$\theta = 180^\circ$" />
                ), ta có <LatexText text="$\sin\theta = 0 \implies F = 0$" />.
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">
                  2. Điều gì xảy ra nếu đồng thời đổi chiều dòng điện I và đổi
                  chiều từ trường B?
                </div>
                Đổi chiều một trong hai đại lượng (<LatexText text="$\vec{I}$" />{' '}
                hoặc <LatexText text="$\vec{B}$" />) làm lực từ{' '}
                <LatexText text="$\vec{F} = I\vec{L}\times\vec{B}$" /> đổi chiều
                ngược lại; nhưng nếu đổi chiều cả hai cùng lúc thì chiều lực từ{' '}
                <LatexText text="$\vec{F}$" /> giữ nguyên.
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

// ============================================================================
// 3. EXPERIMENT #44 — NUCLEAR FISSION & NUCLEAR REACTOR SIMULATION
//    Canonical ID: exp_g12_nuclear_fission_reactor
//    KNTT Grade 12 Main Textbook — Chương IV, Bài 24
// ============================================================================

export const NuclearFissionReactorLab: React.FC<Grade12KNTTSimProps> = () => {
  const [initialNeutrons, setInitialNeutrons] = useState<number>(4);
  const [controlRodInsertionPercent, setControlRodInsertionPercent] =
    useState<number>(50);
  const [moderatorEffectiveness, setModeratorEffectiveness] =
    useState<number>(0.92);
  const [selectedChannelIdx, setSelectedChannelIdx] = useState<number>(0);
  const [activeGenerationStep, setActiveGenerationStep] = useState<number>(6);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showAnswers, setShowAnswers] = useState<boolean>(false);

  const selectedChannel =
    REPRESENTATIVE_U235_FISSION_CHANNELS[selectedChannelIdx] ??
    REPRESENTATIVE_U235_FISSION_CHANNELS[0];

  const simResult = useMemo(
    () =>
      calculateNuclearFissionReactor({
        initialNeutrons,
        controlRodInsertionPercent,
        moderatorEffectiveness,
        averageNeutronsPerFissionNu: 2.43,
        massDefectAtomicUnits: selectedChannel.massDefectAtomicUnits,
        maxGenerations: 10,
        populationCap: 5000,
        visualParticleCap: 80,
      }),
    [
      initialNeutrons,
      controlRodInsertionPercent,
      moderatorEffectiveness,
      selectedChannel,
    ]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setActiveGenerationStep((prev) =>
        prev >= simResult.maxGenerations ? 0 : prev + 1
      );
    }, 600);
    return () => clearInterval(timer);
  }, [isPlaying, simResult.maxGenerations]);

  const currentGenRecord =
    simResult.generations[
      Math.min(activeGenerationStep, simResult.generations.length - 1)
    ] ?? simResult.generations[0];

  const applyCriticalityPreset = (mode: 'subcritical' | 'critical' | 'supercritical') => {
    setModeratorEffectiveness(0.92);
    if (mode === 'subcritical') {
      setControlRodInsertionPercent(78); // k_eff ≈ 0.50
    } else if (mode === 'critical') {
      setControlRodInsertionPercent(50); // k_eff ≈ 1.00
    } else {
      setControlRodInsertionPercent(25); // k_eff ≈ 1.45
    }
    setActiveGenerationStep(5);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setInitialNeutrons(4);
    setControlRodInsertionPercent(50);
    setModeratorEffectiveness(0.92);
    setSelectedChannelIdx(0);
    setActiveGenerationStep(6);
  };

  return (
    <div className="space-y-6 text-slate-900">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-950 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-lg border border-purple-700/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-purple-500/20 border border-purple-400/30 text-purple-200 text-xs font-semibold uppercase tracking-wider mb-2">
              <Atom className="w-3.5 h-3.5" />
              Vật lí 12 KNTT • Chương IV • Bài 24 (#44)
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Phản ứng phân hạch dây chuyền & Mô hình Lò phản ứng hạt nhân
            </h2>
            <p className="text-purple-200 text-sm mt-1">
              Khảo sát phản ứng tổng quát{' '}
              <LatexText text="${}^{235}_{92}\mathrm{U} + {}^{1}_{0}n \rightarrow \text{mảnh phân hạch} + \nu\,{}^{1}_{0}n + \Delta E$" />
              , năng lượng <LatexText text="$E = \Delta m c^2$" /> và hệ số nhân
              neutron hiệu dụng <LatexText text="$k_{\text{eff}}$" />.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow transition"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" /> Tạm dừng
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Chạy theo thế hệ
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                setActiveGenerationStep((g) =>
                  g >= simResult.maxGenerations ? 0 : g + 1
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium border border-white/15 transition"
            >
              <StepForward className="w-4 h-4" /> Thế hệ kế
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm border border-white/15 transition"
            >
              <RotateCcw className="w-4 h-4" /> Đặt lại
            </button>
          </div>
        </div>

        {/* Criticality Scenario Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-5">
          <button
            type="button"
            onClick={() => applyCriticalityPreset('subcritical')}
            className={`px-4 py-2.5 rounded-xl text-left border transition ${
              simResult.criticalityRegime === 'subcritical'
                ? 'bg-sky-500 text-white border-sky-300 font-bold'
                : 'bg-purple-950/50 text-purple-200 border-purple-700/50'
            }`}
          >
            <div className="text-xs uppercase opacity-80">Chế độ 1</div>
            <div className="text-sm font-bold">
              <LatexText text="Dưới tới hạn ($k_{\text{eff}} < 1$: Tắt dần)" />
            </div>
          </button>
          <button
            type="button"
            onClick={() => applyCriticalityPreset('critical')}
            className={`px-4 py-2.5 rounded-xl text-left border transition ${
              simResult.criticalityRegime === 'critical'
                ? 'bg-emerald-500 text-white border-emerald-300 font-bold'
                : 'bg-purple-950/50 text-purple-200 border-purple-700/50'
            }`}
          >
            <div className="text-xs uppercase opacity-80">Chế độ 2</div>
            <div className="text-sm font-bold">
              <LatexText text="Tới hạn ổn định ($k_{\text{eff}} = 1$: Điện hạt nhân)" />
            </div>
          </button>
          <button
            type="button"
            onClick={() => applyCriticalityPreset('supercritical')}
            className={`px-4 py-2.5 rounded-xl text-left border transition ${
              simResult.criticalityRegime === 'supercritical'
                ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                : 'bg-purple-950/50 text-purple-200 border-purple-700/50'
            }`}
          >
            <div className="text-xs uppercase opacity-80">Chế độ 3</div>
            <div className="text-sm font-bold">
              <LatexText text="Vượt tới hạn ($k_{\text{eff}} > 1$: Tăng trưởng)" />
            </div>
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-2">
            Thông số điều khiển phản ứng dây chuyền
          </h3>

          {/* Control Rod Insertion */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Độ hạ thanh điều khiển hấp thụ neutron (Bo/Cd)</span>
              <span className="text-purple-700 font-mono">
                <LatexText
                  text={`${controlRodInsertionPercent}\\% \\rightarrow k_{\\text{eff}} = ${simResult.effectiveMultiplicationFactorK.toFixed(3)}`}
                />
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={controlRodInsertionPercent}
              onChange={(e) =>
                setControlRodInsertionPercent(parseFloat(e.target.value))
              }
              className="w-full accent-purple-600"
            />
          </div>

          {/* Initial Neutron Count N0 */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Số neutron khởi phát thế hệ đầu N₀</span>
              <span className="text-purple-700 font-mono">
                {initialNeutrons} neutron
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              step={1}
              value={initialNeutrons}
              onChange={(e) => setInitialNeutrons(parseInt(e.target.value, 10))}
              className="w-full accent-purple-600"
            />
          </div>

          {/* Generation Step Selector */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Thế hệ neutron đang quan sát (g)</span>
              <span className="text-purple-700 font-mono">
                Thế hệ #{activeGenerationStep} / {simResult.maxGenerations}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={simResult.maxGenerations}
              step={1}
              value={activeGenerationStep}
              onChange={(e) =>
                setActiveGenerationStep(parseInt(e.target.value, 10))
              }
              className="w-full accent-purple-600"
            />
          </div>

          {/* Representative Fission Channel Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700">
              Kênh sản phẩm phân hạch tiêu biểu của U-235 (Minh hoạ đa kênh):
            </span>
            {REPRESENTATIVE_U235_FISSION_CHANNELS.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChannelIdx(idx)}
                className={`w-full text-left p-2.5 rounded-xl border text-xs transition ${
                  selectedChannelIdx === idx
                    ? 'bg-purple-50 border-purple-400 text-purple-950 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div>{ch.productsLabelVi}</div>
                <div className="text-[11px] text-purple-900 mt-1 overflow-x-auto">
                  <LatexText text={`$${ch.equationLatex}$`} />
                </div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                  Δm = {ch.massDefectAtomicUnits} u → E ={' '}
                  {ch.energyReleasedMeV.toFixed(2)} MeV
                </div>
              </button>
            ))}
          </div>

          {/* Safety & Educational Disclaimer */}
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Lưu ý mô hình giáo dục & An toàn:</span>{' '}
              Đây là mô hình động học điểm đơn giản hoá phục vụ học tập chương
              trình Vật lí 12 KNTT (giới hạn hiển thị tối đa{' '}
              {simResult.populationCap} neutron/thế hệ để bảo vệ hiệu năng trình
              duyệt), không phải mô phỏng vận chuyển bức xạ hay quy trình vận
              hành lò phản ứng thực tế.
            </div>
          </div>
        </div>

        {/* Right Column: Fission Chain Visualizer + Labeled Reactor Diagram */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 text-white shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                Sơ đồ nguyên lí Lò phản ứng hạt nhân nước áp lực (PWR) & Chu
                trình phát điện
              </span>
              <span className="px-2.5 py-1 rounded-md bg-purple-500/20 border border-purple-400/30 text-purple-200 text-xs font-semibold">
                <LatexText text={simResult.criticalityLabelVi} />
              </span>
            </div>

            <svg
              viewBox="0 0 640 260"
              className="w-full h-64 bg-slate-900/90 rounded-xl border border-slate-800"
            >
              {/* 1. Reactor Vessel */}
              <rect
                x="30"
                y="35"
                width="180"
                height="195"
                rx="18"
                fill="#1e293b"
                stroke="#94a3b8"
                strokeWidth="3"
              />
              <text
                x="120"
                y="24"
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="11"
                fontWeight="bold"
              >
                1. THÙNG LÒ PHẢN ỨNG
              </text>

              {/* Moderator Water inside core */}
              <rect
                x="42"
                y="75"
                width="156"
                height="142"
                rx="10"
                fill="#0284c7"
                fillOpacity="0.28"
              />
              <text x="120" y="210" textAnchor="middle" fill="#7dd3fc" fontSize="9">
                2. Chất làm chậm (Nước nhẹ/Nặng) & 4. Chất tải nhiệt
              </text>

              {/* Fuel Rods (U-235) */}
              {[68, 102, 136, 170].map((fx, i) => (
                <rect
                  key={i}
                  x={fx}
                  y="95"
                  width="12"
                  height="98"
                  rx="3"
                  fill="#f59e0b"
                />
              ))}
              <text
                x="120"
                y="196"
                textAnchor="middle"
                fill="#fde047"
                fontSize="9"
                fontWeight="bold"
              >
                3. Thanh nhiên liệu U-235
              </text>

              {/* Control Rods (Boron/Cadmium) moving up/down with controlRodInsertionPercent */}
              {[86, 120, 154].map((cx, i) => {
                const rodTop = 42 + (controlRodInsertionPercent / 100) * 52;
                return (
                  <rect
                    key={i}
                    x={cx}
                    y={rodTop}
                    width="8"
                    height="90"
                    rx="2"
                    fill="#e11d48"
                  />
                );
              })}
              <text
                x="120"
                y="55"
                textAnchor="middle"
                fill="#fda4af"
                fontSize="9"
                fontWeight="bold"
              >
                5. Thanh điều khiển ({controlRodInsertionPercent}%)
              </text>

              {/* Visual Neutrons in current generation */}
              {Array.from({
                length: Math.min(24, currentGenRecord.visualRenderedNeutronCount),
              }).map((_, idx) => {
                const nx = 54 + ((idx * 29) % 130);
                const ny = 98 + ((idx * 19) % 85);
                return (
                  <circle
                    key={idx}
                    cx={nx}
                    cy={ny}
                    r="3.2"
                    fill="#34d399"
                  />
                );
              })}

              {/* 6. Steam Generator / Heat Exchanger */}
              <rect
                x="265"
                y="55"
                width="125"
                height="165"
                rx="14"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="2.5"
              />
              <text
                x="327"
                y="78"
                textAnchor="middle"
                fill="#7dd3fc"
                fontSize="10"
                fontWeight="bold"
              >
                6. BÌNH SINH HƠI
              </text>
              <text
                x="327"
                y="94"
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9"
              >
                (Trao đổi nhiệt)
              </text>
              {/* Primary coolant loop pipes */}
              <line
                x1="210"
                y1="105"
                x2="265"
                y2="105"
                stroke="#ef4444"
                strokeWidth="4"
              />
              <line
                x1="210"
                y1="175"
                x2="265"
                y2="175"
                stroke="#3b82f6"
                strokeWidth="4"
              />

              {/* 7. Turbine & Electrical Generator */}
              <rect
                x="445"
                y="65"
                width="165"
                height="145"
                rx="12"
                fill="#0f172a"
                stroke="#10b981"
                strokeWidth="2.5"
              />
              <text
                x="527"
                y="90"
                textAnchor="middle"
                fill="#6ee7b7"
                fontSize="10"
                fontWeight="bold"
              >
                7. TUA-BIN & MÁY PHÁT
              </text>
              <text
                x="527"
                y="114"
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="10"
              >
                Nhiệt năng → Cơ năng → Điện
              </text>
              <text
                x="527"
                y="142"
                textAnchor="middle"
                fill="#fde047"
                fontSize="11"
                fontWeight="bold"
              >
                Thế hệ #{currentGenRecord.generationIndex}:{' '}
                {currentGenRecord.simulatedNeutronCount.toFixed(1)} n
              </text>
              <text
                x="527"
                y="164"
                textAnchor="middle"
                fill="#34d399"
                fontSize="10"
              >
                E<tspan baselineShift="sub" fontSize="8">phân hạch</tspan> = {simResult.energyPerFissionMeV.toFixed(2)} MeV
              </text>
              {/* Steam pipe */}
              <line
                x1="390"
                y1="115"
                x2="445"
                y2="115"
                stroke="#f59e0b"
                strokeWidth="4"
              />
            </svg>
          </div>

          {/* Numeric Readout Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                <LatexText text="Hệ số nhân neutron $k_{\text{eff}}$" />
              </div>
              <div className="text-lg font-bold text-purple-700 font-mono mt-0.5">
                {simResult.effectiveMultiplicationFactorK.toFixed(3)}
              </div>
              <div className="text-[11px] text-slate-500">
                {simResult.criticalityRegime}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Năng lượng 1 phân hạch E = Δmc²
              </div>
              <div className="text-lg font-bold text-emerald-700 font-mono mt-0.5">
                {simResult.energyPerFissionMeV.toFixed(2)} MeV
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {simResult.energyPerFissionJoules.toExponential(3)} J
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Số neutron ở thế hệ #{currentGenRecord.generationIndex}
              </div>
              <div className="text-lg font-bold text-indigo-700 font-mono mt-0.5">
                {currentGenRecord.simulatedNeutronCount.toFixed(1)}
              </div>
              <div className="text-[11px] text-slate-500">
                {currentGenRecord.isCapped
                  ? `Đã giới hạn ở mức trần ${simResult.populationCap}`
                  : 'Chưa chạm mức trần'}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Tổng năng lượng luỹ kế (J)
              </div>
              <div className="text-lg font-bold text-amber-700 font-mono mt-0.5">
                {currentGenRecord.cumulativeEnergyJoules.toExponential(3)} J
              </div>
              <div className="text-[11px] text-slate-500">
                {currentGenRecord.cumulativeEnergyMeV.toFixed(1)} MeV
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Neutron Population vs Generation Chart & Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 mb-1">
            Đồ thị tiến hoá số lượng neutron N(g) qua các thế hệ phân hạch
          </h4>
          <p className="text-xs text-slate-500 mb-3">
            Quy luật <LatexText text="$N_g = N_0 \cdot k_{\text{eff}}^g$" /> (có
            trần bảo vệ hiệu năng trình duyệt tại{' '}
            <LatexText text={`$N_{\\max} = ${simResult.populationCap}$`} />).
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.generations}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="generationIndex"
                  label={{
                    value: 'Thế hệ (g)',
                    position: 'insideBottomRight',
                    offset: -5,
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  label={{
                    value: 'Số neutron N(g)',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="simulatedNeutronCount"
                  name="Số neutron trong mô phỏng N(g)"
                  stroke="#7c3aed"
                  strokeWidth={2.8}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Generation Table */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h4 className="text-sm font-bold text-slate-900 mb-3">
            Bảng thống kê theo thế hệ phân hạch
          </h4>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <th className="py-2 px-2 font-semibold">Thế hệ g</th>
                <th className="py-2 px-2 font-semibold">
                  <LatexText text="Số neutron $N_g$" />
                </th>
                <th className="py-2 px-2 font-semibold">
                  <LatexText text="$E_{\text{thế hệ}}$ (MeV)" />
                </th>
                <th className="py-2 px-2 font-semibold">
                  <LatexText text="$E_{\text{luỹ kế}}$ (J)" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {simResult.generations.slice(0, 8).map((gen) => (
                <tr
                  key={gen.generationIndex}
                  className={
                    gen.generationIndex === activeGenerationStep
                      ? 'bg-purple-50 font-semibold'
                      : ''
                  }
                >
                  <td className="py-1.5 px-2 font-mono">
                    #{gen.generationIndex}
                  </td>
                  <td className="py-1.5 px-2 font-mono text-purple-700">
                    {gen.simulatedNeutronCount.toFixed(2)}
                  </td>
                  <td className="py-1.5 px-2 font-mono text-emerald-700">
                    {gen.energyReleasedInGenerationMeV.toFixed(1)}
                  </td>
                  <td className="py-1.5 px-2 font-mono">
                    {gen.cumulativeEnergyJoules.toExponential(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inquiry Section */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <HelpCircle className="w-4 h-4 text-purple-600" />
            Câu hỏi khám phá Vật lí hạt nhân (Vật lí 12 KNTT – Bài 24)
          </div>
          <button
            type="button"
            onClick={() => setShowAnswers((s) => !s)}
            className="text-xs font-semibold text-purple-700 hover:text-purple-900"
          >
            {showAnswers ? 'Ẩn lời giải' : 'Xem gợi ý & lời giải'}
          </button>
        </div>
        {showAnswers && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <div className="font-bold text-slate-900 mb-1">
                1. Vai trò của chất làm chậm và thanh điều khiển trong lò phản
                ứng?
              </div>
              Chất làm chậm (nước nhẹ, nước nặng, than chì) giảm tốc độ neutron
              nhanh thành neutron nhiệt để tăng xác suất phân hạch{' '}
              <LatexText text="${}^{235}_{92}\mathrm{U}$" />. Thanh điều khiển
              chứa Bo hoặc Cadmium hấp thụ neutron dư thừa nhằm giữ{' '}
              <LatexText text="$k_{\text{eff}} = 1$" />.
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200">
              <div className="font-bold text-slate-900 mb-1">
                2. Quy đổi năng lượng 1 phân hạch (~200 MeV) sang đơn vị Joule:
              </div>
              Với <LatexText text="$1\ \mathrm{eV} = 1.602176634\times 10^{-19}\ \mathrm{J}$" />
              , mỗi phân hạch toả ra{' '}
              <LatexText text="$E \approx 200\times 10^6 \times 1.602\times 10^{-19} \approx 3.204\times 10^{-11}\ \mathrm{J}$" />.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
