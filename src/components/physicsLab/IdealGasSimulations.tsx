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
  ReferenceDot,
} from 'recharts';
import { calculateIdealGasState } from './physicsEngine';
import { PhysicsExperimentId } from './physicsCatalog';
import { MathRenderer } from '../common/MathRenderer';

interface IdealGasSimProps {
  experimentId: PhysicsExperimentId;
}

interface GasParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const GAS_SPECIES = [
  { id: 'he', name: 'Heli (He — M = 4 g/mol)', molarMass: 0.004 },
  { id: 'n2', name: 'Nitơ / Không khí (N₂ — M = 28 g/mol)', molarMass: 0.028 },
  { id: 'o2', name: 'Ôxi (O₂ — M = 32 g/mol)', molarMass: 0.032 },
  { id: 'co2', name: 'Khí Cacbonic (CO₂ — M = 44 g/mol)', molarMass: 0.044 },
];

export const IdealGasSimulations: React.FC<IdealGasSimProps> = ({ experimentId }) => {
  const solveMode: 'P' | 'V' | 'T' | 'n' =
    experimentId === 'exp_16_charles_law' ? 'V' : 'P';

  const [targetVar, setTargetVar] = useState<'P' | 'V' | 'T' | 'n'>(solveMode);
  const [graphMode, setGraphMode] = useState<'pv_boyle' | 'vt_charles' | 'pt_gay_lussac'>(
    experimentId === 'exp_16_charles_law' ? 'vt_charles' : 'pv_boyle'
  );
  const [P_kPa, setP_kPa] = useState<number>(101.3);
  const [V_L, setV_L] = useState<number>(20);
  const [T_K, setT_K] = useState<number>(300);
  const [n_mol, setN_mol] = useState<number>(1.0);
  const [molarMass, setMolarMass] = useState<number>(0.028);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [tickCount, setTickCount] = useState<number>(0);

  useEffect(() => {
    if (experimentId === 'exp_16_charles_law') {
      setTargetVar('V');
      setGraphMode('vt_charles');
    } else if (experimentId === 'exp_15_boyle_law') {
      setTargetVar('P');
      setGraphMode('pv_boyle');
    } else if (experimentId === 'exp_14_kinetic_gas_model') {
      setTargetVar('P');
      setGraphMode('pv_boyle');
    }
  }, [experimentId]);

  const gasState = useMemo(
    () =>
      calculateIdealGasState({
        solveFor: experimentId === 'exp_17_ideal_gas_equation' ? targetVar : solveMode,
        P_kPa,
        V_L,
        T_K,
        n_mol,
        molarMassKgPerMol: molarMass,
      }),
    [experimentId, targetVar, solveMode, P_kPa, V_L, T_K, n_mol, molarMass]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setTickCount(c => c + 1);
    }, 45);
    return () => clearInterval(id);
  }, [isPlaying]);

  const clampedVL = Math.max(5, Math.min(50, gasState.V_L));
  const chamberTopY = 215 - (clampedVL / 50) * 165;
  const chamberHeight = 215 - chamberTopY;

  const particleCount = Math.min(48, Math.max(8, Math.round(gasState.n_mol * 20)));
  const speedFactor = Math.sqrt(gasState.T_K / 300) * Math.sqrt(0.028 / molarMass) * 5.2;

  const particles: GasParticle[] = useMemo(() => {
    const arr: GasParticle[] = [];
    const w = 190;
    const h = Math.max(25, chamberHeight - 14);
    for (let i = 0; i < particleCount; i++) {
      const angle = (i * 137.5 * Math.PI) / 180;
      const vx = Math.cos(angle) * speedFactor;
      const vy = Math.sin(angle) * speedFactor;
      const rawX = (i * 29 + Math.abs(vx) * tickCount) % (2 * w);
      const px = 65 + (rawX <= w ? rawX : 2 * w - rawX);
      const rawY = (i * 19 + Math.abs(vy) * tickCount) % (2 * h);
      const py = chamberTopY + 7 + (rawY <= h ? rawY : 2 * h - rawY);
      arr.push({ x: px, y: py, vx, vy });
    }
    return arr;
  }, [particleCount, speedFactor, tickCount, chamberTopY, chamberHeight]);

  // 1. Isothermal curve p(V) at constant T (Boyle's Law)
  const pvCurveData = useMemo(() => {
    const pts = [];
    for (let v = 5; v <= 45; v += 2) {
      const st = calculateIdealGasState({
        solveFor: 'P',
        V_L: v,
        T_K: gasState.T_K,
        n_mol: gasState.n_mol,
        molarMassKgPerMol: molarMass,
      });
      pts.push({
        V: v,
        P: Number(st.P_kPa.toFixed(1)),
      });
    }
    return pts;
  }, [gasState.T_K, gasState.n_mol, molarMass]);

  // 2. Isobaric curve V(T) at constant P (Charles's Law)
  const vtCurveData = useMemo(() => {
    const pts = [];
    for (let temp = 100; temp <= 600; temp += 25) {
      const st = calculateIdealGasState({
        solveFor: 'V',
        P_kPa: gasState.P_kPa,
        T_K: temp,
        n_mol: gasState.n_mol,
        molarMassKgPerMol: molarMass,
      });
      pts.push({
        T: temp,
        V: Number(st.V_L.toFixed(2)),
      });
    }
    return pts;
  }, [gasState.P_kPa, gasState.n_mol, molarMass]);

  // 3. Isochoric curve p(T) at constant V (Gay-Lussac's Law)
  const ptCurveData = useMemo(() => {
    const pts = [];
    for (let temp = 100; temp <= 600; temp += 25) {
      const st = calculateIdealGasState({
        solveFor: 'P',
        V_L: gasState.V_L,
        T_K: temp,
        n_mol: gasState.n_mol,
        molarMassKgPerMol: molarMass,
      });
      pts.push({
        T: temp,
        P: Number(st.P_kPa.toFixed(1)),
      });
    }
    return pts;
  }, [gasState.V_L, gasState.n_mol, molarMass]);

  const activeSolveVar =
    experimentId === 'exp_17_ideal_gas_equation' ? targetVar : solveMode;

  const activeChartType =
    experimentId === 'exp_16_charles_law'
      ? 'vt_charles'
      : experimentId === 'exp_15_boyle_law'
      ? 'pv_boyle'
      : graphMode;

  const handleReset = () => {
    setP_kPa(101.3);
    setV_L(20);
    setT_K(300);
    setN_mol(1.0);
    setMolarMass(0.028);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                {experimentId === 'exp_14_kinetic_gas_model'
                  ? 'Mô hình động học phân tử chất khí — Va chạm đàn hồi & Áp suất khí'
                  : experimentId === 'exp_15_boyle_law'
                  ? `Định luật Boyle (Đẳng nhiệt T = ${gasState.T_K.toFixed(0)} K): p·V = ${gasState.pvProductJ.toFixed(0)} J = const`
                  : experimentId === 'exp_16_charles_law'
                  ? `Định luật Charles (Đẳng áp p = ${gasState.P_kPa.toFixed(1)} kPa): V/T = ${(gasState.V_L / gasState.T_K).toFixed(4)} L/K = const`
                  : `Phương trình trạng thái Khí lý tưởng: p·V = n·R·T (Đang giải tìm ${activeSolveVar} | p/T = ${(gasState.P_kPa / gasState.T_K).toFixed(3)} kPa/K)`}
              </span>
              <h4 className="text-sm font-semibold text-white tabular-nums">
                p = {gasState.P_kPa.toFixed(1)} kPa ({gasState.P_atm.toFixed(2)} atm) · V = {gasState.V_L.toFixed(2)} L · T = {gasState.T_K.toFixed(0)} K ({gasState.T_C.toFixed(1)} °C)
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying(p => !p)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng hạt' : 'Chạy mô phỏng hạt'}</span>
              </button>
              <button
                onClick={handleReset}
                title="Đặt lại trạng thái chuẩn"
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Graph Mode Switcher for PV=nRT / Gay-Lussac / Boyle / Charles */}
          {(experimentId === 'exp_17_ideal_gas_equation' ||
            experimentId === 'exp_14_kinetic_gas_model') && (
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
              <button
                onClick={() => setGraphMode('pv_boyle')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeChartType === 'pv_boyle'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Đồ thị Đẳng nhiệt p(V) — Boyle
              </button>
              <button
                onClick={() => setGraphMode('vt_charles')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeChartType === 'vt_charles'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Đồ thị Đẳng áp V(T) — Charles
              </button>
              <button
                onClick={() => {
                  setGraphMode('pt_gay_lussac');
                  if (experimentId === 'exp_17_ideal_gas_equation') {
                    setTargetVar('P');
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeChartType === 'pt_gay_lussac'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Đồ thị Đẳng tích p(T) — Gay-Lussac
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Piston Cylinder Chamber SVG */}
            <div className="md:col-span-5 bg-slate-950 rounded-xl border border-slate-800 p-3">
              <svg viewBox="0 0 320 250" className="w-full h-56 select-none">
                <rect
                  x="60"
                  y="35"
                  width="200"
                  height="185"
                  fill="#0f172a"
                  stroke="#64748b"
                  strokeWidth="3"
                />
                <rect
                  x="62"
                  y={chamberTopY - 12}
                  width="196"
                  height="12"
                  fill="#94a3b8"
                  stroke="#e2e8f0"
                  strokeWidth="1.5"
                />
                <rect
                  x="152"
                  y="12"
                  width="16"
                  height={Math.max(5, chamberTopY - 24)}
                  fill="#64748b"
                />

                {particles.map((pt, idx) => (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r="4.5"
                    fill={gasState.T_K > 380 ? '#f43f5e' : gasState.T_K > 260 ? '#10b981' : '#38bdf8'}
                  />
                ))}

                <text x="160" y="238" fill="#cbd5e1" fontSize="11" fontWeight="700" textAnchor="middle">
                  V = {gasState.V_L.toFixed(1)} L | T = {gasState.T_K.toFixed(0)} K | n = {gasState.n_mol.toFixed(2)} mol
                </text>
              </svg>
            </div>

            {/* Synchronized Thermodynamic Graph (P-V, V-T, or P-T) */}
            <div className="md:col-span-7 bg-slate-950 rounded-xl border border-slate-800 p-3">
              {activeChartType === 'vt_charles' ? (
                <>
                  <h5 className="text-xs font-bold text-slate-300 mb-1">
                    Đường đẳng áp V(T) — Định luật Charles (p = {gasState.P_kPa.toFixed(1)} kPa, V/T = const)
                  </h5>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={vtCurveData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="T" unit="K" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                        <YAxis unit="L" tick={{ fontSize: 10, fill: '#94a3b8' }} width={40} />
                        <Tooltip />
                        <Line type="monotone" dataKey="V" stroke="#10b981" strokeWidth={2.5} dot={false} name="Thể tích V (L)" />
                        <ReferenceDot
                          x={Number(Math.round(gasState.T_K / 25) * 25)}
                          y={Number(gasState.V_L.toFixed(2))}
                          r={5.5}
                          fill="#fbbf24"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : activeChartType === 'pt_gay_lussac' ? (
                <>
                  <h5 className="text-xs font-bold text-slate-300 mb-1">
                    Đường đẳng tích p(T) — Định luật Gay-Lussac (V = {gasState.V_L.toFixed(1)} L, p/T = const)
                  </h5>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={ptCurveData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="T" unit="K" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                        <YAxis unit="kPa" tick={{ fontSize: 10, fill: '#94a3b8' }} width={46} />
                        <Tooltip />
                        <Line type="monotone" dataKey="P" stroke="#f59e0b" strokeWidth={2.5} dot={false} name="Áp suất p (kPa)" />
                        <ReferenceDot
                          x={Number(Math.round(gasState.T_K / 25) * 25)}
                          y={Number(gasState.P_kPa.toFixed(1))}
                          r={5.5}
                          fill="#fbbf24"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <>
                  <h5 className="text-xs font-bold text-slate-300 mb-1">
                    Đường đẳng nhiệt p(V) — Định luật Boyle (T = {gasState.T_K.toFixed(0)} K, p·V = const)
                  </h5>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={pvCurveData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="V" unit="L" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                        <YAxis unit="kPa" tick={{ fontSize: 10, fill: '#94a3b8' }} width={46} />
                        <Tooltip />
                        <Line type="monotone" dataKey="P" stroke="#38bdf8" strokeWidth={2.5} dot={false} name="Áp suất p (kPa)" />
                        <ReferenceDot
                          x={Number(Math.round(gasState.V_L / 2) * 2)}
                          y={Number(gasState.P_kPa.toFixed(1))}
                          r={5.5}
                          fill="#fbbf24"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Áp suất khí (p)</div>
              <div className="text-sm font-bold text-sky-400 font-mono tabular-nums">
                {gasState.P_kPa.toFixed(2)} kPa
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">
                <MathRenderer content="Tốc độ căn quân phương (v_rms)" />
              </div>
              <div className="text-sm font-bold text-emerald-400 font-mono tabular-nums">
                {gasState.vRms.toFixed(1)} m/s
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">
                <MathRenderer content="Động năng TB ($\bar{E}_{\text{đ}} = \frac{3}{2} k_B T$)" />
              </div>
              <div className="text-sm font-bold text-amber-400 font-mono tabular-nums">
                {(gasState.avgKineticEnergyJ * 1e21).toFixed(2)}×10⁻²¹ J
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Tích p·V = nRT</div>
              <div className="text-sm font-bold text-rose-400 font-mono tabular-nums">
                {gasState.pvProductJ.toFixed(1)} J
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-emerald-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số Trạng thái Khí (PV = nRT)</h4>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Loại phân tử khí (Khối lượng mol M):
            </label>
            <select
              value={molarMass}
              onChange={e => setMolarMass(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              {GAS_SPECIES.map(sp => (
                <option key={sp.id} value={sp.molarMass}>
                  {sp.name}
                </option>
              ))}
            </select>
          </div>

          {experimentId === 'exp_17_ideal_gas_equation' && (
            <div>
              <span className="text-xs font-semibold text-slate-700 block mb-1.5">
                Chọn đại lượng cần tính tự động:
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(['P', 'V', 'T', 'n'] as const).map(v => (
                  <button
                    key={v}
                    onClick={() => setTargetVar(v)}
                    className={`py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      targetVar === v
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Tìm {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={activeSolveVar === 'V' ? 'opacity-60 pointer-events-none' : ''}>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>
                Thể tích bình chứa V (L){' '}
                {activeSolveVar === 'V'
                  ? '[Đang tính theo T]'
                  : activeChartType === 'pt_gay_lussac'
                  ? '[Giữ V = const cho Đẳng tích]'
                  : ''}
              </span>
              <span className="font-mono text-emerald-700 tabular-nums">{gasState.V_L.toFixed(2)} L</span>
            </div>
            <input
              type="range"
              min={5}
              max={45}
              step={0.5}
              value={gasState.V_L}
              onChange={e => setV_L(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div className={activeSolveVar === 'T' ? 'opacity-60 pointer-events-none' : ''}>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>
                Nhiệt độ tuyệt đối T (Kelvin){' '}
                {experimentId === 'exp_15_boyle_law'
                  ? '[Đường đẳng nhiệt T]'
                  : activeSolveVar === 'T'
                  ? '[Đang tính]'
                  : ''}
              </span>
              <span className="font-mono text-rose-600 tabular-nums">
                {gasState.T_K.toFixed(0)} K ({gasState.T_C.toFixed(0)} °C)
              </span>
            </div>
            <input
              type="range"
              min={120}
              max={600}
              step={5}
              disabled={activeSolveVar === 'T'}
              value={gasState.T_K}
              onChange={e => setT_K(Number(e.target.value))}
              className="w-full accent-rose-600 cursor-pointer"
            />
          </div>

          <div className={activeSolveVar === 'P' ? 'opacity-60 pointer-events-none' : ''}>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>
                Áp suất chất khí p (kPa){' '}
                {activeSolveVar === 'P'
                  ? '[Đang tính]'
                  : experimentId === 'exp_16_charles_law'
                  ? '[Đẳng áp p = const]'
                  : ''}
              </span>
              <span className="font-mono text-sky-700 tabular-nums">{gasState.P_kPa.toFixed(1)} kPa</span>
            </div>
            <input
              type="range"
              min={30}
              max={350}
              step={2}
              value={gasState.P_kPa}
              onChange={e => setP_kPa(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          <div className={activeSolveVar === 'n' ? 'opacity-60 pointer-events-none' : ''}>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Số mol khí n (mol) {activeSolveVar === 'n' ? '[Đang tính]' : ''}</span>
              <span className="font-mono text-amber-700 tabular-nums">{gasState.n_mol.toFixed(2)} mol</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.1}
              value={gasState.n_mol}
              onChange={e => setN_mol(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
