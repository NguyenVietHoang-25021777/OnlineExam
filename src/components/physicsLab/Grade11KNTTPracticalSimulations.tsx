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
  Activity,
  Zap,
  BatteryCharging,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
} from 'lucide-react';
import { DifficultyLevel } from './physicsCatalog';
import { MathRenderer } from '../common/MathRenderer';
import {
  calculateDampedForcedResonance,
  OscillationStudyMode,
  calculateUniformElectricFieldDeflection,
  ElectricFieldDirection,
  ParticleChargeSign,
  calculateEmfAndInternalResistancePractical,
} from './physicsEngine';

const LatexText: React.FC<{ text: string }> = ({ text }) => (
  <MathRenderer content={text} />
);

export interface Grade11KNTTSimProps {
  difficulty?: DifficultyLevel;
}

// ============================================================================
// 1. EXPERIMENT #39 — DAMPED, FORCED OSCILLATIONS & RESONANCE
//    Canonical ID: exp_g11_damped_forced_resonance
//    KNTT Grade 11 Main Textbook — Chương I, Bài 6
// ============================================================================

export const DampedForcedResonanceLab: React.FC<Grade11KNTTSimProps> = ({
  difficulty = 'intermediate',
}) => {
  const [mode, setMode] = useState<OscillationStudyMode>('damped');
  const [massKg, setMassKg] = useState<number>(0.5);
  const [springConstantNPerM, setSpringConstantNPerM] = useState<number>(20);
  const [dampingCoeffNsPerM, setDampingCoeffNsPerM] = useState<number>(0.6);
  const [comparisonDampingCoeffNsPerM, setComparisonDampingCoeffNsPerM] =
    useState<number>(1.8);
  const [initialDisplacementM, setInitialDisplacementM] = useState<number>(0.08);
  const [drivingForceAmplitudeN, setDrivingForceAmplitudeN] =
    useState<number>(1.2);
  const [drivingOmegaRadPerS, setDrivingOmegaRadPerS] = useState<number>(6.32);
  const [elapsedTimeS, setElapsedTimeS] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showRegimeComparison, setShowRegimeComparison] =
    useState<boolean>(false);
  const [showAnswers, setShowAnswers] = useState<boolean>(false);

  const simResult = useMemo(
    () =>
      calculateDampedForcedResonance({
        mode,
        massKg,
        springConstantNPerM,
        dampingCoeffNsPerM,
        comparisonDampingCoeffNsPerM,
        initialDisplacementM,
        initialVelocityMps: 0,
        drivingForceAmplitudeN,
        drivingAngularFrequencyRadPerS: drivingOmegaRadPerS,
        elapsedTimeS,
        simulationDurationS: 8,
      }),
    [
      mode,
      massKg,
      springConstantNPerM,
      dampingCoeffNsPerM,
      comparisonDampingCoeffNsPerM,
      initialDisplacementM,
      drivingForceAmplitudeN,
      drivingOmegaRadPerS,
      elapsedTimeS,
    ]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setElapsedTimeS((prev) => {
        const next = prev + 0.04;
        return next > 8 ? 0 : Number(next.toFixed(2));
      });
    }, 40);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const handleReset = () => {
    setIsPlaying(false);
    setMode('damped');
    setMassKg(0.5);
    setSpringConstantNPerM(20);
    setDampingCoeffNsPerM(0.6);
    setComparisonDampingCoeffNsPerM(1.8);
    setInitialDisplacementM(0.08);
    setDrivingForceAmplitudeN(1.2);
    setDrivingOmegaRadPerS(6.32);
    setElapsedTimeS(0);
    setShowRegimeComparison(false);
  };

  const applyDampingRegimePreset = (targetZeta: number) => {
    const bCrit = 2 * Math.sqrt(springConstantNPerM * massKg);
    setMode('damped');
    setDampingCoeffNsPerM(Number((targetZeta * bCrit).toFixed(2)));
    setElapsedTimeS(0);
  };

  const applyDrivingFrequencyPreset = (omegaVal: number) => {
    setMode('forced_resonance');
    setDrivingOmegaRadPerS(Number(Math.max(0.2, omegaVal).toFixed(2)));
    setElapsedTimeS(0);
  };

  const regimeBadgeLabel: Record<string, string> = {
    undamped: 'Không tắt dần (ζ = 0)',
    underdamped: 'Tắt dần dưới tới hạn (ζ < 1)',
    critically_damped: 'Tắt dần tới hạn (ζ = 1)',
    overdamped: 'Tắt dần quá tới hạn (ζ > 1)',
  };

  // Visual coordinates for SVG mass-spring-damper
  const eqY = 145;
  const maxVisualDispPx = 65;
  const scalePxPerM = 550;
  const visualDispPx = Math.max(
    -maxVisualDispPx,
    Math.min(maxVisualDispPx, simResult.currentDisplacementM * scalePxPerM)
  );
  const blockY = eqY + visualDispPx;

  return (
    <div className="space-y-6 text-slate-900">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white rounded-2xl p-6 shadow-lg border border-indigo-700/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold uppercase tracking-wider mb-2">
              <Activity className="w-3.5 h-3.5" />
              Vật lí 11 KNTT • Chương I • Bài 6 (#39)
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Dao động tắt dần, Dao động cưỡng bức & Hiện tượng Cộng hưởng
            </h2>
            <p className="text-indigo-200 text-sm mt-1">
              Khảo sát phương trình động lực học{' '}
              <LatexText text="$m\ddot{x} + b\dot{x} + kx = F_0\cos(\omega t)$" />
              , so sánh các chế độ cản và xác định đỉnh cộng hưởng biên độ{' '}
              <LatexText text="$\omega_{\text{res}} = \sqrt{\omega_0^2 - 2\beta^2}$" />.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow transition"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" /> Tạm dừng
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" /> Chạy mô phỏng
                </>
              )}
            </button>
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm border border-white/15 transition"
            >
              <RotateCcw className="w-4 h-4" /> Đặt lại
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mt-5">
          <button
            onClick={() => {
              setMode('free');
              setElapsedTimeS(0);
            }}
            className={`px-4 py-2.5 rounded-xl text-left border transition ${
              mode === 'free'
                ? 'bg-white text-indigo-950 border-white font-semibold shadow-sm'
                : 'bg-indigo-950/50 text-indigo-200 border-indigo-700/50 hover:bg-indigo-900/60'
            }`}
          >
            <div className="text-xs uppercase tracking-wider opacity-75">
              Chế độ A
            </div>
            <div className="text-sm font-bold">
              Dao động tự do (Không cản, b = 0)
            </div>
          </button>
          <button
            onClick={() => {
              setMode('damped');
              setElapsedTimeS(0);
            }}
            className={`px-4 py-2.5 rounded-xl text-left border transition ${
              mode === 'damped'
                ? 'bg-white text-indigo-950 border-white font-semibold shadow-sm'
                : 'bg-indigo-950/50 text-indigo-200 border-indigo-700/50 hover:bg-indigo-900/60'
            }`}
          >
            <div className="text-xs uppercase tracking-wider opacity-75">
              Chế độ B
            </div>
            <div className="text-sm font-bold">
              Dao động tắt dần (So sánh hệ số cản b)
            </div>
          </button>
          <button
            onClick={() => {
              setMode('forced_resonance');
              setElapsedTimeS(0);
            }}
            className={`px-4 py-2.5 rounded-xl text-left border transition ${
              mode === 'forced_resonance'
                ? 'bg-white text-indigo-950 border-white font-semibold shadow-sm'
                : 'bg-indigo-950/50 text-indigo-200 border-indigo-700/50 hover:bg-indigo-900/60'
            }`}
          >
            <div className="text-xs uppercase tracking-wider opacity-75">
              Chế độ C
            </div>
            <div className="text-sm font-bold">
              Dao động cưỡng bức & Cộng hưởng cơ
            </div>
          </button>
        </div>
      </div>

      {/* Main Grid: Left Controls + Right Apparatus & Readouts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls Column */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-2">
            Thông số hệ dao động & Ngoại lực
          </h3>

          {/* Mass m */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Khối lượng vật nặng m (kg)</span>
              <span className="text-indigo-600 font-mono">
                {massKg.toFixed(2)} kg
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={2.0}
              step={0.05}
              value={massKg}
              onChange={(e) => setMassKg(parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          {/* Spring constant k */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Độ cứng lò xo k (N/m)</span>
              <span className="text-indigo-600 font-mono">
                {springConstantNPerM.toFixed(1)} N/m
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={80}
              step={1}
              value={springConstantNPerM}
              onChange={(e) =>
                setSpringConstantNPerM(parseFloat(e.target.value))
              }
              className="w-full accent-indigo-600"
            />
          </div>

          {/* Damping coefficient b */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Hệ số lực cản nhớt b (N·s/m)</span>
              <span className="text-indigo-600 font-mono">
                {mode === 'free'
                  ? '0.00 (Chế độ tự do)'
                  : `${dampingCoeffNsPerM.toFixed(2)} N·s/m`}
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={12.0}
              step={0.05}
              disabled={mode === 'free'}
              value={dampingCoeffNsPerM}
              onChange={(e) =>
                setDampingCoeffNsPerM(parseFloat(e.target.value))
              }
              className="w-full accent-indigo-600 disabled:opacity-40"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => applyDampingRegimePreset(0.12)}
                className="px-2.5 py-1 text-xs rounded-md bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-medium border border-slate-200 transition"
              >
                Dưới tới hạn (ζ = 0.12)
              </button>
              <button
                type="button"
                onClick={() => applyDampingRegimePreset(1.0)}
                className="px-2.5 py-1 text-xs rounded-md bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-medium border border-slate-200 transition"
              >
                Tới hạn (ζ = 1.0)
              </button>
              <button
                type="button"
                onClick={() => applyDampingRegimePreset(1.6)}
                className="px-2.5 py-1 text-xs rounded-md bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 font-medium border border-slate-200 transition"
              >
                Quá tới hạn (ζ = 1.6)
              </button>
            </div>
          </div>

          {/* Secondary damping b2 for comparison */}
          {mode !== 'forced_resonance' && (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Hệ số cản đối chứng b₂ (N·s/m)</span>
                <span className="text-amber-600 font-mono">
                  {comparisonDampingCoeffNsPerM.toFixed(2)} N·s/m
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={12.0}
                step={0.1}
                value={comparisonDampingCoeffNsPerM}
                onChange={(e) =>
                  setComparisonDampingCoeffNsPerM(parseFloat(e.target.value))
                }
                className="w-full accent-amber-600"
              />
            </div>
          )}

          {/* Initial displacement x0 */}
          {mode !== 'forced_resonance' && (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Biên độ kéo ban đầu x₀ (m)</span>
                <span className="text-indigo-600 font-mono">
                  {(initialDisplacementM * 100).toFixed(1)} cm
                </span>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.12}
                step={0.005}
                value={initialDisplacementM}
                onChange={(e) =>
                  setInitialDisplacementM(parseFloat(e.target.value))
                }
                className="w-full accent-indigo-600"
              />
            </div>
          )}

          {/* Forced Oscillation controls */}
          {mode === 'forced_resonance' && (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 space-y-3">
              <div className="text-xs font-bold text-indigo-950 uppercase tracking-wide">
                Ngoại lực tuần hoàn F(t) = F₀·cos(ωt)
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Biên độ ngoại lực F₀ (N)</span>
                  <span className="text-indigo-700 font-mono">
                    {drivingForceAmplitudeN.toFixed(2)} N
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={4.0}
                  step={0.1}
                  value={drivingForceAmplitudeN}
                  onChange={(e) =>
                    setDrivingForceAmplitudeN(parseFloat(e.target.value))
                  }
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Tần số góc ngoại lực ω (rad/s)</span>
                  <span className="text-indigo-700 font-mono">
                    {drivingOmegaRadPerS.toFixed(2)} rad/s (ω/ω₀ ={' '}
                    {simResult.frequencyRatioOmegaToOmega0.toFixed(2)})
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={Number(
                    (simResult.naturalAngularFrequencyRadPerS * 2.1).toFixed(1)
                  )}
                  step={0.05}
                  value={drivingOmegaRadPerS}
                  onChange={(e) =>
                    setDrivingOmegaRadPerS(parseFloat(e.target.value))
                  }
                  className="w-full accent-indigo-600"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() =>
                      applyDrivingFrequencyPreset(
                        0.5 * simResult.naturalAngularFrequencyRadPerS
                      )
                    }
                    className="px-2 py-1 text-xs rounded bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-medium"
                  >
                    0.5·ω₀
                  </button>
                  {simResult.hasDisplacementResonancePeak && (
                    <button
                      type="button"
                      onClick={() =>
                        applyDrivingFrequencyPreset(
                          simResult.displacementResonanceOmegaRadPerS
                        )
                      }
                      className="px-2 py-1 text-xs rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      Đỉnh cộng hưởng biên độ ω_res ={' '}
                      {simResult.displacementResonanceOmegaRadPerS.toFixed(2)}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      applyDrivingFrequencyPreset(
                        simResult.naturalAngularFrequencyRadPerS
                      )
                    }
                    className="px-2 py-1 text-xs rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                  >
                    Tần số riêng ω₀ ={' '}
                    {simResult.naturalAngularFrequencyRadPerS.toFixed(2)}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyDrivingFrequencyPreset(
                        1.5 * simResult.naturalAngularFrequencyRadPerS
                      )
                    }
                    className="px-2 py-1 text-xs rounded bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-medium"
                  >
                    1.5·ω₀
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Time scrubber */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Thời điểm khảo sát t (s)</span>
              <span className="text-slate-900 font-mono">
                {elapsedTimeS.toFixed(2)} s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={0.05}
              value={elapsedTimeS}
              onChange={(e) => setElapsedTimeS(parseFloat(e.target.value))}
              className="w-full accent-slate-700"
            />
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showRegimeComparison}
                onChange={(e) => setShowRegimeComparison(e.target.checked)}
                className="rounded text-indigo-600"
              />
              Hiển thị đồng thời 3 chế độ cản (ζ = 0.15; 1.0; 1.8)
            </label>
          </div>
        </div>

        {/* Apparatus & Readouts Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* SVG Mechanical Oscillator Apparatus */}
          <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 text-white shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                Mô hình Con lắc lò xo – Giảm chấn nhớt – Bộ kích thích cưỡng bức
              </span>
              <span className="px-2.5 py-1 rounded-md bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold">
                {regimeBadgeLabel[simResult.dampingRegime]}
              </span>
            </div>

            <svg
              viewBox="0 0 640 280"
              className="w-full h-64 bg-slate-900/90 rounded-xl border border-slate-800"
            >
              {/* Top Support Frame / Harmonic Exciter */}
              <rect
                x="110"
                y="18"
                width="220"
                height="16"
                rx="4"
                fill={mode === 'forced_resonance' ? '#4f46e5' : '#334155'}
              />
              <text
                x="220"
                y="30"
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="10"
                fontWeight="bold"
              >
                {mode === 'forced_resonance'
                  ? `BỘ KÍCH THÍCH F(t) = ${drivingForceAmplitudeN.toFixed(1)}·cos(${drivingOmegaRadPerS.toFixed(2)}t) N`
                  : 'GIÁ ĐỠ CỐ ĐỊNH'}
              </text>

              {/* Equilibrium line x = 0 */}
              <line
                x1="70"
                y1={eqY}
                x2="580"
                y2={eqY}
                stroke="#38bdf8"
                strokeDasharray="6 4"
                strokeWidth="1.5"
              />
              <text
                x="585"
                y={eqY + 4}
                fill="#38bdf8"
                fontSize="11"
                fontWeight="bold"
              >
                x = 0 (VTCB)
              </text>

              {/* Spring Coils (Left branch at x=180) */}
              <path
                d={`M 180 34 L 180 50 L 166 62 L 194 76 L 166 90 L 194 104 L 166 118 L 180 ${
                  blockY - 24
                }`}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Viscous Damper Dashpot (Right branch at x=260) */}
              <line
                x1="260"
                y1="34"
                x2="260"
                y2="78"
                stroke="#94a3b8"
                strokeWidth="3"
              />
              <rect
                x="244"
                y="78"
                width="32"
                height="48"
                rx="3"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
              />
              {/* Damper fluid */}
              <rect
                x="246"
                y="95"
                width="28"
                height="29"
                fill="#f59e0b"
                fillOpacity={mode === 'free' ? 0.08 : 0.35}
              />
              {/* Damper piston rod */}
              <line
                x1="260"
                y1={Math.min(122, Math.max(82, 102 + visualDispPx * 0.3))}
                x2="260"
                y2={blockY - 24}
                stroke="#fbbf24"
                strokeWidth="3"
              />
              <line
                x1="248"
                y1={Math.min(122, Math.max(82, 102 + visualDispPx * 0.3))}
                x2="272"
                y2={Math.min(122, Math.max(82, 102 + visualDispPx * 0.3))}
                stroke="#fbbf24"
                strokeWidth="4"
              />

              {/* Oscillating Mass Block */}
              <rect
                x="150"
                y={blockY - 24}
                width="140"
                height="48"
                rx="10"
                fill="#3b82f6"
                stroke="#93c5fd"
                strokeWidth="2"
              />
              <text
                x="220"
                y={blockY - 2}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="12"
                fontWeight="bold"
              >
                m = {massKg.toFixed(2)} kg
              </text>
              <text
                x="220"
                y={blockY + 14}
                textAnchor="middle"
                fill="#dbeafe"
                fontSize="11"
              >
                x = {(simResult.currentDisplacementM * 100).toFixed(2)} cm
              </text>

              {/* Velocity vector */}
              {Math.abs(simResult.currentVelocityMps) > 0.01 && (
                <g>
                  <line
                    x1="315"
                    y1={blockY}
                    x2="315"
                    y2={
                      blockY +
                      Math.max(
                        -45,
                        Math.min(45, simResult.currentVelocityMps * 45)
                      )
                    }
                    stroke="#10b981"
                    strokeWidth="3"
                  />
                  <text
                    x="324"
                    y={blockY + 4}
                    fill="#34d399"
                    fontSize="11"
                    fontWeight="bold"
                  >
                    v = {simResult.currentVelocityMps.toFixed(2)} m/s
                  </text>
                </g>
              )}

              {/* Live Formula Summary Box inside SVG */}
              <rect
                x="395"
                y="24"
                width="225"
                height="100"
                rx="8"
                fill="#0f172a"
                stroke="#334155"
              />
              <text
                x="408"
                y="45"
                fill="#93c5fd"
                fontSize="11"
                fontWeight="bold"
              >
                Thông số đặc trưng hệ:
              </text>
              <text x="408" y="64" fill="#e2e8f0" fontSize="11">
                ω₀ = {simResult.naturalAngularFrequencyRadPerS.toFixed(2)} rad/s
                (f₀ = {simResult.naturalFrequencyHz.toFixed(2)} Hz)
              </text>
              <text x="408" y="82" fill="#e2e8f0" fontSize="11">
                b<tspan baselineShift="sub" fontSize="8">th</tspan> = {simResult.criticalDampingCoeffNsPerM.toFixed(2)} N·s/m |
                ζ = {simResult.dampingRatioZeta.toFixed(3)}
              </text>
              <text x="408" y="100" fill="#fde047" fontSize="11">
                ω<tspan baselineShift="sub" fontSize="8">res</tspan>(x) ={' '}
                {simResult.displacementResonanceOmegaRadPerS.toFixed(2)} rad/s
              </text>
              <text x="408" y="116" fill="#34d399" fontSize="11">
                A<tspan baselineShift="sub" fontSize="8">max</tspan>(ω<tspan baselineShift="sub" fontSize="8">res</tspan>) ={' '}
                {(simResult.peakDisplacementAmplitudeM * 100).toFixed(2)} cm
              </text>
            </svg>
          </div>

          {/* Numeric Readout Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Tần số góc riêng ω₀</div>
              <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                {simResult.naturalAngularFrequencyRadPerS.toFixed(2)} rad/s
              </div>
              <div className="text-[11px] text-slate-500">
                Chu kì T₀ = {simResult.naturalPeriodS.toFixed(2)} s
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Hệ số tắt dần β & ζ</div>
              <div className="text-lg font-bold text-indigo-700 font-mono mt-0.5">
                β = {simResult.dampingFactorBetaPerS.toFixed(2)} s⁻¹
              </div>
              <div className="text-[11px] text-slate-500">
                Tỉ số tắt dần ζ = {simResult.dampingRatioZeta.toFixed(3)}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Đỉnh cộng hưởng biên độ
              </div>
              <div className="text-lg font-bold text-emerald-700 font-mono mt-0.5">
                <LatexText text={`$\\omega_{\\text{res}} = ${simResult.displacementResonanceOmegaRadPerS.toFixed(2)}\\ \\text{rad/s}$`} />
              </div>
              <div className="text-[11px] text-slate-500">
                <LatexText text={`$A_{\\text{peak}} = ${(simResult.peakDisplacementAmplitudeM * 100).toFixed(2)}\\ \\text{cm}$`} />
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">
                Biên độ cưỡng bức A(ω)
              </div>
              <div className="text-lg font-bold text-amber-700 font-mono mt-0.5">
                {(simResult.steadyStateAmplitudeM * 100).toFixed(2)} cm
              </div>
              <div className="text-[11px] text-slate-500">
                Độ lệch pha δ = {simResult.steadyStatePhaseLagDeg.toFixed(1)}°
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Charts: Time Response x(t) and Resonance Curve A(omega) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Time-domain chart x(t) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Đồ thị li độ theo thời gian x(t) & Đường bao tắt dần
              </h4>
              <p className="text-xs text-slate-500">
                So sánh dao động hiện tại với dao động tự do (b=0) và hệ số cản
                đối chứng b₂
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="timeS"
                  label={{
                    value: 't (s)',
                    position: 'insideBottomRight',
                    offset: -5,
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  label={{
                    value: 'x (m)',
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
                  dataKey="displacementM"
                  name={
                    mode === 'forced_resonance'
                      ? 'Cưỡng bức dừng x(t)'
                      : `Li độ x(t) [b=${simResult.effectiveDampingCoeffNsPerM.toFixed(2)}]`
                  }
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="undampedFreeDisplacementM"
                  name="Tự do không cản (b=0)"
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                />
                {mode !== 'forced_resonance' && (
                  <Line
                    type="monotone"
                    dataKey="comparisonDampedDisplacementM"
                    name={`Đối chứng [b₂=${comparisonDampingCoeffNsPerM.toFixed(2)}]`}
                    stroke="#d97706"
                    strokeWidth={1.8}
                    dot={false}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="upperEnvelopeM"
                  name="Đường bao +A(t)"
                  stroke="#10b981"
                  strokeDasharray="3 3"
                  strokeWidth={1.3}
                  dot={false}
                />
                {showRegimeComparison && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="criticallyDampedRefM"
                      name="Tới hạn (ζ=1.0)"
                      stroke="#dc2626"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="overdampedRefM"
                      name="Quá tới hạn (ζ=1.8)"
                      stroke="#7c3aed"
                      strokeWidth={2}
                      dot={false}
                    />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Frequency-domain Resonance Sweep Curve A(omega) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900">
                Đường cong cộng hưởng biên độ A(ω) theo tần số góc ngoại lực
              </h4>
              <p className="text-xs text-slate-500">
                Đỉnh biên độ tại{' '}
                <LatexText text="$\omega_{\text{res}} = \sqrt{\omega_0^2 - 2\beta^2}$" />{' '}
                nhọn hơn khi lực cản môi trường b nhỏ
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.resonanceSweepData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="omegaRadPerS"
                  label={{
                    value: 'ω (rad/s)',
                    position: 'insideBottomRight',
                    offset: -5,
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  label={{
                    value: 'A(ω) (m)',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  x={Number(
                    simResult.naturalAngularFrequencyRadPerS.toFixed(3)
                  )}
                  stroke="#6366f1"
                  strokeDasharray="4 4"
                  label={{
                    value: 'ω₀',
                    position: 'top',
                    fill: '#4f46e5',
                    fontSize: 11,
                  }}
                />
                {simResult.hasDisplacementResonancePeak && (
                  <ReferenceLine
                    x={Number(
                      simResult.displacementResonanceOmegaRadPerS.toFixed(3)
                    )}
                    stroke="#059669"
                    strokeDasharray="3 3"
                    label={{
                      value: 'ω(res)',
                      position: 'insideTopLeft',
                      fill: '#059669',
                      fontSize: 11,
                    }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="amplitudeLightDampingM"
                  name="Cản nhỏ (0.5·b)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="amplitudeCurrentM"
                  name={`Cản hiện tại (b=${dampingCoeffNsPerM.toFixed(2)})`}
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="amplitudeHeavyDampingM"
                  name="Cản lớn (2.0·b)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Scientific Theory & Inquiry Questions */}
      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <HelpCircle className="w-4 h-4 text-indigo-600" />
            Cơ sở lí thuyết & Câu hỏi khám phá định lượng (Vật lí 11 KNTT – Bài
            6)
          </div>
          <button
            type="button"
            onClick={() => setShowAnswers((s) => !s)}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            {showAnswers ? 'Ẩn lời giải' : 'Xem gợi ý & lời giải'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5">
            <div className="font-bold text-slate-900">
              <LatexText text="Câu hỏi 1: Sự khác biệt giữa $\omega_{\text{res}}$ (biên độ li độ) và $\omega_0$?" />
            </div>
            <p>
              Vì sao đỉnh cộng hưởng biên độ li độ nằm tại{' '}
              <LatexText text="$\omega_{\text{res}} = \sqrt{\omega_0^2 - 2\beta^2}$" />{' '}
              hơi nhỏ hơn tần số góc riêng <LatexText text="$\omega_0$" /> khi có
              lực cản nhớt?
            </p>
            {showAnswers && (
              <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                Mẫu số của biên độ cưỡng bức{' '}
                <LatexText text="$A(\omega) = \frac{F_0/m}{\sqrt{(\omega_0^2 - \omega^2)^2 + 4\beta^2\omega^2}}$" />{' '}
                đạt cực tiểu khi đạo hàm theo <LatexText text="$\omega^2$" />{' '}
                bằng 0, cho{' '}
                <LatexText text="$\omega_{\text{res}} = \sqrt{\omega_0^2 - 2\beta^2} < \omega_0$" />
                . Khi lực cản rất nhỏ (<LatexText text="$\beta \ll \omega_0$" />
                ), ta mới xấp xỉ <LatexText text="$\omega_{\text{res}} \approx \omega_0$" />.
              </div>
            )}
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5">
            <div className="font-bold text-slate-900">
              Câu hỏi 2: Ứng dụng của chế độ tắt dần tới hạn (ζ = 1)?
            </div>
            <p>
              Trong bộ giảm xóc ô tô hoặc cơ cấu đóng cửa tự động, vì sao kĩ sư
              thiết kế hệ số cản xấp xỉ giá trị tới hạn{' '}
              <LatexText text="$b_{\text{th}} = 2\sqrt{km}$" />?
            </p>
            {showAnswers && (
              <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                Ở chế độ tắt dần tới hạn (<LatexText text="$\zeta = 1$" />
                ), hệ trở về vị trí cân bằng nhanh nhất mà không bị vọt lố hay
                dao động qua lại như trường hợp dưới tới hạn (
                <LatexText text="$\zeta < 1$" />
                ).
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. EXPERIMENT #40 — UNIFORM ELECTRIC FIELD & CHARGED PARTICLE DEFLECTION
//    Canonical ID: exp_g11_uniform_electric_field_deflection
//    KNTT Grade 11 Main Textbook — Chương III, Bài 18 (và Bài 19)
// ============================================================================

export const UniformElectricFieldDeflectionLab: React.FC<Grade11KNTTSimProps> =
  () => {
    const [plateVoltageVolts, setPlateVoltageVolts] = useState<number>(400);
    const [plateSeparationMeters, setPlateSeparationMeters] =
      useState<number>(0.04);
    const [plateLengthMeters, setPlateLengthMeters] = useState<number>(0.1);
    const [screenDistanceAfterPlatesMeters, setScreenDistanceAfterPlatesMeters] =
      useState<number>(0.06);
    const [fieldDirection, setFieldDirection] =
      useState<ElectricFieldDirection>('downward');
    const [chargeSign, setChargeSign] =
      useState<ParticleChargeSign>('negative');
    const [chargeMagnitudeCoulombs, setChargeMagnitudeCoulombs] =
      useState<number>(1.6e-19);
    const [particleMassKg, setParticleMassKg] = useState<number>(9.11e-31);
    const [initialSpeedMps, setInitialSpeedMps] = useState<number>(1.8e7);
    const [entryAngleDeg, setEntryAngleDeg] = useState<number>(0);
    const [entryY0Meters, setEntryY0Meters] = useState<number>(0);
    const [showComparisonPaths, setShowComparisonPaths] =
      useState<boolean>(true);
    const [showAnswers, setShowAnswers] = useState<boolean>(false);

    const simResult = useMemo(
      () =>
        calculateUniformElectricFieldDeflection({
          plateVoltageVolts,
          plateSeparationMeters,
          plateLengthMeters,
          screenDistanceAfterPlatesMeters,
          fieldDirection,
          chargeSign,
          chargeMagnitudeCoulombs,
          particleMassKg,
          initialSpeedMps,
          entryAngleDeg,
          entryY0Meters,
        }),
      [
        plateVoltageVolts,
        plateSeparationMeters,
        plateLengthMeters,
        screenDistanceAfterPlatesMeters,
        fieldDirection,
        chargeSign,
        chargeMagnitudeCoulombs,
        particleMassKg,
        initialSpeedMps,
        entryAngleDeg,
        entryY0Meters,
      ]
    );

    const applyParticlePreset = (
      preset: 'electron' | 'proton' | 'alpha' | 'neutral'
    ) => {
      if (preset === 'electron') {
        setChargeSign('negative');
        setChargeMagnitudeCoulombs(1.6e-19);
        setParticleMassKg(9.11e-31);
        setInitialSpeedMps(1.8e7);
        setPlateVoltageVolts(400);
      } else if (preset === 'proton') {
        setChargeSign('positive');
        setChargeMagnitudeCoulombs(1.6e-19);
        setParticleMassKg(1.67e-27);
        setInitialSpeedMps(4.5e5);
        setPlateVoltageVolts(500);
      } else if (preset === 'alpha') {
        setChargeSign('positive');
        setChargeMagnitudeCoulombs(3.2e-19);
        setParticleMassKg(6.64e-27);
        setInitialSpeedMps(3.2e5);
        setPlateVoltageVolts(500);
      } else {
        setChargeSign('neutral');
      }
    };

    const handleReset = () => {
      setPlateVoltageVolts(400);
      setPlateSeparationMeters(0.04);
      setPlateLengthMeters(0.1);
      setScreenDistanceAfterPlatesMeters(0.06);
      setFieldDirection('downward');
      setChargeSign('negative');
      setChargeMagnitudeCoulombs(1.6e-19);
      setParticleMassKg(9.11e-31);
      setInitialSpeedMps(1.8e7);
      setEntryAngleDeg(0);
      setEntryY0Meters(0);
    };

    // Convert trajectory coordinates into SVG coordinates
    const totalLengthX =
      simResult.plateLengthMeters + simResult.screenDistanceAfterPlatesMeters;
    const halfGap = simResult.plateSeparationMeters / 2;
    const svgPlateLeft = 80;
    const svgScreenX = 560;
    const svgTotalSpanX = svgScreenX - svgPlateLeft;
    const svgPlateRight =
      svgPlateLeft +
      (simResult.plateLengthMeters / totalLengthX) * svgTotalSpanX;
    const svgCenterY = 140;
    const svgHalfGapPx = 75;

    const mapXToSvg = (x: number) =>
      svgPlateLeft + (x / totalLengthX) * svgTotalSpanX;
    const mapYToSvg = (y: number) => {
      const clampedY = Math.max(-halfGap * 1.4, Math.min(halfGap * 1.4, y));
      return svgCenterY - (clampedY / halfGap) * svgHalfGapPx;
    };

    const mainPolylinePoints = simResult.trajectorySeries
      .map((pt) => `${mapXToSvg(pt.xMeters).toFixed(1)},${mapYToSvg(pt.yMeters).toFixed(1)}`)
      .join(' ');
    const posPolylinePoints = simResult.trajectorySeries
      .map(
        (pt) =>
          `${mapXToSvg(pt.xMeters).toFixed(1)},${mapYToSvg(pt.yPositiveChargeMeters).toFixed(1)}`
      )
      .join(' ');
    const negPolylinePoints = simResult.trajectorySeries
      .map(
        (pt) =>
          `${mapXToSvg(pt.xMeters).toFixed(1)},${mapYToSvg(pt.yNegativeChargeMeters).toFixed(1)}`
      )
      .join(' ');
    const neuPolylinePoints = simResult.trajectorySeries
      .map(
        (pt) =>
          `${mapXToSvg(pt.xMeters).toFixed(1)},${mapYToSvg(pt.yNeutralParticleMeters).toFixed(1)}`
      )
      .join(' ');

    return (
      <div className="space-y-6 text-slate-900">
        {/* Header */}
        <div className="bg-gradient-to-r from-sky-900 via-blue-900 to-slate-900 text-white rounded-2xl p-6 shadow-lg border border-sky-700/40">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-sky-500/20 border border-sky-400/30 text-sky-200 text-xs font-semibold uppercase tracking-wider mb-2">
                <Zap className="w-3.5 h-3.5" />
                Vật lí 11 KNTT • Chương III • Bài 18 (#40)
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Điện trường đều & Chuyển động của hạt mang điện giữa hai bản
                phẳng
              </h2>
              <p className="text-sky-200 text-sm mt-1">
                Khảo sát cường độ điện trường đều{' '}
                <LatexText text="$E = \frac{U}{d}$" />, lực điện{' '}
                <LatexText text="$\vec{F} = q\vec{E}$" />, quỹ đạo parabol trong
                vùng bản phẳng (<LatexText text="$0 \le x \le L$" />) và chuyển
                động thẳng đều sau khi ra khỏi bản (<LatexText text="$x > L$" />
                ).
              </p>
            </div>
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm border border-white/15 transition"
            >
              <RotateCcw className="w-4 h-4" /> Đặt lại
            </button>
          </div>

          {/* Particle Presets & Charge Sign Selector */}
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <span className="text-xs font-semibold text-sky-200 mr-1">
              Chọn hạt khảo sát:
            </span>
            <button
              type="button"
              onClick={() => applyParticlePreset('electron')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                chargeSign === 'negative'
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-sky-950/60 text-sky-200 border-sky-700'
              }`}
            >
              Electron (q &lt; 0)
            </button>
            <button
              type="button"
              onClick={() => applyParticlePreset('proton')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                chargeSign === 'positive' && chargeMagnitudeCoulombs < 2e-19
                  ? 'bg-emerald-500 text-white border-emerald-400'
                  : 'bg-sky-950/60 text-sky-200 border-sky-700'
              }`}
            >
              Proton (q &gt; 0)
            </button>
            <button
              type="button"
              onClick={() => applyParticlePreset('alpha')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                chargeSign === 'positive' && chargeMagnitudeCoulombs >= 2e-19
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-sky-950/60 text-sky-200 border-sky-700'
              }`}
            >
              Hạt Alpha (q = +2e)
            </button>
            <button
              type="button"
              onClick={() => applyParticlePreset('neutral')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                chargeSign === 'neutral'
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-sky-950/60 text-sky-200 border-sky-700'
              }`}
            >
              Hạt trung hoà (q = 0, F = 0)
            </button>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setFieldDirection((d) =>
                    d === 'downward' ? 'upward' : 'downward'
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-semibold border border-indigo-400 transition"
              >
                Đảo chiều điện trường E:{' '}
                {fieldDirection === 'downward'
                  ? 'Hướng xuống (Trên +, Dưới -)'
                  : 'Hướng lên (Dưới +, Trên -)'}
              </button>
            </div>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-2">
              Thông số tụ điện phẳng & Chùm hạt
            </h3>

            {/* Plate voltage U */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Hiệu điện thế hai bản U (V)</span>
                <span className="text-sky-700 font-mono">
                  {plateVoltageVolts.toFixed(0)} V
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1200}
                step={10}
                value={plateVoltageVolts}
                onChange={(e) =>
                  setPlateVoltageVolts(parseFloat(e.target.value))
                }
                className="w-full accent-sky-600"
              />
            </div>

            {/* Plate separation d */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khoảng cách giữa hai bản d (cm)</span>
                <span className="text-sky-700 font-mono">
                  {(plateSeparationMeters * 100).toFixed(1)} cm
                </span>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.1}
                step={0.005}
                value={plateSeparationMeters}
                onChange={(e) =>
                  setPlateSeparationMeters(parseFloat(e.target.value))
                }
                className="w-full accent-sky-600"
              />
            </div>

            {/* Plate length L */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Chiều dài bản phẳng L (cm)</span>
                <span className="text-sky-700 font-mono">
                  {(plateLengthMeters * 100).toFixed(1)} cm
                </span>
              </div>
              <input
                type="range"
                min={0.04}
                max={0.2}
                step={0.01}
                value={plateLengthMeters}
                onChange={(e) =>
                  setPlateLengthMeters(parseFloat(e.target.value))
                }
                className="w-full accent-sky-600"
              />
            </div>

            {/* Screen distance D */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khoảng cách từ mép bản tới màn huỳnh quang D (cm)</span>
                <span className="text-sky-700 font-mono">
                  {(screenDistanceAfterPlatesMeters * 100).toFixed(1)} cm
                </span>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.15}
                step={0.01}
                value={screenDistanceAfterPlatesMeters}
                onChange={(e) =>
                  setScreenDistanceAfterPlatesMeters(parseFloat(e.target.value))
                }
                className="w-full accent-sky-600"
              />
            </div>

            {/* Entry angle theta0 */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Góc bắn ban đầu θ₀ (độ)</span>
                <span className="text-sky-700 font-mono">
                  {entryAngleDeg.toFixed(1)}°
                </span>
              </div>
              <input
                type="range"
                min={-25}
                max={25}
                step={1}
                value={entryAngleDeg}
                onChange={(e) => setEntryAngleDeg(parseFloat(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            <div className="pt-2 border-t border-slate-100">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showComparisonPaths}
                  onChange={(e) => setShowComparisonPaths(e.target.checked)}
                  className="rounded text-sky-600"
                />
                Hiển thị đồng thời 3 quỹ đạo đối chứng (+q, -q và q = 0)
              </label>
            </div>
          </div>

          {/* SVG Parallel-Plate Deflection Chamber & Readouts */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 text-white shadow-inner">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Buồng lệch điện trường đều & Màn huỳnh quang sau bản phẳng
                </span>
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                    simResult.hitsPlate
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  {simResult.hitsPlate
                    ? `Va chạm bản ${
                        simResult.hitPlateSide === 'top' ? 'trên' : 'dưới'
                      } tại x = ${(simResult.exitXMeters * 100).toFixed(2)} cm`
                    : `Ra khỏi bản phẳng tại x = L (${(
                        simResult.plateLengthMeters * 100
                      ).toFixed(1)} cm) → Bay thẳng đều`}
                </span>
              </div>

              <svg
                viewBox="0 0 620 280"
                className="w-full h-64 bg-slate-900/90 rounded-xl border border-slate-800"
              >
                {/* Top Capacitor Plate */}
                <rect
                  x={svgPlateLeft}
                  y={svgCenterY - svgHalfGapPx - 14}
                  width={svgPlateRight - svgPlateLeft}
                  height="14"
                  rx="3"
                  fill={fieldDirection === 'downward' ? '#ef4444' : '#3b82f6'}
                />
                <text
                  x={(svgPlateLeft + svgPlateRight) / 2}
                  y={svgCenterY - svgHalfGapPx - 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="bold"
                >
                  {fieldDirection === 'downward'
                    ? 'BẢN DƯƠNG (+ + + + +)'
                    : 'BẢN ÂM (- - - - -)'}
                </text>

                {/* Bottom Capacitor Plate */}
                <rect
                  x={svgPlateLeft}
                  y={svgCenterY + svgHalfGapPx}
                  width={svgPlateRight - svgPlateLeft}
                  height="14"
                  rx="3"
                  fill={fieldDirection === 'downward' ? '#3b82f6' : '#ef4444'}
                />
                <text
                  x={(svgPlateLeft + svgPlateRight) / 2}
                  y={svgCenterY + svgHalfGapPx + 11}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="bold"
                >
                  {fieldDirection === 'downward'
                    ? 'BẢN ÂM (- - - - -)'
                    : 'BẢN DƯƠNG (+ + + + +)'}
                </text>

                {/* Uniform Electric Field Lines inside [0, L] */}
                {[0.15, 0.32, 0.5, 0.68, 0.85].map((frac, idx) => {
                  const lx =
                    svgPlateLeft + frac * (svgPlateRight - svgPlateLeft);
                  return (
                    <g key={idx} opacity={0.35}>
                      <line
                        x1={lx}
                        y1={svgCenterY - svgHalfGapPx + 4}
                        x2={lx}
                        y2={svgCenterY + svgHalfGapPx - 4}
                        stroke="#38bdf8"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                      />
                    </g>
                  );
                })}

                {/* Boundary x = L separating uniform E-field from field-free drift region */}
                <line
                  x1={svgPlateRight}
                  y1="25"
                  x2={svgPlateRight}
                  y2="255"
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
                <text
                  x={svgPlateRight + 6}
                  y="38"
                  fill="#fbbf24"
                  fontSize="10"
                  fontWeight="bold"
                >
                  x = L (Ngoài bản: E = 0, a = 0)
                </text>

                {/* Fluorescent Screen at x = L + D */}
                <line
                  x1={svgScreenX}
                  y1="25"
                  x2={svgScreenX}
                  y2="255"
                  stroke="#10b981"
                  strokeWidth="4"
                />
                <text
                  x={svgScreenX - 6}
                  y="268"
                  textAnchor="end"
                  fill="#34d399"
                  fontSize="10"
                  fontWeight="bold"
                >
                  Màn huỳnh quang
                </text>

                {/* Optical Axis y = 0 */}
                <line
                  x1="30"
                  y1={svgCenterY}
                  x2={svgScreenX}
                  y2={svgCenterY}
                  stroke="#64748b"
                  strokeDasharray="5 5"
                  strokeWidth="1"
                />

                {/* Comparison Paths (+q, -q, neutral) */}
                {showComparisonPaths && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                      points={neuPolylinePoints}
                    />
                    <polyline
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="1.5"
                      strokeOpacity="0.65"
                      points={posPolylinePoints}
                    />
                    <polyline
                      fill="none"
                      stroke="#fb7185"
                      strokeWidth="1.5"
                      strokeOpacity="0.65"
                      points={negPolylinePoints}
                    />
                  </>
                )}

                {/* Main Selected Particle Trajectory */}
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="3.2"
                  points={mainPolylinePoints}
                />
              </svg>
            </div>

            {/* Quantitative Readout Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Cường độ điện trường E = U/d
                </div>
                <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
                  {simResult.electricFieldMagnitudeVPerM.toFixed(0)} V/m
                </div>
                <div className="text-[11px] text-slate-500">
                  Chiều: {fieldDirection === 'downward' ? 'Hướng xuống' : 'Hướng lên'}
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  <LatexText text="Gia tốc $a_y$ trong & ngoài bản" />
                </div>
                <div className="text-sm font-bold text-sky-700 font-mono mt-0.5">
                  Trong:{' '}
                  {simResult.verticalAccelerationInFieldMps2 === 0
                    ? '0 m/s²'
                    : `${simResult.verticalAccelerationInFieldMps2.toExponential(2)} m/s²`}
                </div>
                <div className="text-[11px] text-emerald-700 font-semibold">
                  Ngoài bản (x &gt; L): 0 m/s²
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  Độ lệch tại mép bản y(L)
                </div>
                <div className="text-lg font-bold text-indigo-700 font-mono mt-0.5">
                  {(simResult.exitYMeters * 100).toFixed(2)} cm
                </div>
                <div className="text-[11px] text-slate-500">
                  Góc lệch α = {simResult.exitDeflectionAngleDeg.toFixed(2)}°
                </div>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">
                  <LatexText text="Vị trí chạm màn $y_{\text{màn}}$" />
                </div>
                <div className="text-lg font-bold text-emerald-700 font-mono mt-0.5">
                  {simResult.screenImpactYMeters !== null
                    ? `${(simResult.screenImpactYMeters * 100).toFixed(2)} cm`
                    : 'Chạm bản cực'}
                </div>
                <div className="text-[11px] text-slate-500">
                  Công A = {simResult.electricForceWorkJoules.toExponential(2)} J
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Trajectory Chart y(x) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h4 className="text-sm font-bold text-slate-900 mb-1">
            Đồ thị quỹ đạo y(x) của hạt mang điện dương (+q), âm (-q) và trung
            hoà (q = 0)
          </h4>
          <p className="text-xs text-slate-500 mb-3">
            Trong khoảng <LatexText text="$0 \le x \le L$" /> quỹ đạo là nhánh
            parabol <LatexText text="$y = \frac{qE_y}{2mv_{0x}^2}x^2$" />; khi{' '}
            <LatexText text="$x > L$" /> hạt bay thẳng đều theo phương tiếp tuyến.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simResult.trajectorySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="xMeters"
                  label={{
                    value: 'Toạ độ ngang x (m)',
                    position: 'insideBottomRight',
                    offset: -5,
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  label={{
                    value: 'Độ lệch y (m)',
                    angle: -90,
                    position: 'insideLeft',
                    fontSize: 11,
                  }}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  x={Number(simResult.plateLengthMeters.toFixed(4))}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Mép bản x = L',
                    position: 'top',
                    fill: '#d97706',
                    fontSize: 11,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="yMeters"
                  name="Hạt đang chọn y(x)"
                  stroke="#0284c7"
                  strokeWidth={3}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="yPositiveChargeMeters"
                  name="Hạt điện tích dương (+q)"
                  stroke="#10b981"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="yNegativeChargeMeters"
                  name="Hạt điện tích âm (-q)"
                  stroke="#e11d48"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="yNeutralParticleMeters"
                  name="Hạt trung hoà (q = 0)"
                  stroke="#d97706"
                  strokeWidth={1.5}
                  strokeDasharray="2 2"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Scientific Inquiry */}
        <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
              <HelpCircle className="w-4 h-4 text-sky-600" />
              Câu hỏi phân tích vật lí (Vật lí 11 KNTT – Bài 18)
            </div>
            <button
              type="button"
              onClick={() => setShowAnswers((s) => !s)}
              className="text-xs font-semibold text-sky-600 hover:text-sky-800"
            >
              {showAnswers ? 'Ẩn lời giải' : 'Xem gợi ý & lời giải'}
            </button>
          </div>
          {showAnswers && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">
                  1. Quỹ đạo trong và ngoài vùng điện trường đều:
                </div>
                Trong vùng giữa hai bản phẳng (<LatexText text="$0 \le x \le L$" />
                ), hạt chịu lực điện không đổi{' '}
                <LatexText text="$\vec{F} = q\vec{E}$" /> nên có gia tốc{' '}
                <LatexText text="$a_y = \frac{qE_y}{m}$" /> và vẽ nhánh parabol
                tương tự chuyển động ném ngang. Khi ra khỏi bản (
                <LatexText text="$x > L$" />
                ), điện trường bằng 0 nên <LatexText text="$\vec{a} = \vec{0}$" />{' '}
                và hạt bay thẳng đều theo phương vận tốc lúc rời bản.
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">
                  2. Ảnh hưởng của dấu điện tích q:
                </div>
                Hạt mang điện dương (<LatexText text="$q > 0$" />) lệch cùng
                chiều đường sức <LatexText text="$\vec{E}$" />, hạt mang điện âm
                (<LatexText text="$q < 0$" />) lệch ngược chiều{' '}
                <LatexText text="$\vec{E}$" />, còn hạt trung hoà (
                <LatexText text="$q = 0$" />) không chịu lực điện nên truyền
                thẳng.
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

// ============================================================================
// 3. EXPERIMENT #41 — PRACTICAL MEASUREMENT OF EMF & INTERNAL RESISTANCE
//    Canonical ID: exp_g11_measure_emf_internal_resistance
//    KNTT Grade 11 Main Textbook — Chương IV, Bài 26
// ============================================================================

export const MeasureEmfInternalResistanceLab: React.FC<Grade11KNTTSimProps> =
  () => {
    const [trueEmfVolts, setTrueEmfVolts] = useState<number>(9.0);
    const [trueInternalResistanceOhm, setTrueInternalResistanceOhm] =
      useState<number>(1.2);
    const [externalLoadResistanceOhm, setExternalLoadResistanceOhm] =
      useState<number>(4.8);
    const [protectiveResistanceOhm, setProtectiveResistanceOhm] =
      useState<number>(0);
    const [isCircuitClosed, setIsCircuitClosed] = useState<boolean>(true);
    const [enableMeasurementNoise, setEnableMeasurementNoise] =
      useState<boolean>(false);
    const [noiseAmplitudeFraction, setNoiseAmplitudeFraction] =
      useState<number>(0.015);
    const [trialLoadResistancesOhm, setTrialLoadResistancesOhm] = useState<
      number[]
    >([1.5, 2.5, 4.0, 6.0, 9.0, 14.0]);
    const [showAnswers, setShowAnswers] = useState<boolean>(false);

    const simResult = useMemo(
      () =>
        calculateEmfAndInternalResistancePractical({
          trueEmfVolts,
          trueInternalResistanceOhm,
          externalLoadResistanceOhm,
          protectiveResistanceOhm,
          isCircuitClosed,
          enableMeasurementNoise,
          noiseAmplitudeFraction,
          trialLoadResistancesOhm,
        }),
      [
        trueEmfVolts,
        trueInternalResistanceOhm,
        externalLoadResistanceOhm,
        protectiveResistanceOhm,
        isCircuitClosed,
        enableMeasurementNoise,
        noiseAmplitudeFraction,
        trialLoadResistancesOhm,
      ]
    );

    const handleAddCurrentRheostatTrial = () => {
      setTrialLoadResistancesOhm((prev) => [
        ...prev,
        Number(externalLoadResistanceOhm.toFixed(2)),
      ]);
    };

    const handleClearToSingleTrial = () => {
      setTrialLoadResistancesOhm([Number(externalLoadResistanceOhm.toFixed(2))]);
    };

    const handleReset = () => {
      setTrueEmfVolts(9.0);
      setTrueInternalResistanceOhm(1.2);
      setExternalLoadResistanceOhm(4.8);
      setProtectiveResistanceOhm(0);
      setIsCircuitClosed(true);
      setEnableMeasurementNoise(false);
      setNoiseAmplitudeFraction(0.015);
      setTrialLoadResistancesOhm([1.5, 2.5, 4.0, 6.0, 9.0, 14.0]);
    };

    return (
      <div className="space-y-6 text-slate-900">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white rounded-2xl p-6 shadow-lg border border-emerald-700/40">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold uppercase tracking-wider mb-2">
                <BatteryCharging className="w-3.5 h-3.5" />
                Vật lí 11 KNTT • Chương IV • Bài 26 (#41)
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Thực hành: Đo suất điện động và điện trở trong của pin điện hoá
              </h2>
              <p className="text-emerald-200 text-sm mt-1">
                Khảo sát định luật Ohm toàn mạch{' '}
                <LatexText text="$I = \frac{\mathcal{E}}{R + r}$" />, hiệu điện
                thế mạch ngoài <LatexText text="$U = \mathcal{E} - Ir$" /> và xử
                lí hồi quy tuyến tính từ bảng số liệu thực nghiệm{' '}
                <LatexText text="$(I_k, U_k)$" />.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCircuitClosed((c) => !c)}
                className={`px-4 py-2 rounded-xl font-semibold text-sm shadow transition ${
                  isCircuitClosed
                    ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                    : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                }`}
              >
                {isCircuitClosed
                  ? 'Khóa K: ĐANG ĐÓNG (Mạch kín)'
                  : 'Khóa K: ĐANG NGẮT (Mạch hở, I = 0)'}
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
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-2">
              Thông số nguồn điện (Pin) & Biến trở R
            </h3>

            {/* Battery Presets */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTrueEmfVolts(1.5);
                  setTrueInternalResistanceOhm(0.4);
                }}
                className="px-2.5 py-1 text-xs rounded-md bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 font-medium"
              >
                Pin tiểu AA (1.5 V, 0.4 Ω)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrueEmfVolts(4.5);
                  setTrueInternalResistanceOhm(0.8);
                }}
                className="px-2.5 py-1 text-xs rounded-md bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 font-medium"
              >
                Pin thực hành (4.5 V, 0.8 Ω)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrueEmfVolts(9.0);
                  setTrueInternalResistanceOhm(1.2);
                }}
                className="px-2.5 py-1 text-xs rounded-md bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 font-medium"
              >
                Pin vuông 9V (9.0 V, 1.2 Ω)
              </button>
            </div>

            {/* True EMF E */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Suất điện động chuẩn của pin E (V)</span>
                <span className="text-emerald-700 font-mono">
                  {trueEmfVolts.toFixed(2)} V
                </span>
              </div>
              <input
                type="range"
                min={1.2}
                max={12.0}
                step={0.1}
                value={trueEmfVolts}
                onChange={(e) => setTrueEmfVolts(parseFloat(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            {/* True internal resistance r */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện trở trong chuẩn của pin r (Ω)</span>
                <span className="text-emerald-700 font-mono">
                  {trueInternalResistanceOhm.toFixed(2)} Ω
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={4.0}
                step={0.05}
                value={trueInternalResistanceOhm}
                onChange={(e) =>
                  setTrueInternalResistanceOhm(parseFloat(e.target.value))
                }
                className="w-full accent-emerald-600"
              />
            </div>

            {/* External load rheostat R */}
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Giá trị biến trở mạch ngoài R (Ω)</span>
                <span className="text-teal-700 font-mono">
                  {externalLoadResistanceOhm.toFixed(2)} Ω
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={20.0}
                step={0.1}
                value={externalLoadResistanceOhm}
                onChange={(e) =>
                  setExternalLoadResistanceOhm(parseFloat(e.target.value))
                }
                className="w-full accent-teal-600"
              />
            </div>

            {/* Measurement Noise Toggle */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableMeasurementNoise}
                  onChange={(e) => setEnableMeasurementNoise(e.target.checked)}
                  className="rounded text-emerald-600"
                />
                Mô phỏng sai số ngẫu nhiên & độ phân giải đồng hồ hiện số
              </label>
              {enableMeasurementNoise && (
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>Biên độ nhiễu phép đo (%)</span>
                    <span className="font-mono">
                      {(noiseAmplitudeFraction * 100).toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.005}
                    max={0.05}
                    step={0.005}
                    value={noiseAmplitudeFraction}
                    onChange={(e) =>
                      setNoiseAmplitudeFraction(parseFloat(e.target.value))
                    }
                    className="w-full accent-emerald-600"
                  />
                </div>
              )}
            </div>

            {/* Trial Management Buttons */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleAddCurrentRheostatTrial}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" /> Ghi điểm đo hiện tại (R ={' '}
                {externalLoadResistanceOhm.toFixed(1)} Ω)
              </button>
              <button
                type="button"
                onClick={handleClearToSingleTrial}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-medium border border-amber-300 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Giữ 1 lần đo (Kiểm tra thiếu
                dữ liệu)
              </button>
            </div>
          </div>

          {/* SVG Circuit Diagram & Regression Readout */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-slate-950 rounded-2xl p-5 border border-slate-800 text-white shadow-inner">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Sơ đồ mạch điện thực hành đo (E, r) bằng Vôn kế và Ampe kế
                </span>
                <span className="text-xs font-mono text-emerald-200">
                  <LatexText
                    text={`$I_{\\text{đo}} = ${simResult.measuredCurrentA.toFixed(3)}\\ \\text{A} \\mid U_{\\text{đo}} = ${simResult.measuredTerminalVoltageV.toFixed(3)}\\ \\text{V}$`}
                  />
                </span>
              </div>

              <svg
                viewBox="0 0 620 250"
                className="w-full h-60 bg-slate-900/90 rounded-xl border border-slate-800"
              >
                {/* Main circuit loop wires */}
                <rect
                  x="90"
                  y="45"
                  width="440"
                  height="165"
                  rx="8"
                  fill="none"
                  stroke={isCircuitClosed ? '#34d399' : '#64748b'}
                  strokeWidth="2.5"
                />

                {/* Battery Source (E, r) on Top Branch */}
                <rect
                  x="220"
                  y="24"
                  width="170"
                  height="44"
                  rx="8"
                  fill="#0f172a"
                  stroke="#10b981"
                  strokeWidth="2"
                />
                <text
                  x="305"
                  y="43"
                  textAnchor="middle"
                  fill="#a7f3d0"
                  fontSize="11"
                  fontWeight="bold"
                >
                  NGUỒN PIN (E = {trueEmfVolts.toFixed(1)}V, r ={' '}
                  {trueInternalResistanceOhm.toFixed(2)}Ω)
                </text>
                <text
                  x="305"
                  y="59"
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="10"
                >
                  Cực (+) bên trái • Cực (-) bên phải
                </text>

                {/* Parallel Voltmeter (V) across battery terminals */}
                <line
                  x1="190"
                  y1="45"
                  x2="190"
                  y2="115"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
                <line
                  x1="420"
                  y1="45"
                  x2="420"
                  y2="115"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
                <line
                  x1="190"
                  y1="115"
                  x2="275"
                  y2="115"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
                <line
                  x1="335"
                  y1="115"
                  x2="420"
                  y2="115"
                  stroke="#38bdf8"
                  strokeWidth="2"
                />
                <circle
                  cx="305"
                  cy="115"
                  r="26"
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                />
                <text
                  x="305"
                  y="112"
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="12"
                  fontWeight="bold"
                >
                  V
                </text>
                <text
                  x="305"
                  y="126"
                  textAnchor="middle"
                  fill="#e0f2fe"
                  fontSize="10"
                >
                  {simResult.measuredTerminalVoltageV.toFixed(2)}V
                </text>

                {/* Switch K on Left Branch */}
                <rect
                  x="62"
                  y="110"
                  width="56"
                  height="34"
                  rx="6"
                  fill="#0f172a"
                  stroke={isCircuitClosed ? '#10b981' : '#f59e0b'}
                  strokeWidth="2"
                />
                <text
                  x="90"
                  y="131"
                  textAnchor="middle"
                  fill={isCircuitClosed ? '#34d399' : '#fbbf24'}
                  fontSize="10"
                  fontWeight="bold"
                >
                  {isCircuitClosed ? 'K: ĐÓNG' : 'K: MỞ'}
                </text>

                {/* Series Ammeter (A) on Right Branch */}
                <circle
                  cx="530"
                  cy="128"
                  r="28"
                  fill="#0f172a"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                />
                <text
                  x="530"
                  y="124"
                  textAnchor="middle"
                  fill="#fbbf24"
                  fontSize="12"
                  fontWeight="bold"
                >
                  A
                </text>
                <text
                  x="530"
                  y="139"
                  textAnchor="middle"
                  fill="#fef3c7"
                  fontSize="10"
                >
                  {simResult.measuredCurrentA.toFixed(2)}A
                </text>

                {/* Variable Rheostat R on Bottom Branch */}
                <rect
                  x="215"
                  y="190"
                  width="180"
                  height="38"
                  rx="6"
                  fill="#1e293b"
                  stroke="#94a3b8"
                  strokeWidth="2"
                />
                <text
                  x="305"
                  y="213"
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="11"
                  fontWeight="bold"
                >
                  Biến trở R = {externalLoadResistanceOhm.toFixed(1)} Ω
                </text>
              </svg>
            </div>

            {/* Regression Status & Fitted Parameters */}
            <div
              className={`rounded-2xl p-4 border ${
                simResult.isRegressionValid
                  ? 'bg-emerald-50/80 border-emerald-200'
                  : 'bg-amber-50 border-amber-300'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2">
                {simResult.isRegressionValid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
                <span>
                  <LatexText text="Kết quả hồi quy tuyến tính $U = \mathcal{E}_{\text{fit}} - r_{\text{fit}} \cdot I$" />
                </span>
              </div>
              <p className="text-xs text-slate-700 mb-3">
                {simResult.regressionStatusMessageVi}
              </p>

              {simResult.isRegressionValid && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white p-3 rounded-xl border border-emerald-200">
                    <div className="text-[11px] text-slate-500">
                      <LatexText text="Suất điện động đo $\mathcal{E}_{\text{fit}}$" />
                    </div>
                    <div className="text-base font-bold text-emerald-800 font-mono">
                      {simResult.fittedEmfVolts?.toFixed(3)} V
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Sai số: {simResult.emfRelativeErrorPercent?.toFixed(2)}%
                    </div>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-200">
                    <div className="text-[11px] text-slate-500">
                      <LatexText text="Điện trở trong đo $r_{\text{fit}}$" />
                    </div>
                    <div className="text-base font-bold text-teal-800 font-mono">
                      {simResult.fittedInternalResistanceOhm?.toFixed(3)} Ω
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Sai số:{' '}
                      {simResult.internalResistanceRelativeErrorPercent?.toFixed(
                        2
                      )}
                      %
                    </div>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-200">
                    <div className="text-[11px] text-slate-500">
                      <LatexText text="Dòng ngắn mạch $I_{\text{nm}} = \mathcal{E}/r$" />
                    </div>
                    <div className="text-base font-bold text-slate-900 font-mono">
                      {simResult.shortCircuitCurrentA.toFixed(2)} A
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Hiệu suất η = {simResult.efficiencyPercent.toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-200">
                    <div className="text-[11px] text-slate-500">
                      Hệ số xác định R²
                    </div>
                    <div className="text-base font-bold text-indigo-800 font-mono">
                      {simResult.rSquared?.toFixed(4)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Số lần đo N = {simResult.trials.length}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chart & Data Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* U-I Characteristic Chart */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h4 className="text-sm font-bold text-slate-900 mb-1">
              Đường đặc trưng Vôn – Ampe U(I) của nguồn điện
            </h4>
            <p className="text-xs text-slate-500 mb-3">
              Giao điểm với trục tung (<LatexText text="$I = 0$" />) cho{' '}
              <LatexText text="$\mathcal{E}$" />, độ dốc âm của đường thẳng cho
              điện trở trong <LatexText text="$-r$" />.
            </p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={simResult.trials}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="measuredCurrentA"
                    label={{
                      value: 'I (A)',
                      position: 'insideBottomRight',
                      offset: -5,
                      fontSize: 11,
                    }}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    label={{
                      value: 'U (V)',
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
                    dataKey="measuredTerminalVoltageV"
                    name="Điểm đo thực nghiệm U(I)"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  {simResult.isRegressionValid && (
                    <Line
                      type="monotone"
                      dataKey="fittedTerminalVoltageV"
                      name="Đường hồi quy tuyến tính U(I)"
                      stroke="#2563eb"
                      strokeDasharray="5 3"
                      strokeWidth={2}
                      dot={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Trial Table */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h4 className="text-sm font-bold text-slate-900 mb-3">
              Bảng số liệu thực hành đo suất điện động và điện trở trong
            </h4>
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <th className="py-2 px-2.5 font-semibold">Lần đo</th>
                  <th className="py-2 px-2.5 font-semibold">R (Ω)</th>
                  <th className="py-2 px-2.5 font-semibold">
                    <LatexText text="$I_{\text{đo}}$ (A)" />
                  </th>
                  <th className="py-2 px-2.5 font-semibold">
                    <LatexText text="$U_{\text{đo}}$ (V)" />
                  </th>
                  <th className="py-2 px-2.5 font-semibold">
                    <LatexText text="$U_{\text{fit}}$ (V)" />
                  </th>
                  <th className="py-2 px-2.5 font-semibold">Hiệu suất η</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {simResult.trials.map((row) => (
                  <tr key={row.trialNumber} className="hover:bg-slate-50">
                    <td className="py-2 px-2.5 font-mono font-semibold">
                      #{row.trialNumber}
                    </td>
                    <td className="py-2 px-2.5 font-mono">
                      {row.loadResistanceOhm.toFixed(2)}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-amber-700 font-semibold">
                      {row.measuredCurrentA.toFixed(3)}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-emerald-700 font-semibold">
                      {row.measuredTerminalVoltageV.toFixed(3)}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-blue-700">
                      {row.fittedTerminalVoltageV !== null
                        ? row.fittedTerminalVoltageV.toFixed(3)
                        : '—'}
                    </td>
                    <td className="py-2 px-2.5 font-mono">
                      {row.efficiencyPercent.toFixed(1)}%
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
              <HelpCircle className="w-4 h-4 text-emerald-600" />
              Câu hỏi thực hành & Xử lí sai số (Vật lí 11 KNTT – Bài 26)
            </div>
            <button
              type="button"
              onClick={() => setShowAnswers((s) => !s)}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
            >
              {showAnswers ? 'Ẩn lời giải' : 'Xem gợi ý & lời giải'}
            </button>
          </div>
          {showAnswers && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">
                  1. Ý nghĩa của giao điểm và hệ số góc đồ thị U(I):
                </div>
                Từ biểu thức <LatexText text="$U = \mathcal{E} - Ir$" />, đồ thị{' '}
                <LatexText text="$U$" /> theo <LatexText text="$I$" /> là một
                đoạn thẳng có tung độ gốc tại <LatexText text="$I = 0$" /> bằng{' '}
                <LatexText text="$\mathcal{E}$" /> và hệ số góc{' '}
                <LatexText text="$b = -r$" />.
              </div>
              <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                <div className="font-bold text-slate-900 mb-1">
                  2. Vì sao không giảm biến trở R về 0 hoàn toàn khi thực hành?
                </div>
                Nếu <LatexText text="$R \to 0$" />, dòng điện tiến tới dòng đoản
                mạch <LatexText text="$I_{\text{nm}} = \mathcal{E}/r$" /> rất
                lớn, gây nóng pin, làm tăng <LatexText text="$r$" /> và có thể
                làm hỏng ampe kế.
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };
