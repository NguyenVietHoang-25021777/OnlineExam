import React, { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Sliders,
  Eye,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
  Legend,
} from 'recharts';
import {
  calculateLinearMotion,
  calculateInclinedPlane,
  calculateHorizontalProjectile,
  calculateObliqueProjectile,
  calculateNewtonDynamics,
} from './physicsEngine';
import { PhysicsExperimentId } from './physicsCatalog';
import { MathRenderer, renderSvgMathText } from '../common/MathRenderer';

interface MechanicsSimProps {
  experimentId: PhysicsExperimentId;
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
          x={x2 + 12 * Math.cos(angle)}
          y={y2 + 12 * Math.sin(angle) - 4}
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
// 1. UNIFORM & UNIFORMLY ACCELERATED LINEAR MOTION
// ============================================================================
const LinearMotionSim: React.FC = () => {
  const [x0, setX0] = useState<number>(0);
  const [v0, setV0] = useState<number>(8);
  const [a, setA] = useState<number>(2);
  const [maxT, setMaxT] = useState<number>(10);
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedScale, setSpeedScale] = useState<number>(1);

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;

    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * speedScale;
      last = now;
      setT(prev => {
        if (prev + dt >= maxT) {
          setIsPlaying(false);
          return maxT;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, maxT, speedScale]);

  const current = useMemo(
    () => calculateLinearMotion({ x0, v0, a, t }),
    [x0, v0, a, t]
  );

  const chartData = useMemo(() => {
    const pts = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const ti = (maxT * i) / steps;
      const res = calculateLinearMotion({ x0, v0, a, t: ti });
      pts.push({
        t: Number(ti.toFixed(2)),
        x: Number(res.x.toFixed(2)),
        v: Number(res.v.toFixed(2)),
        a: Number(res.a.toFixed(2)),
      });
    }
    return pts;
  }, [x0, v0, a, maxT]);

  const minX = Math.min(-20, x0 - 10, ...chartData.map(d => d.x));
  const maxX = Math.max(80, x0 + 30, ...chartData.map(d => d.x));
  const mapXToSvg = (val: number) => {
    const ratio = (val - minX) / Math.max(1, maxX - minX);
    return 50 + ratio * 600;
  };

  const cartSvgX = mapXToSvg(current.x);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Stage */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Quỹ đạo chuyển động thẳng (Trục tọa độ Ox)
              </span>
              <h4 className="text-sm font-semibold text-white">
                {current.motionType === 'uniform'
                  ? '● Chuyển động thẳng đều (a = 0 m/s²)'
                  : current.motionType === 'accelerated'
                  ? '▲ Chuyển động thẳng nhanh dần đều (a·v > 0)'
                  : current.motionType === 'decelerated'
                  ? '▼ Chuyển động thẳng chậm dần đều (a·v < 0)'
                  : '■ Vật đứng yên tức thời (v = 0 m/s)'}
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (t >= maxT) setT(0);
                  setIsPlaying(p => !p);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Chạy mô phỏng'}</span>
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setT(prev => Math.min(maxT, prev + 0.5));
                }}
                title="Bước tiến +0.5s"
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              >
                <StepForward className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setT(0);
                }}
                title="Đặt lại t = 0"
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-slate-950/90 rounded-xl border border-slate-800/80 p-3 overflow-hidden">
            <svg viewBox="0 0 700 225" className="w-full h-56 select-none">
              <defs>
                <pattern id="linearGrid" width="35" height="35" patternUnits="userSpaceOnUse">
                  <path d="M 35 0 L 0 0 0 35" fill="none" stroke="#1e293b" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="700" height="225" fill="url(#linearGrid)" />

              {/* Vector Legend */}
              <g transform="translate(20, 18)">
                <rect x="0" y="-12" width="310" height="22" rx="6" fill="#0f172a" stroke="#334155" />
                <circle cx="14" cy="-1" r="4" fill="#10b981" />
                <text x="24" y="3" fill="#cbd5e1" fontSize="10" fontWeight="600">
                  Vectơ vận tốc v⃗ (m/s)
                </text>
                <circle cx="150" cy="-1" r="4" fill="#f43f5e" />
                <text x="160" y="3" fill="#cbd5e1" fontSize="10" fontWeight="600">
                  Vectơ gia tốc a⃗ (m/s²)
                </text>
              </g>

              {/* Coordinate Axis Ox */}
              <line x1="30" y1="160" x2="675" y2="160" stroke="#64748b" strokeWidth="2.5" />
              <polygon points="675,160 665,155 665,165" fill="#64748b" />
              <text x="682" y="164" fill="#94a3b8" fontSize="12" fontWeight="700">
                x (m)
              </text>

              {[0, 0.2, 0.4, 0.6, 0.8, 1].map((frac, idx) => {
                const val = minX + frac * (maxX - minX);
                const sx = 50 + frac * 600;
                return (
                  <g key={idx}>
                    <line x1={sx} y1="155" x2={sx} y2="165" stroke="#94a3b8" strokeWidth="1.5" />
                    <text x={sx} y="180" fill="#94a3b8" fontSize="10" textAnchor="middle">
                      {val.toFixed(0)}m
                    </text>
                  </g>
                );
              })}

              {/* Initial Position x0 Marker */}
              <line
                x1={mapXToSvg(x0)}
                y1="105"
                x2={mapXToSvg(x0)}
                y2="160"
                stroke="#38bdf8"
                strokeDasharray="3 3"
                strokeWidth="1.5"
              />
              <text
                x={mapXToSvg(x0)}
                y="98"
                fill="#38bdf8"
                fontSize="10"
                fontWeight="600"
                textAnchor="middle"
              >
                x₀={x0}m
              </text>

              {/* Strobe ghost markers at 1s intervals */}
              {Array.from({ length: Math.floor(t) + 1 }, (_, sec) => {
                const pos = calculateLinearMotion({ x0, v0, a, t: sec }).x;
                const sx = mapXToSvg(pos);
                return (
                  <g key={sec}>
                    <circle cx={sx} cy="160" r="3.5" fill="#f59e0b" opacity="0.8" />
                    <text x={sx} y="200" fill="#fbbf24" fontSize="9" textAnchor="middle">
                      {sec}s
                    </text>
                  </g>
                );
              })}

              {/* Moving Experiment Cart */}
              <g transform={`translate(${cartSvgX}, 136)`}>
                <rect
                  x="-24"
                  y="-16"
                  width="48"
                  height="28"
                  rx="6"
                  fill="#0284c7"
                  stroke="#bae6fd"
                  strokeWidth="1.5"
                />
                <circle cx="-13" cy="16" r="6" fill="#334155" stroke="#cbd5e1" strokeWidth="2" />
                <circle cx="13" cy="16" r="6" fill="#334155" stroke="#cbd5e1" strokeWidth="2" />
                <text x="0" y="2" fill="#ffffff" fontSize="10" fontWeight="700" textAnchor="middle">
                  M
                </text>
              </g>

              {Math.abs(current.v) > 0.05 && (
                <SvgArrow
                  x1={cartSvgX}
                  y1={110}
                  x2={cartSvgX + Math.sign(current.v) * Math.min(115, Math.max(24, Math.abs(current.v) * 4))}
                  y2={110}
                  color="#10b981"
                  label={`v⃗ = ${current.v.toFixed(1)} m/s`}
                />
              )}

              {Math.abs(current.a) > 0.05 && (
                <SvgArrow
                  x1={cartSvgX}
                  y1={82}
                  x2={cartSvgX + Math.sign(current.a) * Math.min(95, Math.max(24, Math.abs(current.a) * 8))}
                  y2={82}
                  color="#f43f5e"
                  label={`a⃗ = ${current.a.toFixed(1)} m/s²`}
                />
              )}
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 mt-4">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Thời gian (t)</div>
              <div className="text-sm font-bold text-white font-mono">{current.t.toFixed(2)} s</div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Tọa độ (x)</div>
              <div className="text-sm font-bold text-sky-400 font-mono">{current.x.toFixed(2)} m</div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Độ dịch chuyển (Δx)</div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {current.displacement.toFixed(2)} m
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Quãng đường (s)</div>
              <div className="text-sm font-bold text-purple-400 font-mono">
                {current.distanceTraveled.toFixed(2)} m
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Vận tốc (v)</div>
              <div className="text-sm font-bold text-emerald-400 font-mono">
                {current.v.toFixed(2)} m/s
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Gia tốc (a)</div>
              <div className="text-sm font-bold text-rose-400 font-mono">
                {current.a.toFixed(2)} m/s²
              </div>
            </div>
          </div>
        </div>

        {/* Right: Parameter Controls */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h4 className="font-bold text-slate-800 text-sm">Thông số điều khiển (SI)</h4>
            </div>
            <div className="flex gap-1">
              {[0.5, 1, 2].map(spd => (
                <button
                  key={spd}
                  onClick={() => setSpeedScale(spd)}
                  className={`px-2 py-0.5 rounded text-xs font-semibold cursor-pointer ${
                    speedScale === spd
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center text-xs font-semibold text-slate-700 mb-1">
              <span>Tọa độ ban đầu x₀ (m)</span>
              <input
                type="number"
                value={x0}
                min={-50}
                max={50}
                step={1}
                onChange={e => setX0(Number(e.target.value) || 0)}
                className="w-20 text-right font-mono text-sky-700 border border-slate-200 rounded px-1.5 py-0.5"
              />
            </div>
            <input
              type="range"
              min={-20}
              max={40}
              step={1}
              value={x0}
              onChange={e => setX0(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between items-center text-xs font-semibold text-slate-700 mb-1">
              <span>Vận tốc ban đầu v₀ (m/s)</span>
              <input
                type="number"
                value={v0}
                min={-30}
                max={30}
                step={0.5}
                onChange={e => setV0(Number(e.target.value) || 0)}
                className="w-20 text-right font-mono text-emerald-700 border border-slate-200 rounded px-1.5 py-0.5"
              />
            </div>
            <input
              type="range"
              min={-15}
              max={25}
              step={0.5}
              value={v0}
              onChange={e => setV0(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between items-center text-xs font-semibold text-slate-700 mb-1">
              <span>Gia tốc a (m/s²)</span>
              <input
                type="number"
                value={a}
                min={-10}
                max={10}
                step={0.2}
                onChange={e => setA(Number(e.target.value) || 0)}
                className="w-20 text-right font-mono text-rose-600 border border-slate-200 rounded px-1.5 py-0.5"
              />
            </div>
            <input
              type="range"
              min={-6}
              max={6}
              step={0.2}
              value={a}
              onChange={e => setA(Number(e.target.value))}
              className="w-full accent-rose-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Thời điểm khảo sát t (s)</span>
              <span className="font-mono text-slate-900">
                {t.toFixed(2)} / {maxT} s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxT}
              step={0.05}
              value={t}
              onChange={e => {
                setIsPlaying(false);
                setT(Number(e.target.value));
              }}
              className="w-full accent-slate-800 cursor-pointer"
            />
          </div>

          <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-100 text-xs text-slate-700 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-sky-900">
              <Eye className="w-3.5 h-3.5 text-sky-600" />
              <span>Hướng dẫn quan sát:</span>
            </div>
            <p className="leading-relaxed">
              • Các chấm vàng đánh dấu vị trí vật sau mỗi giây (1s). Khi nhanh dần đều, khoảng cách giữa các chấm tăng dần; khi chậm dần đều (a·v₀ &lt; 0), vật dừng lại tại t = {-v0 / (a || 1) > 0 ? (-v0 / a).toFixed(2) + 's' : '—'} rồi đổi chiều.
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <span className="text-[11px] font-bold uppercase text-slate-400 block mb-2">
              Kịch bản mẫu nhanh
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setX0(0);
                  setV0(10);
                  setA(0);
                  setT(0);
                }}
                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 text-xs font-medium transition cursor-pointer"
              >
                Thẳng đều (a=0)
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setX0(0);
                  setV0(4);
                  setA(2.5);
                  setT(0);
                }}
                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 text-xs font-medium transition cursor-pointer"
              >
                Nhanh dần đều
              </button>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setX0(0);
                  setV0(16);
                  setA(-4);
                  setT(0);
                }}
                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-medium transition cursor-pointer"
              >
                Đổi chiều (a=-4)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Synchronized Real-Time Kinematic Graphs: x-t, v-t, a-t */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">
            Đồ thị Tọa độ - Thời gian x(t) [m]
          </h5>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis unit="m" tick={{ fontSize: 11 }} width={42} />
                <Tooltip />
                <Line type="monotone" dataKey="x" stroke="#0284c7" strokeWidth={2.5} dot={false} name="x (m)" />
                <ReferenceDot x={Number(t.toFixed(2))} y={Number(current.x.toFixed(2))} r={5} fill="#0284c7" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">
            Đồ thị Vận tốc - Thời gian v(t) [m/s]
          </h5>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis unit="m/s" tick={{ fontSize: 11 }} width={46} />
                <Tooltip />
                <Line type="monotone" dataKey="v" stroke="#10b981" strokeWidth={2.5} dot={false} name="v (m/s)" />
                <ReferenceDot x={Number(t.toFixed(2))} y={Number(current.v.toFixed(2))} r={5} fill="#10b981" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">
            Đồ thị Gia tốc - Thời gian a(t) [m/s²]
          </h5>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis domain={[Math.min(-8, a - 2), Math.max(8, a + 2)]} unit="m/s²" tick={{ fontSize: 11 }} width={48} />
                <Tooltip />
                <Line type="monotone" dataKey="a" stroke="#f43f5e" strokeWidth={2.5} dot={false} name="a (m/s²)" />
                <ReferenceDot x={Number(t.toFixed(2))} y={Number(current.a.toFixed(2))} r={5} fill="#f43f5e" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. INCLINED PLANE DYNAMICS
// ============================================================================
const InclinedPlaneSim: React.FC = () => {
  const [mass, setMass] = useState<number>(5);
  const [angleDeg, setAngleDeg] = useState<number>(30);
  const [enableFriction, setEnableFriction] = useState<boolean>(true);
  const [muStatic, setMuStatic] = useState<number>(0.35);
  const [muKinetic, setMuKinetic] = useState<number>(0.25);
  const [g, setG] = useState<number>(9.8);
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const rampLengthMeters = 10;

  const result = useMemo(
    () =>
      calculateInclinedPlane({
        mass,
        angleDeg,
        muStatic,
        muKinetic,
        g,
        enableFriction,
        t,
      }),
    [mass, angleDeg, muStatic, muKinetic, g, enableFriction, t]
  );

  const maxSlideTime = useMemo(() => {
    if (!result.isSliding || result.acceleration <= 1e-5) return 5;
    return Math.sqrt((2 * rampLengthMeters) / result.acceleration);
  }, [result.isSliding, result.acceleration]);

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT(prev => {
        if (prev + dt >= maxSlideTime) {
          setIsPlaying(false);
          return maxSlideTime;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, maxSlideTime]);

  const slideChartData = useMemo(() => {
    const pts = [];
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const ti = (maxSlideTime * i) / steps;
      const st = calculateInclinedPlane({
        mass,
        angleDeg,
        muStatic,
        muKinetic,
        g,
        enableFriction,
        t: ti,
      });
      pts.push({
        t: Number(ti.toFixed(2)),
        s: Number(Math.min(rampLengthMeters, st.distanceAtT).toFixed(2)),
        v: Number(st.velocityAtT.toFixed(2)),
      });
    }
    return pts;
  }, [mass, angleDeg, muStatic, muKinetic, g, enableFriction, maxSlideTime]);

  const rad = (angleDeg * Math.PI) / 180;
  const baseRightX = 560;
  const baseY = 255;
  const pixelRampLen = 380;
  const topX = baseRightX - pixelRampLen * Math.cos(rad);
  const topY = baseY - pixelRampLen * Math.sin(rad);

  const slideRatio = Math.min(1, result.distanceAtT / rampLengthMeters);
  const blockDistPx = 45 + slideRatio * (pixelRampLen - 90);
  const blockCenterX = topX + blockDistPx * Math.cos(rad) + 18 * Math.sin(rad);
  const blockCenterY = topY + blockDistPx * Math.sin(rad) - 18 * Math.cos(rad);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Phân tích lực trên mặt phẳng nghiêng (Chiều dài dốc L = 10 m)
              </span>
              <h4 className="text-sm font-semibold text-white">
                <MathRenderer
                  content={
                    result.isSliding
                      ? `▲ Vật đang trượt xuống dốc (θ = ${angleDeg}° > θ_gh = ${result.criticalAngleDeg.toFixed(1)}°, a = ${result.acceleration.toFixed(2)} m/s²)`
                      : `■ Vật đứng yên cân bằng (P_∥ = ${result.pParallel.toFixed(1)}N ≤ F_ms_max = ${result.maxStaticFriction.toFixed(1)}N, góc giới hạn θ_gh = ${result.criticalAngleDeg.toFixed(1)}°)`
                  }
                />
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (t >= maxSlideTime) setT(0);
                  setIsPlaying(p => !p);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Thả vật'}</span>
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

          <div className="bg-slate-950/90 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 680 300" className="w-full h-64 select-none">
              {/* Legend */}
              <g transform="translate(16, 18)">
                <rect x="0" y="-12" width="440" height="22" rx="6" fill="#0f172a" stroke="#334155" />
                <text x="12" y="3" fill="#f59e0b" fontSize="10" fontWeight="700">● P⃗: Trọng lực</text>
                <text x="105" y="3" fill="#38bdf8" fontSize="10" fontWeight="700">{renderSvgMathText('● P⃗_∥: Thành phần kéo')}</text>
                <text x="235" y="3" fill="#10b981" fontSize="10" fontWeight="700">● N⃗: Phản lực</text>
                <text x="325" y="3" fill="#f43f5e" fontSize="10" fontWeight="700">{renderSvgMathText('● F⃗_ms: Lực ma sát')}</text>
              </g>

              <line x1="60" y1={baseY} x2="620" y2={baseY} stroke="#475569" strokeWidth="2.5" />
              <polygon
                points={`${topX},${topY} ${baseRightX},${baseY} ${topX},${baseY}`}
                fill="#1e293b"
                stroke="#64748b"
                strokeWidth="2.5"
              />
              <text x={baseRightX - 70} y={baseY - 10} fill="#38bdf8" fontSize="12" fontWeight="700">
                θ = {angleDeg}°
              </text>

              <g transform={`translate(${blockCenterX}, ${blockCenterY}) rotate(${angleDeg})`}>
                <rect
                  x="-24"
                  y="-18"
                  width="48"
                  height="36"
                  rx="5"
                  fill="#0284c7"
                  stroke="#e0f2fe"
                  strokeWidth="1.5"
                />
                <text x="0" y="4" fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle">
                  {mass}kg
                </text>
              </g>

              <SvgArrow
                x1={blockCenterX}
                y1={blockCenterY}
                x2={blockCenterX}
                y2={blockCenterY + Math.min(85, Math.max(30, result.weight * 1.1))}
                color="#f59e0b"
                label={`P⃗ (${result.weight.toFixed(1)}N)`}
              />

              <SvgArrow
                x1={blockCenterX}
                y1={blockCenterY}
                x2={blockCenterX + Math.min(85, result.pParallel * 1.3) * Math.cos(rad)}
                y2={blockCenterY + Math.min(85, result.pParallel * 1.3) * Math.sin(rad)}
                color="#38bdf8"
                dashed
                label="P⃗_∥"
              />

              <SvgArrow
                x1={blockCenterX}
                y1={blockCenterY}
                x2={blockCenterX + Math.min(80, result.normalForce * 1.1) * Math.sin(rad)}
                y2={blockCenterY - Math.min(80, result.normalForce * 1.1) * Math.cos(rad)}
                color="#10b981"
                label={`N⃗ (${result.normalForce.toFixed(1)}N)`}
              />

              {result.frictionForce > 0.1 && (
                <SvgArrow
                  x1={blockCenterX}
                  y1={blockCenterY}
                  x2={blockCenterX - Math.min(75, result.frictionForce * 1.4) * Math.cos(rad)}
                  y2={blockCenterY - Math.min(75, result.frictionForce * 1.4) * Math.sin(rad)}
                  color="#f43f5e"
                  label={`F⃗_ms (${result.frictionForce.toFixed(1)}N)`}
                />
              )}
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-4">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">
                <MathRenderer content="Thành phần kéo (P_∥)" />
              </div>
              <div className="text-sm font-bold text-sky-400 font-mono">
                {result.pParallel.toFixed(2)} N
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">
                <MathRenderer content="Phản lực (N = P_⊥)" />
              </div>
              <div className="text-sm font-bold text-emerald-400 font-mono">
                {result.normalForce.toFixed(2)} N
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Ma sát nghỉ cực đại</div>
              <div className="text-sm font-bold text-purple-400 font-mono">
                {result.maxStaticFriction.toFixed(2)} N
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Lực ma sát thực tế</div>
              <div className="text-sm font-bold text-rose-400 font-mono">
                {result.frictionForce.toFixed(2)} N
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Gia tốc (a)</div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {result.acceleration.toFixed(2)} m/s²
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-sky-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số mặt phẳng nghiêng</h4>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Góc nghiêng θ (°)</span>
              <span className="font-mono text-sky-700">
                <MathRenderer content={`${angleDeg}° (θ_gh = ${result.criticalAngleDeg.toFixed(1)}°)`} />
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={75}
              step={1}
              value={angleDeg}
              onChange={e => {
                setIsPlaying(false);
                setT(0);
                setAngleDeg(Number(e.target.value));
              }}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Khối lượng vật m (kg)</span>
              <span className="font-mono text-slate-800">{mass} kg</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={20}
              step={0.5}
              value={mass}
              onChange={e => setMass(Number(e.target.value))}
              className="w-full accent-slate-700 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-xs font-semibold text-slate-700">Bật ma sát mặt nghiêng</span>
            <input
              type="checkbox"
              checked={enableFriction}
              onChange={e => {
                setT(0);
                setEnableFriction(e.target.checked);
              }}
              className="w-4 h-4 accent-sky-600 cursor-pointer"
            />
          </div>

          {enableFriction && (
            <>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span><MathRenderer content="Hệ số ma sát nghỉ (μ_s)" /></span>
                  <span className="font-mono text-rose-600">{muStatic.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.0}
                  step={0.05}
                  value={muStatic}
                  onChange={e => {
                    const val = Number(e.target.value);
                    setMuStatic(val);
                    if (muKinetic > val) setMuKinetic(val);
                  }}
                  className="w-full accent-rose-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span><MathRenderer content="Hệ số ma sát trượt (μ_k ≤ μ_s)" /></span>
                  <span className="font-mono text-rose-600">{muKinetic.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={muStatic}
                  step={0.05}
                  value={muKinetic}
                  onChange={e => setMuKinetic(Number(e.target.value))}
                  className="w-full accent-rose-500 cursor-pointer"
                />
              </div>
            </>
          )}

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Gia tốc trọng trường g (m/s²)</span>
              <span className="font-mono text-amber-700">{g.toFixed(1)} m/s²</span>
            </div>
            <input
              type="range"
              min={1.6}
              max={24.8}
              step={0.2}
              value={g}
              onChange={e => setG(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => {
                setIsPlaying(false);
                setT(0);
                setAngleDeg(Math.max(1, Math.floor(result.criticalAngleDeg) - 2));
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <MathRenderer content="Góc đứng yên (< θ_gh)" />
            </button>
            <button
              onClick={() => {
                setIsPlaying(false);
                setT(0);
                setAngleDeg(Math.min(75, Math.ceil(result.criticalAngleDeg) + 8));
              }}
              className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold cursor-pointer"
            >
              <MathRenderer content="Góc bắt đầu trượt (> θ_gh)" />
            </button>
          </div>
        </div>
      </div>

      {/* Graphs for Inclined Plane s(t) and v(t) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">
            Đồ thị Quãng đường trượt trên dốc s(t) = ½at² [m]
          </h5>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={slideChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis unit="m" tick={{ fontSize: 11 }} width={40} />
                <Tooltip />
                <Line type="monotone" dataKey="s" stroke="#0284c7" strokeWidth={2.5} dot={false} name="s (m)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">
            Đồ thị Vận tốc trượt trên dốc v(t) = at [m/s]
          </h5>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={slideChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis unit="m/s" tick={{ fontSize: 11 }} width={44} />
                <Tooltip />
                <Line type="monotone" dataKey="v" stroke="#10b981" strokeWidth={2.5} dot={false} name="v (m/s)" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. HORIZONTAL PROJECTILE MOTION
// ============================================================================
const HorizontalProjectileSim: React.FC = () => {
  const [v0, setV0] = useState<number>(18);
  const [h, setH] = useState<number>(45);
  const [g, setG] = useState<number>(9.8);
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const output = useMemo(
    () => calculateHorizontalProjectile({ v0, h, g, t }),
    [v0, h, g, t]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT(prev => {
        if (prev + dt >= output.flightTime) {
          setIsPlaying(false);
          return output.flightTime;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, output.flightTime]);

  const trajectoryPoints = useMemo(() => {
    const pts = [];
    const steps = 40;
    const T = Math.max(0.1, output.flightTime);
    for (let i = 0; i <= steps; i++) {
      const ti = (T * i) / steps;
      const res = calculateHorizontalProjectile({ v0, h, g, t: ti });
      pts.push({
        t: Number(ti.toFixed(2)),
        x: Number(res.x.toFixed(2)),
        y: Number(res.y.toFixed(2)),
        v: Number(res.v.toFixed(2)),
      });
    }
    return pts;
  }, [v0, h, g, output.flightTime]);

  const maxRangeScale = Math.max(60, output.range * 1.15);
  const maxHeightScale = Math.max(60, h * 1.15);
  const mapX = (xVal: number) => 70 + (xVal / maxRangeScale) * 560;
  const mapY = (yVal: number) => 240 - (yVal / maxHeightScale) * 190;

  const pathD = trajectoryPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(p.x)} ${mapY(p.y)}`)
    .join(' ');

  const ballX = mapX(output.x);
  const ballY = mapY(output.y);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Mô phỏng Chuyển động ném ngang từ độ cao h = {h} m
              </span>
              <h4 className="text-sm font-semibold text-white">
                Tầm bay xa L = {output.range.toFixed(2)} m | Thời gian rơi T = {output.flightTime.toFixed(2)} s
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (t >= output.flightTime) setT(0);
                  setIsPlaying(p => !p);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Ném vật'}</span>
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

          <div className="bg-slate-950/90 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 680 275" className="w-full h-60 select-none">
              <line x1="40" y1="240" x2="650" y2="240" stroke="#64748b" strokeWidth="2.5" />
              <rect
                x="42"
                y={mapY(h)}
                width="28"
                height={240 - mapY(h)}
                fill="#1e293b"
                stroke="#475569"
              />
              <path d={pathD} fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 4" />

              <circle cx={mapX(output.range)} cy={240} r="4.5" fill="#f59e0b" />
              <text
                x={mapX(output.range)}
                y={260}
                fill="#fbbf24"
                fontSize="11"
                fontWeight="700"
                textAnchor="middle"
              >
                L = {output.range.toFixed(1)}m
              </text>

              <circle cx={ballX} cy={ballY} r="8" fill="#0284c7" stroke="#e0f2fe" strokeWidth="2" />

              <SvgArrow
                x1={ballX}
                y1={ballY}
                x2={ballX + Math.min(75, output.vx * 2.2)}
                y2={ballY}
                color="#10b981"
                label="v⃗_x"
              />
              {output.vy > 0.2 && (
                <SvgArrow
                  x1={ballX}
                  y1={ballY}
                  x2={ballX}
                  y2={ballY + Math.min(75, output.vy * 1.8)}
                  color="#f43f5e"
                  label="v⃗_y"
                />
              )}
              <SvgArrow
                x1={ballX}
                y1={ballY}
                x2={ballX + Math.min(75, output.vx * 2.2)}
                y2={ballY + Math.min(75, output.vy * 1.8)}
                color="#fbbf24"
                label={`v⃗ (${output.v.toFixed(1)}m/s)`}
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Thời gian (t)</div>
              <div className="text-sm font-bold text-white font-mono">
                {output.t.toFixed(2)} / {output.flightTime.toFixed(2)} s
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Tọa độ ngang x(t)</div>
              <div className="text-sm font-bold text-sky-400 font-mono">{output.x.toFixed(2)} m</div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Độ cao y(t)</div>
              <div className="text-sm font-bold text-emerald-400 font-mono">{output.y.toFixed(2)} m</div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Vận tốc tổng hợp (v)</div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {output.v.toFixed(2)} m/s
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-sky-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số ném ngang</h4>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Vận tốc ném ngang v₀ (m/s)</span>
              <span className="font-mono text-emerald-700">{v0} m/s</span>
            </div>
            <input
              type="range"
              min={2}
              max={40}
              step={1}
              value={v0}
              onChange={e => setV0(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Độ cao ban đầu h (m)</span>
              <span className="font-mono text-sky-700">{h} m</span>
            </div>
            <input
              type="range"
              min={5}
              max={120}
              step={5}
              value={h}
              onChange={e => {
                setT(0);
                setH(Number(e.target.value));
              }}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Gia tốc trọng trường g (m/s²)</span>
              <span className="font-mono text-amber-700">{g.toFixed(1)} m/s²</span>
            </div>
            <input
              type="range"
              min={1.6}
              max={20}
              step={0.2}
              value={g}
              onChange={e => {
                setT(0);
                setG(Number(e.target.value));
              }}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Thời điểm khảo sát t (s)</span>
              <span className="font-mono text-slate-800">{output.t.toFixed(2)} s</span>
            </div>
            <input
              type="range"
              min={0}
              max={output.flightTime}
              step={0.02}
              value={output.t}
              onChange={e => {
                setIsPlaying(false);
                setT(Number(e.target.value));
              }}
              className="w-full accent-slate-800 cursor-pointer"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Vận tốc chạm đất:</span>
              <span className="font-mono font-bold text-slate-800">
                {output.impactVelocity.toFixed(2)} m/s
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Góc chạm đất (so với phương ngang):</span>
              <span className="font-mono font-bold text-sky-700">
                {output.impactAngleDeg.toFixed(1)}°
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Graphs: x-t, y-t, and Trajectory y(x) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">Đồ thị Tọa độ ngang x(t) = v₀t</h5>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trajectoryPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis unit="m" tick={{ fontSize: 11 }} width={40} />
                <Tooltip />
                <Line type="monotone" dataKey="x" stroke="#0284c7" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">Đồ thị Độ cao y(t) = h - ½gt²</h5>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trajectoryPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                <YAxis unit="m" tick={{ fontSize: 11 }} width={40} />
                <Tooltip />
                <Line type="monotone" dataKey="y" stroke="#10b981" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <h5 className="text-xs font-bold text-slate-700 mb-2">Đồ thị Quỹ đạo y(x)</h5>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trajectoryPoints}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="x" unit="m" tick={{ fontSize: 11 }} />
                <YAxis unit="m" tick={{ fontSize: 11 }} width={40} />
                <Tooltip />
                <Line type="monotone" dataKey="y" stroke="#f59e0b" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. OBLIQUE PROJECTILE MOTION (WITH MULTI-ANGLE COMPARISON TABLE & CHART)
// ============================================================================
const ObliqueProjectileSim: React.FC = () => {
  const [v0, setV0] = useState<number>(25);
  const [angleDeg, setAngleDeg] = useState<number>(45);
  const [h0, setH0] = useState<number>(0);
  const [g, setG] = useState<number>(9.8);
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showCompareAngles, setShowCompareAngles] = useState<boolean>(true);

  const res = useMemo(
    () => calculateObliqueProjectile({ v0, angleDeg, h0, g, t }),
    [v0, angleDeg, h0, g, t]
  );

  const comparisonSummary = useMemo(
    () =>
      [30, 45, 60].map(ang => ({
        angle: ang,
        info: calculateObliqueProjectile({ v0, angleDeg: ang, h0, g, t: 0 }),
      })),
    [v0, h0, g]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT(prev => {
        if (prev + dt >= res.flightTime) {
          setIsPlaying(false);
          return res.flightTime;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, res.flightTime]);

  const maxRangeRef = Math.max(80, ((v0 * v0) / g) * 1.15, res.range * 1.15);
  const maxHeightRef = Math.max(40, h0 + ((v0 * v0) / (2 * g)) * 1.15);
  const mapX = (xVal: number) => 55 + (xVal / maxRangeRef) * 575;
  const mapY = (yVal: number) => 240 - (yVal / maxHeightRef) * 195;

  const buildPathForAngle = (ang: number) => {
    const info = calculateObliqueProjectile({ v0, angleDeg: ang, h0, g, t: 0 });
    const pts: string[] = [];
    const steps = 45;
    for (let i = 0; i <= steps; i++) {
      const ti = (info.flightTime * i) / steps;
      const st = calculateObliqueProjectile({ v0, angleDeg: ang, h0, g, t: ti });
      pts.push(`${i === 0 ? 'M' : 'L'} ${mapX(st.x)} ${mapY(st.y)}`);
    }
    return pts.join(' ');
  };

  const peakX = res.v0x * res.timeToPeak;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Mô phỏng Ném xiên & So sánh góc bắn (α = {angleDeg}°, v₀ = {v0} m/s)
              </span>
              <h4 className="text-sm font-semibold text-white">
                <MathRenderer
                  content={`Độ cao cực đại H_max = ${res.maxHeight.toFixed(2)} m | Tầm xa L = ${res.range.toFixed(2)} m | Thời gian bay T = ${res.flightTime.toFixed(2)} s`}
                />
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (t >= res.flightTime) setT(0);
                  setIsPlaying(p => !p);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Bắn vật'}</span>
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

          <div className="bg-slate-950/90 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 680 275" className="w-full h-64 select-none">
              {/* Legend for multi-angle curves */}
              {showCompareAngles && (
                <g transform="translate(20, 18)">
                  <rect x="0" y="-12" width="380" height="22" rx="6" fill="#0f172a" stroke="#334155" />
                  <text x="12" y="3" fill="#a855f7" fontSize="10" fontWeight="700">--- Góc 30°</text>
                  <text x="95" y="3" fill="#10b981" fontSize="10" fontWeight="700">{renderSvgMathText('--- Góc 45° (L_max)')}</text>
                  <text x="215" y="3" fill="#f97316" fontSize="10" fontWeight="700">--- Góc 60°</text>
                  <text x="300" y="3" fill="#38bdf8" fontSize="10" fontWeight="700">── Góc {angleDeg}°</text>
                </g>
              )}

              <line x1="35" y1="240" x2="655" y2="240" stroke="#64748b" strokeWidth="2.5" />

              {showCompareAngles && (
                <>
                  <path d={buildPathForAngle(30)} fill="none" stroke="#a855f7" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
                  <path d={buildPathForAngle(45)} fill="none" stroke="#10b981" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
                  <path d={buildPathForAngle(60)} fill="none" stroke="#f97316" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
                </>
              )}

              <path d={buildPathForAngle(angleDeg)} fill="none" stroke="#38bdf8" strokeWidth="2.5" />

              <line
                x1={mapX(peakX)}
                y1={mapY(res.maxHeight)}
                x2={mapX(peakX)}
                y2={240}
                stroke="#fbbf24"
                strokeDasharray="3 3"
                strokeWidth="1.5"
              />
              <circle cx={mapX(peakX)} cy={mapY(res.maxHeight)} r="4" fill="#fbbf24" />
              <text
                x={mapX(peakX)}
                y={mapY(res.maxHeight) - 8}
                fill="#fbbf24"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                {renderSvgMathText(`H_max = ${res.maxHeight.toFixed(1)}m`)}
              </text>

              <circle cx={mapX(res.range)} cy={240} r="4.5" fill="#10b981" />
              <text
                x={mapX(res.range)}
                y={258}
                fill="#34d399"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                L = {res.range.toFixed(1)}m
              </text>

              <circle
                cx={mapX(res.x)}
                cy={mapY(res.y)}
                r="7.5"
                fill="#0284c7"
                stroke="#fff"
                strokeWidth="2"
              />

              <SvgArrow
                x1={mapX(res.x)}
                y1={mapY(res.y)}
                x2={mapX(res.x) + res.vx * 1.8}
                y2={mapY(res.y)}
                color="#10b981"
                label="v⃗_x"
              />
              <SvgArrow
                x1={mapX(res.x)}
                y1={mapY(res.y)}
                x2={mapX(res.x)}
                y2={mapY(res.y) - res.vy * 1.8}
                color="#f43f5e"
                label="v⃗_y"
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-4">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">v₀ₓ = v₀·cosα</div>
              <div className="text-sm font-bold text-emerald-400 font-mono">
                {res.v0x.toFixed(2)} m/s
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">v₀ᵧ = v₀·sinα</div>
              <div className="text-sm font-bold text-rose-400 font-mono">
                {res.v0y.toFixed(2)} m/s
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">
                <MathRenderer content="Độ cao cực đại (H_max)" />
              </div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {res.maxHeight.toFixed(2)} m
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Tầm bay xa (L)</div>
              <div className="text-sm font-bold text-sky-400 font-mono">
                {res.range.toFixed(2)} m
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Thời gian bay (T)</div>
              <div className="text-sm font-bold text-white font-mono">
                {res.flightTime.toFixed(2)} s
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-sky-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số ném xiên</h4>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Vận tốc ban đầu v₀ (m/s)</span>
              <span className="font-mono text-sky-700">{v0} m/s</span>
            </div>
            <input
              type="range"
              min={5}
              max={45}
              step={1}
              value={v0}
              onChange={e => setV0(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Góc ném α (°)</span>
              <span className="font-mono text-emerald-700">{angleDeg}°</span>
            </div>
            <input
              type="range"
              min={5}
              max={85}
              step={1}
              value={angleDeg}
              onChange={e => {
                setT(0);
                setAngleDeg(Number(e.target.value));
              }}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Độ cao ban đầu h₀ (m)</span>
              <span className="font-mono text-amber-700">{h0} m</span>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={h0}
              onChange={e => {
                setT(0);
                setH0(Number(e.target.value));
              }}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-slate-700">
              Hiển thị chùm quỹ đạo so sánh (30°, 45°, 60°)
            </span>
            <input
              type="checkbox"
              checked={showCompareAngles}
              onChange={e => setShowCompareAngles(e.target.checked)}
              className="w-4 h-4 accent-sky-600 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100">
            {[30, 45, 60].map(ang => (
              <button
                key={ang}
                onClick={() => {
                  setT(0);
                  setAngleDeg(ang);
                }}
                className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  angleDeg === ang
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Góc {ang}°
              </button>
            ))}
          </div>

          {/* Multi-angle Comparison Table */}
          <div className="pt-2 border-t border-slate-100">
            <div className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">
              Bảng đối chiếu 30° - 45° - 60° (cùng v₀={v0}m/s, h₀={h0}m)
            </div>
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1 text-left">Góc α</th>
                  <th className="py-1 text-right"><MathRenderer content="H_max (m)" /></th>
                  <th className="py-1 text-right">T (s)</th>
                  <th className="py-1 text-right">Tầm xa L (m)</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {comparisonSummary.map(row => (
                  <tr key={row.angle} className="border-b border-slate-100">
                    <td className="py-1 font-bold text-slate-700">{row.angle}°</td>
                    <td className="py-1 text-right text-amber-700">{row.info.maxHeight.toFixed(2)}</td>
                    <td className="py-1 text-right text-slate-600">{row.info.flightTime.toFixed(2)}</td>
                    <td className="py-1 text-right font-bold text-emerald-700">{row.info.range.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. NEWTON'S LAWS AND DYNAMICS
// ============================================================================
const NewtonLawsSim: React.FC = () => {
  const [lawTab, setLawTab] = useState<'law1' | 'law2' | 'law3'>('law2');
  const [mass, setMass] = useState<number>(4);
  const [secondMass, setSecondMass] = useState<number>(2);
  const [appliedForce, setAppliedForce] = useState<number>(24);
  const [forceAngleDeg, setForceAngleDeg] = useState<number>(15);
  const [mu, setMu] = useState<number>(0.2);
  const [law1Balanced, setLaw1Balanced] = useState<boolean>(true);
  const [law1InitialV0, setLaw1InitialV0] = useState<number>(8);
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const effectiveF = lawTab === 'law1' ? 0 : appliedForce;
  const effectiveMu = lawTab === 'law1' ? (law1Balanced ? 0 : mu) : mu;
  const v0 = lawTab === 'law1' ? law1InitialV0 : 0;

  const dyn = useMemo(
    () =>
      calculateNewtonDynamics({
        mass,
        secondMass,
        appliedForce: effectiveF,
        forceAngleDeg,
        mu: effectiveMu,
        v0,
        t,
      }),
    [mass, secondMass, effectiveF, forceAngleDeg, effectiveMu, v0, t]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let last = performance.now();
    let rafId: number;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT(prev => {
        if (prev + dt >= 6) {
          setIsPlaying(false);
          return 6;
        }
        return prev + dt;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const dynChartData = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const ti = (6 * i) / 30;
      const st = calculateNewtonDynamics({
        mass,
        secondMass,
        appliedForce: effectiveF,
        forceAngleDeg,
        mu: effectiveMu,
        v0,
        t: ti,
      });
      pts.push({
        t: Number(ti.toFixed(2)),
        x: Number(st.positionAtT.toFixed(2)),
        v: Number(st.velocityAtT.toFixed(2)),
      });
    }
    return pts;
  }, [mass, secondMass, effectiveF, forceAngleDeg, effectiveMu, v0]);

  const maxPosRef = Math.max(40, ...dynChartData.map(d => Math.abs(d.x) * 1.15));
  const blockX = 95 + Math.min(480, Math.max(0, (dyn.positionAtT / maxPosRef) * 480));
  const blockY = 175;
  const rad = (forceAngleDeg * Math.PI) / 180;

  // Law 3 positions of Cart A and Cart B separating from center
  const sepA = Math.min(180, 0.5 * Math.abs(dyn.accelerationA_Law3) * t * t * 14);
  const sepB = Math.min(180, 0.5 * Math.abs(dyn.accelerationB_Law3) * t * t * 14);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'law1', label: 'Định luật I Newton (Quán tính)' },
          { id: 'law2', label: 'Định luật II Newton (a⃗ = F⃗_hl / m)' },
          { id: 'law3', label: 'Định luật III Newton (Lực & Phản lực)' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              setIsPlaying(false);
              setT(0);
              setLawTab(tab.id as any);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              lawTab === tab.id
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <MathRenderer content={tab.label} />
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                <MathRenderer
                  content={
                    lawTab === 'law1'
                      ? law1Balanced
                        ? `Định luật I: Hợp lực ∑F⃗ = 0⃗ ⇒ Vật giữ nguyên vận tốc v(t) = v₀ = ${law1InitialV0} m/s`
                        : `Có ma sát cản (μ = ${mu}): Hợp lực ngược chiều vận tốc làm vật chậm dần đến khi dừng lại`
                      : lawTab === 'law2'
                      ? `Định luật II: Hợp lực ngang F_hl = ${dyn.netForceX.toFixed(2)} N ⇒ Gia tốc a = ${dyn.acceleration.toFixed(2)} m/s²`
                      : `Định luật III: F⃗_AB = -F⃗_BA (${dyn.actionForce.toFixed(1)} N) ⇒ a_A = ${dyn.accelerationA_Law3.toFixed(2)} m/s², a_B = +${dyn.accelerationB_Law3.toFixed(2)} m/s²`
                  }
                />
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (t >= 6) setT(0);
                  setIsPlaying(p => !p);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Mô phỏng'}</span>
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

          <div className="bg-slate-950/90 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 680 250" className="w-full h-56 select-none">
              <line x1="30" y1="200" x2="650" y2="200" stroke="#64748b" strokeWidth="2.5" />

              {lawTab === 'law3' ? (
                <g>
                  {/* Object A and Object B pushing apart */}
                  <rect
                    x={245 - sepA}
                    y="140"
                    width="90"
                    height="60"
                    rx="8"
                    fill="#0284c7"
                    stroke="#bae6fd"
                    strokeWidth="2"
                  />
                  <text
                    x={290 - sepA}
                    y="168"
                    fill="#fff"
                    fontSize="12"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    Xe A ({mass}kg)
                  </text>
                  <text
                    x={290 - sepA}
                    y="186"
                    fill="#bae6fd"
                    fontSize="10"
                    textAnchor="middle"
                  >
                    {renderSvgMathText(`a_A = ${dyn.accelerationA_Law3.toFixed(1)}m/s²`)}
                  </text>

                  <rect
                    x={345 + sepB}
                    y="140"
                    width="90"
                    height="60"
                    rx="8"
                    fill="#0d9488"
                    stroke="#99f6e4"
                    strokeWidth="2"
                  />
                  <text
                    x={390 + sepB}
                    y="168"
                    fill="#fff"
                    fontSize="12"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    Xe B ({secondMass}kg)
                  </text>
                  <text
                    x={390 + sepB}
                    y="186"
                    fill="#99f6e4"
                    fontSize="10"
                    textAnchor="middle"
                  >
                    {renderSvgMathText(`a_B = +${dyn.accelerationB_Law3.toFixed(1)}m/s²`)}
                  </text>

                  <SvgArrow
                    x1={345 + sepB}
                    y1={125}
                    x2={345 + sepB + Math.min(120, Math.max(35, dyn.actionForce * 2))}
                    y2={125}
                    color="#10b981"
                    label={`F⃗_AB = +${dyn.actionForce.toFixed(1)}N`}
                  />
                  <SvgArrow
                    x1={335 - sepA}
                    y1={125}
                    x2={335 - sepA - Math.min(120, Math.max(35, dyn.reactionForce * 2))}
                    y2={125}
                    color="#f43f5e"
                    label={`F⃗_BA = -${dyn.reactionForce.toFixed(1)}N`}
                  />
                </g>
              ) : (
                <g>
                  <rect
                    x={blockX - 35}
                    y={blockY - 25}
                    width="70"
                    height="50"
                    rx="7"
                    fill="#0284c7"
                    stroke="#e0f2fe"
                    strokeWidth="2"
                  />
                  <text
                    x={blockX}
                    y={blockY + 4}
                    fill="#fff"
                    fontSize="12"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    m = {mass}kg
                  </text>

                  <SvgArrow
                    x1={blockX}
                    y1={blockY}
                    x2={blockX}
                    y2={blockY + Math.min(60, dyn.weight * 1.1)}
                    color="#f59e0b"
                    label={`P⃗ (${dyn.weight.toFixed(1)}N)`}
                  />
                  <SvgArrow
                    x1={blockX}
                    y1={blockY}
                    x2={blockX}
                    y2={blockY - Math.min(60, dyn.normalForce * 1.1)}
                    color="#38bdf8"
                    label={`N⃗ (${dyn.normalForce.toFixed(1)}N)`}
                  />
                  {effectiveF > 0 && (
                    <SvgArrow
                      x1={blockX}
                      y1={blockY}
                      x2={blockX + Math.min(110, effectiveF * 2.2) * Math.cos(rad)}
                      y2={blockY - Math.min(110, effectiveF * 2.2) * Math.sin(rad)}
                      color="#10b981"
                      label={`F⃗ (${effectiveF}N)`}
                    />
                  )}
                  {dyn.frictionForce > 0.1 && (
                    <SvgArrow
                      x1={blockX}
                      y1={blockY + 18}
                      x2={blockX - Math.min(90, dyn.frictionForce * 2.2)}
                      y2={blockY + 18}
                      color="#f43f5e"
                      label={`F⃗_ms (${dyn.frictionForce.toFixed(1)}N)`}
                    />
                  )}
                </g>
              )}
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400"><MathRenderer content="Hợp lực ngang (F_hl)" /></div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {dyn.netForceX.toFixed(2)} N
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Phản lực mặt sàn (N)</div>
              <div className="text-sm font-bold text-sky-400 font-mono">
                {dyn.normalForce.toFixed(2)} N
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Vận tốc tức thời v(t)</div>
              <div className="text-sm font-bold text-emerald-400 font-mono">
                {dyn.velocityAtT.toFixed(2)} m/s
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400"><MathRenderer content="Gia tốc (a = F_hl/m)" /></div>
              <div className="text-sm font-bold text-rose-400 font-mono">
                {dyn.acceleration.toFixed(2)} m/s²
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-sky-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số Động lực học</h4>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Khối lượng vật A (m)</span>
              <span className="font-mono text-sky-700">{mass} kg</span>
            </div>
            <input
              type="range"
              min={1}
              max={20}
              step={0.5}
              value={mass}
              onChange={e => setMass(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          {lawTab === 'law1' && (
            <>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Vận tốc ban đầu v₀ (m/s)</span>
                  <span className="font-mono text-emerald-700">{law1InitialV0} m/s</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={law1InitialV0}
                  onChange={e => {
                    setT(0);
                    setLaw1InitialV0(Number(e.target.value));
                  }}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-xs font-semibold text-slate-700">
                  Các lực cân bằng tuyệt đối (Bỏ qua ma sát)
                </span>
                <input
                  type="checkbox"
                  checked={law1Balanced}
                  onChange={e => {
                    setT(0);
                    setLaw1Balanced(e.target.checked);
                  }}
                  className="w-4 h-4 accent-sky-600 cursor-pointer"
                />
              </div>
            </>
          )}

          {lawTab === 'law3' && (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khối lượng vật B (m_B)</span>
                <span className="font-mono text-teal-700">{secondMass} kg</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                step={0.5}
                value={secondMass}
                onChange={e => setSecondMass(Number(e.target.value))}
                className="w-full accent-teal-600 cursor-pointer"
              />
            </div>
          )}

          {lawTab !== 'law1' && (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Độ lớn lực tác dụng F (N)</span>
                <span className="font-mono text-emerald-700">{appliedForce} N</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={1}
                value={appliedForce}
                onChange={e => setAppliedForce(Number(e.target.value))}
                className="w-full accent-emerald-600 cursor-pointer"
              />
            </div>
          )}

          {lawTab === 'law2' && (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Góc hợp bởi lực F⃗ và phương ngang θ (°)</span>
                <span className="font-mono text-amber-700">{forceAngleDeg}°</span>
              </div>
              <input
                type="range"
                min={-30}
                max={45}
                step={1}
                value={forceAngleDeg}
                onChange={e => setForceAngleDeg(Number(e.target.value))}
                className="w-full accent-amber-600 cursor-pointer"
              />
            </div>
          )}

          {(lawTab === 'law2' || (lawTab === 'law1' && !law1Balanced)) && (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Hệ số ma sát trượt (μ)</span>
                <span className="font-mono text-rose-600">{mu.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.8}
                step={0.05}
                value={mu}
                onChange={e => setMu(Number(e.target.value))}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>
          )}

          <div className="h-36 pt-2 border-t border-slate-100">
            <div className="text-[11px] font-bold text-slate-600 mb-1">
              Đồ thị vận tốc v(t) [m/s]
            </div>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dynChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="t" unit="s" tick={{ fontSize: 10 }} />
                <YAxis unit="m/s" tick={{ fontSize: 10 }} width={36} />
                <Tooltip />
                <Line type="monotone" dataKey="v" stroke="#10b981" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export const MechanicsSimulations: React.FC<MechanicsSimProps> = ({ experimentId }) => {
  switch (experimentId) {
    case 'exp_1_linear_motion':
      return <LinearMotionSim />;
    case 'exp_2_inclined_plane':
      return <InclinedPlaneSim />;
    case 'exp_3_horizontal_projectile':
      return <HorizontalProjectileSim />;
    case 'exp_4_oblique_projectile':
      return <ObliqueProjectileSim />;
    case 'exp_5_newton_laws':
      return <NewtonLawsSim />;
    default:
      return <LinearMotionSim />;
  }
};
