import React, { useState, useEffect, useMemo } from 'react';
import { Play, Pause, RotateCcw, Sliders } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceDot,
  Legend,
} from 'recharts';
import {
  calculateThermalEquilibrium,
  calculateThermalExpansion,
  calculatePhaseChangeState,
  PHASE_CHANGE_SUBSTANCES,
  SubstanceThermalSpec,
} from './physicsEngine';
import { PhysicsExperimentId } from './physicsCatalog';
import { MathRenderer } from '../common/MathRenderer';

interface ThermalSimProps {
  experimentId: PhysicsExperimentId;
}

// ============================================================================
// EXPERIMENT 11: HEAT TRANSFER & THERMAL EQUILIBRIUM
// ============================================================================
const ThermalEquilibriumSim: React.FC = () => {
  const [m1, setM1] = useState<number>(1.5); // kg
  const [c1, setC1] = useState<number>(880); // Aluminum J/(kg.K)
  const [T1, setT1] = useState<number>(95); // °C
  const [m2, setM2] = useState<number>(1.0); // kg
  const [c2, setC2] = useState<number>(4180); // Water J/(kg.K)
  const [T2, setT2] = useState<number>(20); // °C
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const eq = useMemo(
    () =>
      calculateThermalEquilibrium({
        m1,
        c1,
        T1,
        m2,
        c2,
        T2,
        t,
      }),
    [m1, c1, T1, m2, c2, T2, t]
  );

  const maxTime = useMemo(() => Math.max(30, Math.ceil(eq.tauSeconds * 5)), [eq.tauSeconds]);

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * (maxTime / 10);
      last = now;
      setT(prev => {
        if (prev + dt >= maxTime) {
          setIsPlaying(false);
          return maxTime;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, maxTime]);

  const curveData = useMemo(() => {
    const pts = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const ti = (maxTime * i) / steps;
      const st = calculateThermalEquilibrium({ m1, c1, T1, m2, c2, T2, t: ti });
      pts.push({
        t: Number(ti.toFixed(1)),
        T1: Number(st.T1AtTime.toFixed(2)),
        T2: Number(st.T2AtTime.toFixed(2)),
        Tcb: Number(st.equilibriumTemp.toFixed(2)),
      });
    }
    return pts;
  }, [m1, c1, T1, m2, c2, T2, maxTime]);

  const tempDiff = Math.abs(eq.T1AtTime - eq.T2AtTime);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
                <MathRenderer content="Bình nhiệt lượng kế cô lập — Phương trình cân bằng nhiệt Q_tỏa = Q_thu" />
              </span>
              <h4 className="text-sm font-semibold text-white">
                <MathRenderer content={`Nhiệt độ cân bằng lý thuyết: T_cb = ${eq.equilibriumTemp.toFixed(2)} °C | Nhiệt lượng trao đổi Q = ${eq.heatTransferredKJ.toFixed(2)} kJ`} />
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (t >= maxTime) setT(0);
                  setIsPlaying(p => !p);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Tiếp xúc nhiệt'}</span>
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setT(0);
                }}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 680 240" className="w-full h-56 select-none">
              <rect
                x="110"
                y="25"
                width="460"
                height="190"
                rx="16"
                fill="#0f172a"
                stroke="#475569"
                strokeWidth="3"
              />

              <rect
                x="145"
                y="55"
                width="175"
                height="130"
                rx="10"
                fill={eq.T1AtTime > eq.T2AtTime + 0.5 ? '#e11d48' : '#0284c7'}
                fillOpacity={0.85}
                stroke="#fda4af"
                strokeWidth="2"
              />
              <text x="232" y="95" fill="#fff" fontSize="13" fontWeight="800" textAnchor="middle">
                Vật 1 (m₁ = {m1}kg)
              </text>
              <text x="232" y="116" fill="#fecdd3" fontSize="11" textAnchor="middle">
                c₁ = {c1} J/(kg·K)
              </text>
              <text x="232" y="148" fill="#fff" fontSize="18" fontWeight="800" textAnchor="middle">
                T₁ = {eq.T1AtTime.toFixed(1)} °C
              </text>

              <rect
                x="360"
                y="55"
                width="175"
                height="130"
                rx="10"
                fill={eq.T2AtTime > eq.T1AtTime + 0.5 ? '#e11d48' : '#0284c7'}
                fillOpacity={0.85}
                stroke="#bae6fd"
                strokeWidth="2"
              />
              <text x="447" y="95" fill="#fff" fontSize="13" fontWeight="800" textAnchor="middle">
                Vật 2 (m₂ = {m2}kg)
              </text>
              <text x="447" y="116" fill="#bae6fd" fontSize="11" textAnchor="middle">
                c₂ = {c2} J/(kg·K)
              </text>
              <text x="447" y="148" fill="#fff" fontSize="18" fontWeight="800" textAnchor="middle">
                T₂ = {eq.T2AtTime.toFixed(1)} °C
              </text>

              {tempDiff > 0.3 ? (
                <g>
                  <line
                    x1={T1 > T2 ? 322 : 358}
                    y1="120"
                    x2={T1 > T2 ? 356 : 324}
                    y2="120"
                    stroke="#fbbf24"
                    strokeWidth="4"
                  />
                  <text
                    x="340"
                    y="45"
                    fill="#fbbf24"
                    fontSize="11"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    Dòng nhiệt Q ({T1 > T2 ? 'Vật 1 → Vật 2' : 'Vật 2 → Vật 1'})
                  </text>
                </g>
              ) : (
                <text
                  x="340"
                  y="45"
                  fill="#34d399"
                  fontSize="12"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  ✓ ĐÃ ĐẠT CÂN BẰNG NHIỆT (T₁ = T₂ = {eq.equilibriumTemp.toFixed(2)} °C)
                </text>
              )}
            </svg>
          </div>

          <div className="bg-slate-950 rounded-xl p-3 border border-slate-800 mt-4">
            <h5 className="text-xs font-bold text-slate-300 mb-2">
              <MathRenderer content={`Đồ thị hội tụ nhiệt độ theo thời gian T₁(t) và T₂(t) → T_cb = ${eq.equilibriumTemp.toFixed(2)} °C`} />
            </h5>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={curveData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="t" unit="s" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis unit="°C" tick={{ fontSize: 10, fill: '#94a3b8' }} width={42} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={Number(eq.equilibriumTemp.toFixed(2))} stroke="#fbbf24" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="T1" stroke="#f43f5e" strokeWidth={2.5} dot={false} name="Nhiệt độ Vật 1 (T₁)" />
                  <Line type="monotone" dataKey="T2" stroke="#38bdf8" strokeWidth={2.5} dot={false} name="Nhiệt độ Vật 2 (T₂)" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-rose-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số hai vật trao đổi nhiệt</h4>
          </div>

          <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-900">Vật 1 (m₁, c₁, T₁)</span>
              <select
                value={c1}
                onChange={e => {
                  setT(0);
                  setC1(Number(e.target.value));
                }}
                className="text-[11px] bg-white border border-rose-200 rounded-lg px-2 py-0.5 font-semibold text-rose-800"
              >
                <option value={880}>Nhôm (880 J/kg·K)</option>
                <option value={380}>Đồng (380 J/kg·K)</option>
                <option value={460}>Thép/Sắt (460 J/kg·K)</option>
                <option value={4180}>Nước (4180 J/kg·K)</option>
              </select>
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-700">
                <span>Khối lượng m₁</span>
                <span className="font-mono font-bold">{m1.toFixed(1)} kg</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={5}
                step={0.1}
                value={m1}
                onChange={e => {
                  setT(0);
                  setM1(Number(e.target.value));
                }}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-700">
                <span>Nhiệt độ ban đầu T₁</span>
                <span className="font-mono font-bold text-rose-700">{T1} °C</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={T1}
                onChange={e => {
                  setT(0);
                  setT1(Number(e.target.value));
                }}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-900">Vật 2 (m₂, c₂, T₂)</span>
              <select
                value={c2}
                onChange={e => {
                  setT(0);
                  setC2(Number(e.target.value));
                }}
                className="text-[11px] bg-white border border-sky-200 rounded-lg px-2 py-0.5 font-semibold text-sky-800"
              >
                <option value={4180}>Nước (4180 J/kg·K)</option>
                <option value={880}>Nhôm (880 J/kg·K)</option>
                <option value={380}>Đồng (380 J/kg·K)</option>
                <option value={460}>Thép/Sắt (460 J/kg·K)</option>
              </select>
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-700">
                <span>Khối lượng m₂</span>
                <span className="font-mono font-bold">{m2.toFixed(1)} kg</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={5}
                step={0.1}
                value={m2}
                onChange={e => {
                  setT(0);
                  setM2(Number(e.target.value));
                }}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-700">
                <span>Nhiệt độ ban đầu T₂</span>
                <span className="font-mono font-bold text-sky-700">{T2} °C</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={T2}
                onChange={e => {
                  setT(0);
                  setT2(Number(e.target.value));
                }}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Nhiệt dung C₁ = m₁c₁:</span>
              <span className="font-mono font-bold text-slate-800">{eq.C1.toFixed(0)} J/K</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Nhiệt dung C₂ = m₂c₂:</span>
              <span className="font-mono font-bold text-slate-800">{eq.C2.toFixed(0)} J/K</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-slate-200">
              <span className="text-slate-700 font-semibold">Nhiệt lượng trao đổi Q:</span>
              <span className="font-mono font-bold text-rose-600">
                {eq.heatTransferredJ.toFixed(0)} J ({eq.heatTransferredKJ.toFixed(2)} kJ)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT 12: LINEAR THERMAL EXPANSION OF SOLIDS
// ============================================================================
const MATERIALS = [
  { id: 'aluminum', name: 'Nhôm (Al)', alpha: 23e-6, color: '#38bdf8' },
  { id: 'copper', name: 'Đồng (Cu)', alpha: 17e-6, color: '#f97316' },
  { id: 'steel', name: 'Thép (Fe)', alpha: 12e-6, color: '#94a3b8' },
  { id: 'glass', name: 'Thủy tinh Pyrex', alpha: 3.2e-6, color: '#2dd4bf' },
  { id: 'invar', name: 'Hợp kim Invar', alpha: 1.2e-6, color: '#a855f7' },
];

const ThermalExpansionSim: React.FC = () => {
  const [L0, setL0] = useState<number>(2.0); // m
  const [T0] = useState<number>(20); // °C
  const [TFinal, setTFinal] = useState<number>(220); // °C
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('aluminum');

  const selectedMat =
    MATERIALS.find(m => m.id === selectedMaterialId) || MATERIALS[0];

  const exp = useMemo(
    () =>
      calculateThermalExpansion({
        L0,
        T0,
        TFinal,
        alpha: selectedMat.alpha,
      }),
    [L0, T0, TFinal, selectedMat.alpha]
  );

  const visualDeltaPx = Math.max(-40, Math.min(120, exp.deltaLMillimeters * 9));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
            Sự nở dài vì nhiệt của vật rắn — ΔL = α · L₀ · ΔT
          </span>
          <h4 className="text-sm font-semibold text-white mt-0.5">
            {selectedMat.name} (α = {(selectedMat.alpha * 1e6).toFixed(1)}×10⁻⁶ K⁻¹): Độ nở dài ΔL = {exp.deltaLMillimeters.toFixed(3)} mm
          </h4>
        </div>

        <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 my-4">
          <svg viewBox="0 0 680 250" className="w-full h-56 select-none">
            <rect x="45" y="40" width="18" height="170" fill="#475569" />

            <line
              x1="63"
              y1="65"
              x2="463"
              y2="65"
              stroke="#94a3b8"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <text x="263" y="55" fill="#cbd5e1" fontSize="11" fontWeight="700" textAnchor="middle">
              Chiều dài ban đầu L₀ = {L0.toFixed(2)} m (ở T₀ = {T0}°C)
            </text>

            <rect
              x="63"
              y="82"
              width={400}
              height="32"
              fill={selectedMat.color}
              opacity="0.85"
            />
            {visualDeltaPx > 0 && (
              <rect
                x="463"
                y="82"
                width={visualDeltaPx}
                height="32"
                fill="#f43f5e"
                stroke="#fda4af"
                strokeWidth="1.5"
              />
            )}
            <text
              x={463 + Math.max(25, visualDeltaPx / 2)}
              y="74"
              fill="#fb7185"
              fontSize="11"
              fontWeight="800"
              textAnchor="middle"
            >
              ΔL = {exp.deltaLMillimeters.toFixed(2)} mm (Phóng đại trực quan)
            </text>

            <text x="63" y="142" fill="#94a3b8" fontSize="10" fontWeight="700">
              SO SÁNH ĐỘ NỞ DÀI ΔL GIỮA CÁC VẬT LIỆU CÙNG ĐIỀU KIỆN (L₀ = {L0}m, ΔT = {exp.deltaT}°C):
            </text>
            {MATERIALS.map((mat, idx) => {
              const mExp = calculateThermalExpansion({
                L0,
                T0,
                TFinal,
                alpha: mat.alpha,
              });
              const barPx = Math.max(4, Math.min(280, mExp.deltaLMillimeters * 22));
              const ry = 154 + idx * 18;
              return (
                <g key={mat.id}>
                  <text x="63" y={ry + 10} fill="#cbd5e1" fontSize="10" fontWeight="600">
                    {mat.name}
                  </text>
                  <rect x="195" y={ry} width={barPx} height="12" rx="3" fill={mat.color} />
                  <text
                    x={203 + barPx}
                    y={ry + 10}
                    fill="#f8fafc"
                    fontSize="10"
                    fontWeight="700"
                  >
                    +{mExp.deltaLMillimeters.toFixed(2)} mm
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Độ tăng nhiệt độ (ΔT)</div>
            <div className="text-sm font-bold text-amber-400 font-mono">{exp.deltaT} °C (K)</div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Độ nở dài (ΔL)</div>
            <div className="text-sm font-bold text-rose-400 font-mono">
              {exp.deltaLMillimeters.toFixed(3)} mm
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Chiều dài sau nung (L)</div>
            <div className="text-sm font-bold text-sky-400 font-mono">
              {exp.finalLength.toFixed(5)} m
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Độ biến dạng tỉ đối (ΔL/L₀)</div>
            <div className="text-sm font-bold text-emerald-400 font-mono">
              {exp.relativeStrainPercent.toFixed(4)} %
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="w-4 h-4 text-rose-600" />
          <h4 className="font-bold text-slate-800 text-sm">Thông số thanh rắn</h4>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1.5">
            Chọn vật liệu khảo sát:
          </label>
          <div className="space-y-1.5">
            {MATERIALS.map(mat => (
              <button
                key={mat.id}
                onClick={() => setSelectedMaterialId(mat.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedMaterialId === mat.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{mat.name}</span>
                <span className="font-mono opacity-80">
                  α = {(mat.alpha * 1e6).toFixed(1)}×10⁻⁶ K⁻¹
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Chiều dài ban đầu L₀ (m)</span>
            <span className="font-mono text-sky-700">{L0.toFixed(1)} m</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={10}
            step={0.5}
            value={L0}
            onChange={e => setL0(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Nhiệt độ sau khi đun nóng T (°C)</span>
            <span className="font-mono text-rose-600">{TFinal} °C</span>
          </div>
          <input
            type="range"
            min={20}
            max={500}
            step={10}
            value={TFinal}
            onChange={e => setTFinal(Number(e.target.value))}
            className="w-full accent-rose-600 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT 13: CHANGES OF STATE (MULTI-SUBSTANCE: WATER, ETHANOL, LEAD, N2)
// ============================================================================
const PhaseChangesSim: React.FC = () => {
  const [substanceId, setSubstanceId] = useState<SubstanceThermalSpec['id']>('water');
  const [mode, setMode] = useState<'heating' | 'cooling'>('heating');
  const [massKg, setMassKg] = useState<number>(0.5); // kg
  const [powerWatts, setPowerWatts] = useState<number>(2000); // W
  const [timeSeconds, setTimeSeconds] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const state = useMemo(
    () =>
      calculatePhaseChangeState({
        substanceId,
        massKg,
        powerWatts,
        timeSeconds,
        mode,
      }),
    [substanceId, massKg, powerWatts, timeSeconds, mode]
  );

  const totalSimTime = Math.max(10, Math.ceil(state.totalDurationSeconds));

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * (totalSimTime / 14);
      last = now;
      setTimeSeconds(prev => {
        if (prev + dt >= totalSimTime) {
          setIsPlaying(false);
          return totalSimTime;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalSimTime]);

  const chartData = useMemo(() => {
    const pts = [];
    const steps = 65;
    for (let i = 0; i <= steps; i++) {
      const ti = (totalSimTime * i) / steps;
      const st = calculatePhaseChangeState({
        substanceId,
        massKg,
        powerWatts,
        timeSeconds: ti,
        mode,
      });
      pts.push({
        t: Number(ti.toFixed(0)),
        T: Number(st.currentTempC.toFixed(1)),
      });
    }
    return pts;
  }, [substanceId, massKg, powerWatts, totalSimTime, mode]);

  // Generate 24 microscopic particles positioned according to phase
  const particles = useMemo(() => {
    const list: { cx: number; cy: number; r: number }[] = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const idx = row * 6 + col;
        if (state.phase === 'solid' || (state.phase === 'melting' && idx / 24 > state.phaseProgress)) {
          const jitter = Math.sin(timeSeconds * 0.4 + idx) * 2;
          list.push({
            cx: 105 + col * 24 + jitter,
            cy: 125 + row * 22 + jitter,
            r: 6.5,
          });
        } else if (
          state.phase === 'melting' ||
          state.phase === 'liquid' ||
          (state.phase === 'boiling' && idx / 24 > state.phaseProgress)
        ) {
          const dx = Math.sin(timeSeconds * 0.15 + idx * 1.7) * 14;
          const dy = Math.cos(timeSeconds * 0.18 + idx * 2.1) * 6;
          list.push({
            cx: 95 + col * 26 + dx,
            cy: 140 + row * 16 + dy,
            r: 6,
          });
        } else {
          const gx = 75 + ((idx * 37 + timeSeconds * 1.9) % 175);
          const gy = 45 + ((idx * 53 + timeSeconds * 2.3) % 145);
          list.push({ cx: gx, cy: gy, r: 5 });
        }
      }
    }
    return list;
  }, [state.phase, state.phaseProgress, timeSeconds]);

  const sub = state.substance;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
              <MathRenderer content={`Mô phỏng Chuyển thể của ${sub.nameVi} (T_nc = ${sub.meltingTempC}°C | T_s = ${sub.boilingTempC}°C)`} />
            </span>
            <h4 className="text-sm font-semibold text-white">{state.processLabelVi}</h4>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (timeSeconds >= totalSimTime) setTimeSeconds(0);
                setIsPlaying(p => !p);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'Tạm dừng' : mode === 'heating' ? 'Đun nóng' : 'Làm lạnh'}</span>
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setTimeSeconds(0);
              }}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Microscopic Particle Vessel */}
          <div className="md:col-span-5 bg-slate-950 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 320 230" className="w-full h-52 select-none">
              <rect
                x="60"
                y="30"
                width="200"
                height="175"
                rx="10"
                fill="#0f172a"
                stroke="#64748b"
                strokeWidth="2.5"
              />
              {particles.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.cx}
                  cy={pt.cy}
                  r={pt.r}
                  fill={
                    state.phase === 'solid'
                      ? '#38bdf8'
                      : state.phase === 'melting'
                      ? '#2dd4bf'
                      : state.phase === 'liquid'
                      ? '#0284c7'
                      : '#f43f5e'
                  }
                  stroke="#e0f2fe"
                  strokeWidth="1"
                />
              ))}
              <text x="160" y="222" fill={mode === 'heating' ? '#f97316' : '#38bdf8'} fontSize="11" fontWeight="700" textAnchor="middle">
                {mode === 'heating' ? `🔥 Cấp nhiệt P = ${powerWatts} W` : `❄️ Thu nhiệt làm lạnh P = ${powerWatts} W`}
              </text>
            </svg>
          </div>

          {/* Phase Change T-t Curve */}
          <div className="md:col-span-7 bg-slate-950 rounded-xl border border-slate-800 p-3">
            <h5 className="text-xs font-bold text-slate-300 mb-1">
              Đồ thị T(t) của {sub.formula} — Bậc thang tại {sub.meltingTempC}°C & {sub.boilingTempC}°C
            </h5>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="t" unit="s" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis
                    domain={[sub.defaultInitialTempC - 10, sub.maxGasTempC + 10]}
                    unit="°C"
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    width={46}
                  />
                  <Tooltip />
                  <ReferenceLine y={sub.meltingTempC} stroke="#38bdf8" strokeDasharray="3 3" />
                  <ReferenceLine y={sub.boilingTempC} stroke="#f43f5e" strokeDasharray="3 3" />
                  <Line type="monotone" dataKey="T" stroke="#fbbf24" strokeWidth={2.5} dot={false} name="Nhiệt độ (°C)" />
                  <ReferenceDot
                    x={Number(timeSeconds.toFixed(0))}
                    y={Number(state.currentTempC.toFixed(1))}
                    r={5}
                    fill="#f43f5e"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Nhiệt độ hiện tại (T)</div>
            <div className="text-sm font-bold text-amber-400 font-mono">
              {state.currentTempC.toFixed(1)} °C ({state.currentTempK.toFixed(1)} K)
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Nhiệt lượng trao đổi (Q)</div>
            <div className="text-sm font-bold text-rose-400 font-mono">
              {state.heatSuppliedKJ.toFixed(1)} kJ
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">
              <MathRenderer content={`Q_nc = m·λ (ở ${sub.meltingTempC}°C)`} />
            </div>
            <div className="text-sm font-bold text-sky-400 font-mono">
              {(state.qMeltingLatentJ / 1000).toFixed(1)} kJ
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">
              <MathRenderer content={`Q_hh = m·L (ở ${sub.boilingTempC}°C)`} />
            </div>
            <div className="text-sm font-bold text-emerald-400 font-mono">
              {(state.qBoilingLatentJ / 1000).toFixed(1)} kJ
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="w-4 h-4 text-rose-600" />
          <h4 className="font-bold text-slate-800 text-sm">Chọn chất & Chế độ chuyển thể</h4>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1.5">
            Chất khảo sát (ở áp suất chuẩn 1 atm):
          </label>
          <select
            value={substanceId}
            onChange={e => {
              setIsPlaying(false);
              setTimeSeconds(0);
              setSubstanceId(e.target.value as SubstanceThermalSpec['id']);
            }}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
          >
            {Object.values(PHASE_CHANGE_SUBSTANCES).map(s => (
              <option key={s.id} value={s.id}>
                {s.nameVi} (nóng chảy {s.meltingTempC}°C, sôi {s.boilingTempC}°C)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setIsPlaying(false);
              setTimeSeconds(0);
              setMode('heating');
            }}
            className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
              mode === 'heating'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            🔥 Đun nóng (Nóng chảy/Sôi)
          </button>
          <button
            onClick={() => {
              setIsPlaying(false);
              setTimeSeconds(0);
              setMode('cooling');
            }}
            className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
              mode === 'cooling'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            ❄️ Làm lạnh (Ngưng tụ/Đông đặc)
          </button>
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Khối lượng mẫu chất m (kg)</span>
            <span className="font-mono text-sky-700">{massKg.toFixed(2)} kg</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={2.0}
            step={0.1}
            value={massKg}
            onChange={e => {
              setTimeSeconds(0);
              setMassKg(Number(e.target.value));
            }}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Công suất trao đổi nhiệt P (W)</span>
            <span className="font-mono text-rose-600">{powerWatts} W</span>
          </div>
          <input
            type="range"
            min={500}
            max={5000}
            step={250}
            value={powerWatts}
            onChange={e => {
              setTimeSeconds(0);
              setPowerWatts(Number(e.target.value));
            }}
            className="w-full accent-rose-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Thời gian t (s)</span>
            <span className="font-mono text-slate-800">
              {timeSeconds.toFixed(0)} / {totalSimTime} s
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={totalSimTime}
            step={1}
            value={timeSeconds}
            onChange={e => {
              setIsPlaying(false);
              setTimeSeconds(Number(e.target.value));
            }}
            className="w-full accent-slate-800 cursor-pointer"
          />
        </div>

        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
          <div className="font-bold text-slate-800">Thông số chuẩn của {sub.nameVi}:</div>
          <div><MathRenderer content={`• Nhiệt độ nóng chảy T_nc = ${sub.meltingTempC}°C (λ = ${(sub.latentMeltJPerKg / 1000).toFixed(1)} kJ/kg)`} /></div>
          <div><MathRenderer content={`• Nhiệt độ sôi T_s = ${sub.boilingTempC}°C (L = ${(sub.latentBoilJPerKg / 1000).toFixed(0)} kJ/kg)`} /></div>
        </div>
      </div>
    </div>
  );
};

export const ThermalSimulations: React.FC<ThermalSimProps> = ({ experimentId }) => {
  switch (experimentId) {
    case 'exp_11_thermal_equilibrium':
      return <ThermalEquilibriumSim />;
    case 'exp_12_thermal_expansion':
      return <ThermalExpansionSim />;
    case 'exp_13_phase_changes':
      return <PhaseChangesSim />;
    default:
      return <ThermalEquilibriumSim />;
  }
};
