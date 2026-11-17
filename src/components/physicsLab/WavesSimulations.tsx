import React, { useState, useEffect, useMemo } from 'react';
import { Play, Pause, RotateCcw, Sliders, Crosshair } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  calculateWaveInterference,
  calculateStandingWave,
} from './physicsEngine';
import { PhysicsExperimentId } from './physicsCatalog';
import { MathRenderer, renderSvgMathText } from '../common/MathRenderer';

interface WavesSimProps {
  experimentId: PhysicsExperimentId;
}

// ============================================================================
// EXPERIMENT 6: TWO-SOURCE WAVE INTERFERENCE
// ============================================================================
const WaveInterferenceSim: React.FC = () => {
  const [sourceDistance, setSourceDistance] = useState<number>(12); // cm
  const [frequency, setFrequency] = useState<number>(5); // Hz
  const [amplitude, setAmplitude] = useState<number>(2); // cm
  const [waveSpeed, setWaveSpeed] = useState<number>(20); // cm/s => λ = 4 cm
  const [pointX, setPointX] = useState<number>(4); // cm
  const [pointY, setPointY] = useState<number>(8); // cm
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [showHyperbolas, setShowHyperbolas] = useState<boolean>(true);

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

  const probe = useMemo(
    () =>
      calculateWaveInterference({
        sourceDistance,
        frequency,
        amplitude,
        waveSpeed,
        pointX,
        pointY,
        t,
      }),
    [sourceDistance, frequency, amplitude, waveSpeed, pointX, pointY, t]
  );

  // Coordinate mapping: [-18..18] cm x [-12..12] cm -> SVG 680 x 320
  const mapX = (cmX: number) => 340 + (cmX / 18) * 310;
  const mapY = (cmY: number) => 160 - (cmY / 12) * 145;
  const s1x = -sourceDistance / 2;
  const s2x = sourceDistance / 2;

  // Generate antinodal (solid) and nodal (dashed) hyperbola branches
  const hyperbolaPaths = useMemo(() => {
    const lambda = probe.wavelength;
    const maxK = Math.min(6, Math.floor(sourceDistance / lambda));
    const antinodal: string[] = [];
    const nodal: string[] = [];

    const buildBranch = (deltaD: number) => {
      const a = Math.abs(deltaD) / 2;
      const c = sourceDistance / 2;
      if (a >= c * 0.995) return;
      const b = Math.sqrt(Math.max(0.001, c * c - a * a));
      const sign = Math.sign(deltaD);
      const pts: string[] = [];
      for (let i = -25; i <= 25; i++) {
        const u = (i / 25) * 1.45;
        const yCm = b * Math.sinh(u);
        if (Math.abs(yCm) > 11.8) continue;
        // Δd = d2 - d1 => if Δd > 0, point is closer to S1 (negative x)
        const xCm = -sign * a * Math.cosh(u);
        if (Math.abs(xCm) > 17.5) continue;
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${mapX(xCm)} ${mapY(yCm)}`);
      }
      return pts.join(' ');
    };

    // Central k=0 line
    antinodal.push(`M ${mapX(0)} ${mapY(-11.5)} L ${mapX(0)} ${mapY(11.5)}`);

    for (let k = 1; k <= maxK; k++) {
      const pPos = buildBranch(k * lambda);
      const pNeg = buildBranch(-k * lambda);
      if (pPos) antinodal.push(pPos);
      if (pNeg) antinodal.push(pNeg);
    }

    for (let k = 0; k <= maxK; k++) {
      const delta = (k + 0.5) * lambda;
      if (delta < sourceDistance) {
        const nPos = buildBranch(delta);
        const nNeg = buildBranch(-delta);
        if (nPos) nodal.push(nPos);
        if (nNeg) nodal.push(nNeg);
      }
    }

    return { antinodal, nodal };
  }, [sourceDistance, probe.wavelength]);

  // Point M oscillation graph over 1.5s window
  const oscillationData = useMemo(() => {
    const pts = [];
    const period = 1 / Math.max(0.5, frequency);
    const windowT = period * 2.5;
    const steps = 45;
    for (let i = 0; i <= steps; i++) {
      const ti = (windowT * i) / steps;
      const st = calculateWaveInterference({
        sourceDistance,
        frequency,
        amplitude,
        waveSpeed,
        pointX,
        pointY,
        t: ti,
      });
      pts.push({
        t: Number(ti.toFixed(2)),
        u: Number(st.instantDisplacement.toFixed(2)),
      });
    }
    return pts;
  }, [sourceDistance, frequency, amplitude, waveSpeed, pointX, pointY]);

  const phaseOffset = ((t * frequency) % 1) * probe.wavelength;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
                Giao thoa sóng mặt nước — Hai nguồn cùng pha S₁, S₂ (λ = {probe.wavelength.toFixed(2)} cm)
              </span>
              <h4 className="text-sm font-semibold text-white">
                Điểm khảo sát M({pointX.toFixed(1)}; {pointY.toFixed(1)}) cm:{' '}
                {probe.interferenceType === 'constructive'
                  ? '● CỰC ĐẠI GIAO THOA (Tăng cường)'
                  : probe.interferenceType === 'destructive'
                  ? '○ CỰC TIỂU GIAO THOA (Triệt tiêu)'
                  : '◐ Biên độ trung gian'}
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying(p => !p)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white text-xs font-bold transition cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Phát sóng'}</span>
              </button>
              <button
                onClick={() => setT(0)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Ripple Tank SVG (Click anywhere to move Probe Point M) */}
          <div className="bg-slate-950 rounded-xl border border-slate-800 p-2">
            <svg
              viewBox="0 0 680 320"
              className="w-full h-72 select-none cursor-crosshair"
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                const svgX = ((e.clientX - rect.left) / rect.width) * 680;
                const svgY = ((e.clientY - rect.top) / rect.height) * 320;
                const cmX = ((svgX - 340) / 310) * 18;
                const cmY = ((160 - svgY) / 145) * 12;
                setPointX(Number(Math.max(-16, Math.min(16, cmX)).toFixed(1)));
                setPointY(Number(Math.max(-10.5, Math.min(10.5, cmY)).toFixed(1)));
              }}
            >
              {/* Expanding wavefront circles from S1 and S2 */}
              {Array.from({ length: 8 }, (_, idx) => {
                const rCm = phaseOffset + idx * probe.wavelength;
                const rPx = (rCm / 18) * 310;
                return (
                  <g key={idx} opacity={Math.max(0.12, 0.55 - idx * 0.05)}>
                    <circle
                      cx={mapX(s1x)}
                      cy={mapY(0)}
                      r={rPx}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.3"
                    />
                    <circle
                      cx={mapX(s2x)}
                      cy={mapY(0)}
                      r={rPx}
                      fill="none"
                      stroke="#2dd4bf"
                      strokeWidth="1.3"
                    />
                  </g>
                );
              })}

              {/* Antinodal (Cực đại) & Nodal (Cực tiểu) Hyperbolas */}
              {showHyperbolas && (
                <>
                  {hyperbolaPaths.antinodal.map((d, i) => (
                    <path
                      key={`anti-${i}`}
                      d={d}
                      fill="none"
                      stroke="#f43f5e"
                      strokeWidth="1.8"
                      opacity="0.85"
                    />
                  ))}
                  {hyperbolaPaths.nodal.map((d, i) => (
                    <path
                      key={`nodal-${i}`}
                      d={d}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="1.4"
                      strokeDasharray="4 4"
                      opacity="0.75"
                    />
                  ))}
                </>
              )}

              {/* Segment S1 - S2 */}
              <line
                x1={mapX(s1x)}
                y1={mapY(0)}
                x2={mapX(s2x)}
                y2={mapY(0)}
                stroke="#475569"
                strokeWidth="1.5"
              />

              {/* Lines d1 and d2 to Probe M */}
              <line
                x1={mapX(s1x)}
                y1={mapY(0)}
                x2={mapX(pointX)}
                y2={mapY(pointY)}
                stroke="#fbbf24"
                strokeWidth="1.6"
                strokeDasharray="3 3"
              />
              <line
                x1={mapX(s2x)}
                y1={mapY(0)}
                x2={mapX(pointX)}
                y2={mapY(pointY)}
                stroke="#fbbf24"
                strokeWidth="1.6"
                strokeDasharray="3 3"
              />

              {/* Sources S1 & S2 */}
              <circle cx={mapX(s1x)} cy={mapY(0)} r="7" fill="#0284c7" stroke="#fff" strokeWidth="2" />
              <text x={mapX(s1x)} y={mapY(0) + 20} fill="#38bdf8" fontSize="11" fontWeight="700" textAnchor="middle">
                S₁
              </text>

              <circle cx={mapX(s2x)} cy={mapY(0)} r="7" fill="#0d9488" stroke="#fff" strokeWidth="2" />
              <text x={mapX(s2x)} y={mapY(0) + 20} fill="#2dd4bf" fontSize="11" fontWeight="700" textAnchor="middle">
                S₂
              </text>

              {/* Probe Point M */}
              <circle
                cx={mapX(pointX)}
                cy={mapY(pointY)}
                r="7.5"
                fill="#f59e0b"
                stroke="#ffffff"
                strokeWidth="2"
              />
              <text
                x={mapX(pointX) + 12}
                y={mapY(pointY) - 8}
                fill="#fbbf24"
                fontSize="11"
                fontWeight="700"
              >
                {renderSvgMathText(`M (A_M = ${probe.resultingAmplitude.toFixed(2)} cm)`)}
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-4">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Bước sóng (λ = v/f)</div>
              <div className="text-sm font-bold text-teal-400 font-mono">
                {probe.wavelength.toFixed(2)} cm
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Khoảng cách d₁, d₂</div>
              <div className="text-sm font-bold text-white font-mono">
                {probe.d1.toFixed(1)} | {probe.d2.toFixed(1)} cm
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Hiệu đường đi (Δd)</div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {probe.pathDifference.toFixed(2)} cm ({probe.interferenceOrder.toFixed(2)}λ)
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Độ lệch pha (Δφ)</div>
              <div className="text-sm font-bold text-sky-400 font-mono">
                {(probe.phaseDifference / Math.PI).toFixed(2)}π rad
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">
                <MathRenderer content="Biên độ tại M (A_M)" />
              </div>
              <div className="text-sm font-bold text-rose-400 font-mono">
                {probe.resultingAmplitude.toFixed(2)} cm
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-teal-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số hai nguồn sóng</h4>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Khoảng cách hai nguồn S₁S₂ (d)</span>
              <span className="font-mono text-teal-700">{sourceDistance} cm</span>
            </div>
            <input
              type="range"
              min={4}
              max={24}
              step={1}
              value={sourceDistance}
              onChange={e => setSourceDistance(Number(e.target.value))}
              className="w-full accent-teal-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Tần số sóng (f)</span>
              <span className="font-mono text-sky-700">{frequency} Hz</span>
            </div>
            <input
              type="range"
              min={2}
              max={10}
              step={0.5}
              value={frequency}
              onChange={e => setFrequency(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Tốc độ truyền sóng (v)</span>
              <span className="font-mono text-emerald-700">{waveSpeed} cm/s</span>
            </div>
            <input
              type="range"
              min={10}
              max={40}
              step={2}
              value={waveSpeed}
              onChange={e => setWaveSpeed(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Biên độ mỗi nguồn (A)</span>
              <span className="font-mono text-rose-600">{amplitude} cm</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.5}
              value={amplitude}
              onChange={e => setAmplitude(Number(e.target.value))}
              className="w-full accent-rose-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-slate-700">
              Hiển thị họ đường Cực đại (đỏ) & Cực tiểu (nét đứt)
            </span>
            <input
              type="checkbox"
              checked={showHyperbolas}
              onChange={e => setShowHyperbolas(e.target.checked)}
              className="w-4 h-4 accent-teal-600 cursor-pointer"
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h5 className="text-xs font-bold text-slate-700 mb-2">
              <MathRenderer content="Dao động tổng hợp tại điểm M: u_M(t)" />
            </h5>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={oscillationData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="t" unit="s" tick={{ fontSize: 10 }} />
                  <YAxis domain={[-2 * amplitude - 0.5, 2 * amplitude + 0.5]} unit="cm" tick={{ fontSize: 10 }} width={36} />
                  <Tooltip />
                  <Line type="monotone" dataKey="u" stroke="#0d9488" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT 7: STANDING WAVES ON A STRING
// ============================================================================
const StandingWavesSim: React.FC = () => {
  const [length, setLength] = useState<number>(2.4); // m
  const [tension, setTension] = useState<number>(36); // N
  const [mu, setMu] = useState<number>(0.01); // kg/m
  const [harmonic, setHarmonic] = useState<number>(3); // n
  const [t, setT] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  const info = useMemo(
    () =>
      calculateStandingWave({
        length,
        tension,
        linearMassDensity: mu,
        harmonic,
      }),
    [length, tension, mu, harmonic]
  );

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

  // Build SVG wave paths (instantaneous string + upper/lower envelope)
  const { instantPath, envTopPath, envBotPath } = useMemo(() => {
    const inst: string[] = [];
    const top: string[] = [];
    const bot: string[] = [];
    const steps = 120;
    const ampPx = 68;
    const phase = Math.cos(2 * Math.PI * Math.min(3.5, info.frequency * 0.08) * t);

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const sx = 50 + frac * 580;
      const spatial = Math.sin(info.harmonic * Math.PI * frac);
      const sy = 140 - ampPx * spatial * phase;
      const syTop = 140 - ampPx * spatial;
      const syBot = 140 + ampPx * spatial;

      inst.push(`${i === 0 ? 'M' : 'L'} ${sx} ${sy}`);
      top.push(`${i === 0 ? 'M' : 'L'} ${sx} ${syTop}`);
      bot.push(`${i === 0 ? 'M' : 'L'} ${sx} ${syBot}`);
    }
    return {
      instantPath: inst.join(' '),
      envTopPath: top.join(' '),
      envBotPath: bot.join(' '),
    };
  }, [info.harmonic, info.frequency, t]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
              Sóng dừng trên dây hai đầu cố định — Họa âm bậc n = {info.harmonic}
            </span>
            <h4 className="text-sm font-semibold text-white">
              Số nút sóng: {info.nodesCount} nút (N) | Số bụng sóng: {info.antinodesCount} bụng (B)
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying(p => !p)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white text-xs font-bold transition cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'Tạm dừng' : 'Rung dây'}</span>
            </button>
          </div>
        </div>

        <div className="bg-slate-950 rounded-xl border border-slate-800 p-3">
          <svg viewBox="0 0 680 280" className="w-full h-64 select-none">
            {/* Equilibrium axis */}
            <line
              x1="50"
              y1="140"
              x2="630"
              y2="140"
              stroke="#334155"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />

            {/* Envelope */}
            <path d={envTopPath} fill="none" stroke="#0d9488" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.7" />
            <path d={envBotPath} fill="none" stroke="#0d9488" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.7" />

            {/* Vibrating String */}
            <path d={instantPath} fill="none" stroke="#2dd4bf" strokeWidth="3.2" />

            {/* Fixed end clamps */}
            <rect x="38" y="95" width="12" height="90" rx="3" fill="#64748b" />
            <rect x="630" y="95" width="12" height="90" rx="3" fill="#64748b" />

            {/* Antinode Markers (Bụng sóng) */}
            {info.antinodePositions.map((pos, idx) => {
              const sx = 50 + (pos / length) * 580;
              return (
                <g key={`anti-${idx}`}>
                  <line
                    x1={sx}
                    y1={72}
                    x2={sx}
                    y2={208}
                    stroke="#f59e0b"
                    strokeWidth="1.2"
                    strokeDasharray="2 3"
                  />
                  <text
                    x={sx}
                    y={62}
                    fill="#fbbf24"
                    fontSize="10"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    B{idx + 1}
                  </text>
                </g>
              );
            })}

            {/* Node Markers (Nút sóng) */}
            {info.nodePositions.map((pos, idx) => {
              const sx = 50 + (pos / length) * 580;
              return (
                <g key={`node-${idx}`}>
                  <circle cx={sx} cy={140} r="5.5" fill="#f43f5e" stroke="#fff" strokeWidth="1.5" />
                  <text
                    x={sx}
                    y={235}
                    fill="#fb7185"
                    fontSize="10"
                    fontWeight="700"
                    textAnchor="middle"
                  >
                    N{idx + 1} ({pos.toFixed(2)}m)
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Tốc độ truyền sóng (v)</div>
            <div className="text-sm font-bold text-teal-400 font-mono">
              {info.waveSpeed.toFixed(2)} m/s
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">
              <MathRenderer content="Bước sóng (λ_n = 2L/n)" />
            </div>
            <div className="text-sm font-bold text-sky-400 font-mono">
              {info.wavelength.toFixed(2)} m
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">
              <MathRenderer content="Tần số họa âm (f_n)" />
            </div>
            <div className="text-sm font-bold text-amber-400 font-mono">
              {info.frequency.toFixed(2)} Hz
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Tần số cơ bản (f₁)</div>
            <div className="text-sm font-bold text-rose-400 font-mono">
              {info.fundamentalFrequency.toFixed(2)} Hz
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="w-4 h-4 text-teal-600" />
          <h4 className="font-bold text-slate-800 text-sm">Thông số dây đàn hồi</h4>
        </div>

        <div>
          <span className="text-xs font-semibold text-slate-700 block mb-2">
            Chọn bậc họa âm (Số bó sóng n = {harmonic})
          </span>
          <div className="grid grid-cols-6 gap-1.5">
            {[1, 2, 3, 4, 5, 6].map(n => (
              <button
                key={n}
                onClick={() => setHarmonic(n)}
                className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  harmonic === n
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                n={n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Chiều dài dây (L)</span>
            <span className="font-mono text-teal-700">{length.toFixed(1)} m</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={4.0}
            step={0.2}
            value={length}
            onChange={e => setLength(Number(e.target.value))}
            className="w-full accent-teal-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Lực căng dây (T)</span>
            <span className="font-mono text-sky-700">{tension} N</span>
          </div>
          <input
            type="range"
            min={4}
            max={100}
            step={2}
            value={tension}
            onChange={e => setTension(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Khối lượng trên đơn vị dài (μ)</span>
            <span className="font-mono text-amber-700">{mu.toFixed(3)} kg/m</span>
          </div>
          <input
            type="range"
            min={0.002}
            max={0.05}
            step={0.002}
            value={mu}
            onChange={e => setMu(Number(e.target.value))}
            className="w-full accent-amber-600 cursor-pointer"
          />
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-500">Khoảng cách 2 nút liên tiếp (λ/2):</span>
            <span className="font-mono font-bold text-slate-800">
              {(info.wavelength / 2).toFixed(2)} m
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Khoảng cách nút - bụng liền kề (λ/4):</span>
            <span className="font-mono font-bold text-teal-700">
              {(info.wavelength / 4).toFixed(2)} m
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const WavesSimulations: React.FC<WavesSimProps> = ({ experimentId }) => {
  if (experimentId === 'exp_7_standing_waves') {
    return <StandingWavesSim />;
  }
  return <WaveInterferenceSim />;
};
