import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Orbit,
  Radio,
  Cpu,
  Sliders,
  HelpCircle,
  RotateCcw,
  AlertTriangle,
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
} from 'recharts';
import {
  SpecializedTopicMeta,
  PhysicsExperimentId,
  PHYSICS_EXPERIMENTS,
  TEXTBOOK_SERIES_LIST,
} from './physicsCatalog';
import {
  calculateGravitationalFieldAndForce,
  calculateRadioWaveModulation,
  calculateIntroElectronicsCircuit,
  CELESTIAL_GRAVITY_PRESETS,
  CelestialBodyPresetId,
  DIODE_THRESHOLD_SPECS,
  DiodeComponentType,
} from './physicsEngine';
import { enhanceMathTree } from '../common/MathRenderer';

interface Grade11SpecializedTopicsViewProps {
  topic: SpecializedTopicMeta;
  onBack: () => void;
  onOpenExperiment: (experimentId: PhysicsExperimentId) => void;
}

// ============================================================================
// TOPIC 11.1: GRAVITATIONAL FIELDS (TRƯỜNG HẤP DẪN — CHUYÊN ĐỀ 11.1)
// ============================================================================
const GravitationalFieldsModule: React.FC = () => {
  const [presetId, setPresetId] = useState<Exclude<CelestialBodyPresetId, 'custom'>>('earth');
  const [testMassKg, setTestMassKg] = useState<number>(500); // Satellite mass m (kg)
  const [distanceInRadii, setDistanceInRadii] = useState<number>(1.5); // r / R (can drag down to 0.7 to test interior safeguard)
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);

  const bodySpec = CELESTIAL_GRAVITY_PRESETS[presetId];
  const requestedRadialDistanceKm = distanceInRadii * bodySpec.radiusKm;

  const state = useMemo(
    () =>
      calculateGravitationalFieldAndForce({
        presetId,
        testMassKg,
        radialDistanceKm: requestedRadialDistanceKm,
      }),
    [presetId, testMassKg, requestedRadialDistanceKm]
  );

  const inverseSquareCurveData = useMemo(() => {
    const pts = [];
    for (let mult = 1.0; mult <= 5.0; mult += 0.25) {
      const rKm = mult * bodySpec.radiusKm;
      const res = calculateGravitationalFieldAndForce({
        presetId,
        testMassKg,
        radialDistanceKm: rKm,
      });
      pts.push({
        rOverR: Number(mult.toFixed(2)),
        gMps2: Number(res.fieldStrengthMps2.toFixed(3)),
        v1Kms: Number(res.circularOrbitalSpeedKms.toFixed(2)),
      });
    }
    return pts;
  }, [presetId, testMassKg, bodySpec.radiusKm]);

  const handleReset = () => {
    setPresetId('earth');
    setTestMassKg(500);
    setDistanceInRadii(1.5);
  };

  const effectiveRatio = state.effectiveRadialDistanceKm / state.bodyRadiusKm;
  const orbitRadiusPx = Math.min(108, 42 * effectiveRatio);

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Planet Presets Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Thiên thể nguồn tạo Trường hấp dẫn (M, R):
          </span>
          {(['earth', 'moon', 'mars', 'jupiter'] as const).map(id => {
            const p = CELESTIAL_GRAVITY_PRESETS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPresetId(id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  presetId === id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {p.nameVi}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Đặt lại mặc định
        </button>
      </div>

      {/* Safeguard Banner if user tests r < R */}
      {!state.isOutsideOrOnSurface && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              Cảnh báo Giới hạn Mô hình Chất điểm (r = {state.requestedRadialDistanceKm.toFixed(0)} km &lt; Bán kính thiên thể R = {state.bodyRadiusKm.toFixed(0)} km):
            </div>
            <p className="mt-0.5">
              Công thức cường độ trường hấp dẫn tỷ lệ nghịch bình phương khoảng cách <strong>g(r) = GM / r²</strong> chỉ áp dụng ở bên ngoài hoặc trên bề mặt thiên thể hình cầu đồng nhất (<strong>r ≥ R</strong>). Hệ thống đã tự động giữ vị trí tính toán tại bề mặt r = R = {state.bodyRadiusKm.toFixed(0)} km.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Field Map & Satellite Orbit Canvas */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Orbit className="w-4 h-4 text-sky-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Đường sức Trường hấp dẫn Xuyên tâm & Quỹ đạo Vệ tinh ({state.bodyNameVi})
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-md bg-slate-800 text-sky-300 font-mono text-xs">
                r = {effectiveRatio.toFixed(2)} R ({state.effectiveRadialDistanceKm.toFixed(0)} km)
              </span>
            </div>

            <svg viewBox="0 0 560 250" className="w-full h-auto bg-slate-950 rounded-xl border border-slate-800">
              {/* Equipotential & Radial Field Lines */}
              {[58, 82, 106].map((rad, i) => (
                <circle
                  key={i}
                  cx="280"
                  cy="125"
                  r={rad}
                  fill="none"
                  stroke="#1e293b"
                  strokeDasharray="3 3"
                  strokeWidth="1.2"
                />
              ))}

              {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => {
                const rad = (deg * Math.PI) / 180;
                const xOuter = 280 + 115 * Math.cos(rad);
                const yOuter = 125 + 115 * Math.sin(rad);
                const xInner = 280 + 46 * Math.cos(rad);
                const yInner = 125 + 46 * Math.sin(rad);
                return (
                  <g key={deg}>
                    <line
                      x1={xOuter}
                      y1={yOuter}
                      x2={xInner}
                      y2={yInner}
                      stroke="#38bdf8"
                      strokeWidth="1.2"
                      strokeOpacity="0.45"
                    />
                  </g>
                );
              })}

              {/* Central Celestial Body (R = 42 px) */}
              <circle
                cx="280"
                cy="125"
                r="42"
                fill={
                  presetId === 'earth'
                    ? '#0284c7'
                    : presetId === 'mars'
                    ? '#ea580c'
                    : presetId === 'jupiter'
                    ? '#d97706'
                    : '#64748b'
                }
                stroke="#bae6fd"
                strokeWidth="2"
              />
              <text x="280" y="122" fill="#ffffff" fontSize="10" fontWeight="800" textAnchor="middle">
                {state.bodyNameVi.split(' ')[0]}
              </text>
              <text x="280" y="135" fill="#e0f2fe" fontSize="9" fontFamily="monospace" textAnchor="middle">
                R={state.bodyRadiusKm.toFixed(0)}km
              </text>

              {/* Satellite Orbit Circle */}
              <circle
                cx="280"
                cy="125"
                r={orbitRadiusPx}
                fill="none"
                stroke="#34d399"
                strokeWidth="1.8"
                strokeDasharray="5 3"
              />

              {/* Test Mass / Satellite at Right of Orbit */}
              <circle
                cx={280 + orbitRadiusPx}
                cy="125"
                r="8"
                fill="#10b981"
                stroke="#d1fae5"
                strokeWidth="2"
              />
              {/* Inward Gravitational Force Vector F_hd */}
              <line
                x1={280 + orbitRadiusPx - 8}
                y1="125"
                x2={280 + orbitRadiusPx - 36}
                y2="125"
                stroke="#f43f5e"
                strokeWidth="2.8"
              />
              <text
                x={280 + orbitRadiusPx - 22}
                y="115"
                fill="#fb7185"
                fontSize="10"
                fontWeight="700"
                textAnchor="middle"
              >
                g⃗, F⃗_hd
              </text>

              {/* Tangential Orbital Velocity Vector v_1 */}
              <line
                x1={280 + orbitRadiusPx}
                y1="117"
                x2={280 + orbitRadiusPx}
                y2="78"
                stroke="#fbbf24"
                strokeWidth="2.5"
              />
              <text
                x={280 + orbitRadiusPx + 24}
                y="92"
                fill="#fbbf24"
                fontSize="10"
                fontWeight="700"
              >
                v⃗_orb(r) = {state.circularOrbitalSpeedKms.toFixed(2)} km/s
              </text>

              <text x="18" y="236" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                G = 6.6743×10⁻¹¹ N·m²/kg² | M = {state.sourceMassKg.toExponential(3)} kg | g(r) = {state.fieldStrengthMps2.toFixed(3)} m/s²
              </text>
            </svg>
          </div>

          {/* Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Cường độ trường g(r)</div>
              <div className="text-base font-bold text-indigo-700 font-mono mt-0.5">
                {state.fieldStrengthMps2.toFixed(3)} m/s²
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                g₀ (bề mặt) = {state.surfaceGravityMps2.toFixed(2)} m/s²
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Lực hấp dẫn F = GmM/r²</div>
              <div className="text-base font-bold text-rose-700 font-mono mt-0.5">
                {state.gravitationalForceN.toFixed(1)} N
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                Tỷ số g/g₀ = {(state.fieldRatioToSurface * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Tốc độ quỹ đạo tròn v_orb(r)</div>
              <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                {state.circularOrbitalSpeedKms.toFixed(2)} km/s
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                v_esc(r)={state.escapeSpeedKms.toFixed(2)} · v₁₀(bề mặt)={state.surfaceFirstCosmicVelocityKms.toFixed(2)} km/s
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Chu kỳ vệ tinh T_orb</div>
              <div className="text-base font-bold text-amber-700 font-mono mt-0.5">
                {state.orbitalPeriodMinutes.toFixed(1)} phút
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                Độ cao h = {state.altitudeKm.toFixed(0)} km
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls & Graph */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <h4 className="text-sm font-bold text-slate-900">Thông số Khoảng cách r & Khối lượng thử m</h4>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khoảng cách từ tâm thiên thể (r / R):</span>
                <span className="font-mono text-indigo-700">
                  r = {distanceInRadii.toFixed(2)} R ({requestedRadialDistanceKm.toFixed(0)} km)
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={5.0}
                step={0.05}
                value={distanceInRadii}
                onChange={e => setDistanceInRadii(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <div className="text-[11px] text-slate-500 mt-1">
                Kéo xuống dưới 1.00 R để kiểm tra điều kiện biên bảo vệ công thức chất điểm r ≥ R.
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Khối lượng vật thử / vệ tinh m:</span>
                <span className="font-mono text-emerald-700">{testMassKg} kg</span>
              </div>
              <input
                type="range"
                min={50}
                max={5000}
                step={50}
                value={testMassKg}
                onChange={e => setTestMassKg(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
              <div className="text-[11px] text-slate-500 mt-1">
                Lưu ý: Cường độ trường hấp dẫn g(r) = GM/r² KHÔNG phụ thuộc khối lượng thử m, còn lực hấp dẫn F = m·g(r) tỷ lệ thuận với m.
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Đồ thị Quy luật Nghịch đảo Bình phương g(r) = GM / r²
            </h5>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={inverseSquareCurveData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="rOverR" unit=" R" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine x={Number(effectiveRatio.toFixed(2))} stroke="#4f46e5" strokeDasharray="3 3" />
                  <Line
                    type="monotone"
                    dataKey="gMps2"
                    name="g(r) (m/s²)"
                    stroke="#4f46e5"
                    strokeWidth={2.3}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="v1Kms"
                    name="v₁(r) (km/s)"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Comprehension Check */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <HelpCircle className="w-4 h-4" />
          Câu hỏi Kiểm tra Nhận thức Chuyên đề 11.1
        </div>
        <p className="text-xs font-bold text-slate-800">
          Khi một vệ tinh nhân tạo bay ở độ cao h = R (tức khoảng cách tới tâm Trái Đất là r = 2R), gia tốc rơi tự do (cường độ trường hấp dẫn) g(r) tại đó bằng bao nhiêu lần gia tốc g₀ trên mặt đất?
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          {['g₀ / 2', 'g₀ / 4 (0.25 g₀)', 'g₀ / √2', 'Không đổi bằng g₀'].map((opt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedQuiz(idx)}
              className={`p-2.5 rounded-xl border text-xs text-left transition-all ${
                selectedQuiz === idx
                  ? idx === 1
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                    : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
              }`}
            >
              {String.fromCharCode(65 + idx)}. {opt}
            </button>
          ))}
        </div>
        {selectedQuiz !== null && (
          <div className="text-xs p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-indigo-950">
            <strong>Giải thích:</strong> Do g(r) = GM / r² nên khi r = 2R thì g(2R) = GM / (2R)² = ¼ (GM/R²) = g₀ / 4.
          </div>
        )}
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// TOPIC 11.2: RADIO-WAVE INFORMATION TRANSMISSION (CHUYÊN ĐỀ 11.2)
// ============================================================================
const RadioWaveTransmissionModule: React.FC = () => {
  const [modulationType, setModulationType] = useState<'AM' | 'FM'>('AM');
  const [carrierFreqKHz, setCarrierFreqKHz] = useState<number>(100);
  const [messageFreqKHz, setMessageFreqKHz] = useState<number>(10);
  const [carrierAmpV, setCarrierAmpV] = useState<number>(5.0);
  const [amKa, setAmKa] = useState<number>(0.6);
  const [fmDeltaFKHz, setFmDeltaFKHz] = useState<number>(30);
  const [noiseAmpV, setNoiseAmpV] = useState<number>(0.15);
  const [distanceKm, setDistanceKm] = useState<number>(12);
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);

  const state = useMemo(
    () =>
      calculateRadioWaveModulation({
        modulationType,
        carrierFreqKHz,
        carrierAmplitudeV: carrierAmpV,
        messageFreqKHz,
        amModulationIndexKa: amKa,
        fmFreqDeviationKHz: fmDeltaFKHz,
        channelNoiseAmplitudeV: noiseAmpV,
        transmissionDistanceKm: distanceKm,
      }),
    [
      modulationType,
      carrierFreqKHz,
      carrierAmpV,
      messageFreqKHz,
      amKa,
      fmDeltaFKHz,
      noiseAmpV,
      distanceKm,
    ]
  );

  const waveformData = useMemo(() => {
    const pts = [];
    const maxTimeMs = (2.0 / messageFreqKHz); // 2 full periods of message signal
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const tMs = (i / steps) * maxTimeMs;
      const pt = calculateRadioWaveModulation({
        modulationType,
        carrierFreqKHz,
        carrierAmplitudeV: carrierAmpV,
        messageFreqKHz,
        amModulationIndexKa: amKa,
        fmFreqDeviationKHz: fmDeltaFKHz,
        channelNoiseAmplitudeV: noiseAmpV,
        transmissionDistanceKm: distanceKm,
        timeMilliseconds: tMs,
      });
      // Deterministic pseudo-noise for visualization repeatability
      const pseudoNoise = noiseAmpV * Math.sin(i * 1.9) * Math.cos(i * 0.7);
      pts.push({
        tMs: Number(tMs.toFixed(3)),
        message: Number(pt.messageValueAtTimeV.toFixed(3)),
        modulated: Number(pt.modulatedValueAtTimeV.toFixed(3)),
        received: Number((pt.modulatedValueAtTimeV + pseudoNoise).toFixed(3)),
        reconstructed: Number(pt.reconstructedMessageAtTimeV.toFixed(3)),
      });
    }
    return pts;
  }, [
    modulationType,
    carrierFreqKHz,
    carrierAmpV,
    messageFreqKHz,
    amKa,
    fmDeltaFKHz,
    noiseAmpV,
    distanceKm,
  ]);

  const handleReset = () => {
    setModulationType('AM');
    setCarrierFreqKHz(100);
    setMessageFreqKHz(10);
    setCarrierAmpV(5.0);
    setAmKa(0.6);
    setFmDeltaFKHz(30);
    setNoiseAmpV(0.15);
    setDistanceKm(12);
  };

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Top Mode Selector */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Phương thức Biến điệu Sóng Vô tuyến:
          </span>
          <button
            type="button"
            onClick={() => setModulationType('AM')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              modulationType === 'AM'
                ? 'bg-sky-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Biến điệu Biên độ (AM — Amplitude Modulation)
          </button>
          <button
            type="button"
            onClick={() => setModulationType('FM')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              modulationType === 'FM'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Biến điệu Tần số (FM — Frequency Modulation)
          </button>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
        </button>
      </div>

      {/* Overmodulation Warning */}
      {state.isAmOvermodulated && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-950">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              Cảnh báo Quá điều chế Biên độ AM (k_a = {state.amModulationIndexKa.toFixed(2)} &gt; 1.00 — Độ sâu {state.amModulationDepthPercent.toFixed(0)}%):
            </div>
            <p className="mt-0.5">
              Khi hệ số biến điệu biên độ k_a = A_m / A_c vượt quá 1, đường bao của sóng AM bị đảo pha tại các hõm biên độ, gây méo tín hiệu nghiêm trọng khi tách sóng tại máy thu!
            </p>
          </div>
        </div>
      )}

      {/* Transmitter -> Channel -> Receiver Block Diagram */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-2">
            <Radio className="w-4 h-4" />
            Sơ đồ Khối Hệ thống Truyền Thông tin bằng Sóng Vô tuyến
          </div>
          <span className="px-2.5 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[11px] font-medium border border-slate-700">
            Mô hình Mô phỏng Giáo dục (Educational Signal Simulation — Không phát sóng RF thực)
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
            <div className="font-bold text-emerald-300">1. Nguồn tín hiệu m(t)</div>
            <div className="text-[11px] text-slate-300 mt-1 font-mono">
              f_m = {state.messageFreqKHz} kHz
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Tín hiệu âm tần / dữ liệu</div>
          </div>
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
            <div className="font-bold text-sky-300">2. Bộ Biến điệu ({modulationType})</div>
            <div className="text-[11px] text-slate-300 mt-1 font-mono">
              Sóng mang f_c = {state.carrierFreqKHz} kHz
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {modulationType === 'AM'
                ? `Hệ số k_a = ${state.amModulationIndexKa.toFixed(2)}`
                : `Chỉ số β = ${state.fmModulationIndexBeta.toFixed(2)}`}
            </div>
          </div>
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
            <div className="font-bold text-amber-300">3. Kênh truyền Vô tuyến</div>
            <div className="text-[11px] text-slate-300 mt-1 font-mono">
              Suy hao: {state.totalAttenuationDb.toFixed(1)} dB
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Nhiễu η = {noiseAmpV.toFixed(2)} V · cự ly {distanceKm} km
            </div>
          </div>
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
            <div className="font-bold text-indigo-300">4. Anten Thu & Chọn sóng</div>
            <div className="text-[11px] text-slate-300 mt-1 font-mono">
              Băng thông B = {state.bandwidthKHz.toFixed(1)} kHz
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              SNR = {state.snrDb.toFixed(1)} dB
            </div>
          </div>
          <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-3">
            <div className="font-bold text-teal-300">5. Giải điều chế (Tách sóng)</div>
            <div className="text-[11px] text-slate-300 mt-1 font-mono">
              Độ trung thực: {state.demodulationQualityPercent.toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              P_thu = {state.receivedPowerMilliWatts.toFixed(1)} mW
            </div>
          </div>
        </div>
      </div>

      {/* Waveform Charts + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Đồ thị Tín hiệu Thông tin m(t), Sóng đã Biến điệu s_{modulationType}(t) và Tín hiệu Thu có Nhiễu
          </h4>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={waveformData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="tMs" unit=" ms" tick={{ fontSize: 11 }} />
                <YAxis unit=" V" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="message"
                  name="Tín hiệu gốc m(t) (V)"
                  stroke="#10b981"
                  strokeWidth={2.4}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="modulated"
                  name={`Sóng biến điệu s_${modulationType}(t) (V)`}
                  stroke="#0284c7"
                  strokeWidth={1.8}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="received"
                  name="Tín hiệu thu kèm nhiễu (V)"
                  stroke="#f43f5e"
                  strokeWidth={1.2}
                  strokeDasharray="3 2"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="reconstructed"
                  name="Tín hiệu khôi phục m̂(t) (V)"
                  stroke="#8b5cf6"
                  strokeWidth={1.8}
                  strokeDasharray="4 2"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3.5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-sky-600" />
            <h4 className="text-sm font-bold text-slate-900">Thông số Biến điệu & Kênh truyền</h4>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Tần số sóng mang cao tần f_c:</span>
              <span className="font-mono text-sky-700">{carrierFreqKHz} kHz</span>
            </div>
            <input
              type="range"
              min={50}
              max={200}
              step={10}
              value={carrierFreqKHz}
              onChange={e => setCarrierFreqKHz(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Tần số tín hiệu thông tin f_m:</span>
              <span className="font-mono text-emerald-700">{messageFreqKHz} kHz</span>
            </div>
            <input
              type="range"
              min={5}
              max={25}
              step={1}
              value={messageFreqKHz}
              onChange={e => setMessageFreqKHz(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          {modulationType === 'AM' ? (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Hệ số biến điệu biên độ k_a = A_m / A_c:</span>
                <span className="font-mono text-sky-700">
                  {amKa.toFixed(2)} ({(amKa * 100).toFixed(0)}%)
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1.4}
                step={0.05}
                value={amKa}
                onChange={e => setAmKa(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>
          ) : (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Độ lệch tần số cực đại Δf (FM):</span>
                <span className="font-mono text-indigo-700">
                  {fmDeltaFKHz} kHz (β = {state.fmModulationIndexBeta.toFixed(2)})
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={45}
                step={5}
                value={fmDeltaFKHz}
                onChange={e => setFmDeltaFKHz(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          )}

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Biên độ nhiễu kênh truyền η₀:</span>
              <span className="font-mono text-rose-700">{noiseAmpV.toFixed(2)} V</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.2}
              step={0.05}
              value={noiseAmpV}
              onChange={e => setNoiseAmpV(Number(e.target.value))}
              className="w-full accent-rose-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Khoảng cách truyền dẫn d:</span>
              <span className="font-mono text-amber-700">{distanceKm} km</span>
            </div>
            <input
              type="range"
              min={1}
              max={50}
              step={1}
              value={distanceKm}
              onChange={e => setDistanceKm(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>
        </div>
      </div>

      {/* Comprehension Check */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <HelpCircle className="w-4 h-4" />
          Câu hỏi Kiểm tra Nhận thức Chuyên đề 11.2
        </div>
        <p className="text-xs font-bold text-slate-800">
          Vì sao truyền thanh FM (biến điệu tần số ở dải VHF 88–108 MHz) lại có chất lượng âm thanh ít bị nhiễu tạp âm khí quyển hơn so với truyền thanh AM (biến điệu biên độ)?
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            'Vì trong biến điệu FM, thông tin nằm ở sự biến thiên tần số tức thời còn biên độ sóng mang giữ không đổi, nên nhiễu cộng vào biên độ dễ dàng bị mạch hạn biên loại bỏ',
            'Vì sóng FM có tần số nhỏ hơn sóng AM',
            'Vì sóng FM không cần sóng mang cao tần',
            'Vì sóng FM truyền đi với tốc độ lớn hơn tốc độ ánh sáng c',
          ].map((opt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedQuiz(idx)}
              className={`p-2.5 rounded-xl border text-xs text-left transition-all ${
                selectedQuiz === idx
                  ? idx === 0
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                    : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
              }`}
            >
              {String.fromCharCode(65 + idx)}. {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// TOPIC 11.3: INTRODUCTION TO ELECTRONICS (MỞ ĐẦU VỀ ĐIỆN TỬ HỌC — CHUYÊN ĐỀ 11.3)
// ============================================================================
const IntroElectronicsModule: React.FC = () => {
  const [diodeType, setDiodeType] = useState<DiodeComponentType>('led_red');
  const [dcSupplyV, setDcSupplyV] = useState<number>(5.0);
  const [seriesResistorOhms, setSeriesResistorOhms] = useState<number>(220);
  const [rectifierMode, setRectifierMode] = useState<'half_wave' | 'full_wave_bridge'>(
    'full_wave_bridge'
  );
  const [acPeakV, setAcPeakV] = useState<number>(12);
  const [filterCapUF, setFilterCapUF] = useState<number>(470);
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);

  const state = useMemo(
    () =>
      calculateIntroElectronicsCircuit({
        diodeType,
        dcSupplyVoltageV: dcSupplyV,
        seriesResistanceOhms: seriesResistorOhms,
        rectifierMode,
        acPeakVoltageV: acPeakV,
        filterCapacitanceMicroFarads: filterCapUF,
      }),
    [diodeType, dcSupplyV, seriesResistorOhms, rectifierMode, acPeakV, filterCapUF]
  );

  // I-V characteristic curve data for the selected Diode / LED
  const ivCurveData = useMemo(() => {
    const pts = [];
    for (let v = -4.0; v <= 6.0; v += 0.25) {
      const res = calculateIntroElectronicsCircuit({
        diodeType,
        dcSupplyVoltageV: v,
        seriesResistanceOhms: seriesResistorOhms,
      });
      pts.push({
        Vin: Number(v.toFixed(2)),
        ImA: Number(res.forwardCurrentMilliAmps.toFixed(2)),
      });
    }
    return pts;
  }, [diodeType, seriesResistorOhms]);

  // AC vs Rectified waveform data (2 cycles at 50 Hz -> 40 ms) with realistic capacitor discharge ripple
  const rectifierWaveformData = useMemo(() => {
    const pts = [];
    const steps = 80;
    const vfDrop = rectifierMode === 'half_wave' ? 0.7 : 1.4;
    const rLoad = Math.max(100, seriesResistorOhms);
    const cFarads = Math.max(0, filterCapUF) * 1e-6;
    const tauRC = rLoad * cFarads;
    const dtSec = 0.04 / steps;
    let vCapPrev = 0;

    for (let i = 0; i <= steps; i++) {
      const tMs = (i / steps) * 40;
      const angle = 2 * Math.PI * 50 * (tMs / 1000);
      const vAc = acPeakV * Math.sin(angle);
      let vRect = 0;
      if (rectifierMode === 'half_wave') {
        vRect = vAc > vfDrop ? vAc - vfDrop : 0;
      } else {
        vRect = Math.abs(vAc) > vfDrop ? Math.abs(vAc) - vfDrop : 0;
      }
      if (i === 0) {
        vCapPrev = cFarads > 0 ? state.rectifiedPeakVoltageV : vRect;
      } else if (cFarads > 0 && tauRC > 0) {
        const decayed = vCapPrev * Math.exp(-dtSec / tauRC);
        vCapPrev = Math.max(vRect, decayed);
      } else {
        vCapPrev = vRect;
      }
      pts.push({
        tMs: Number(tMs.toFixed(1)),
        vAc: Number(vAc.toFixed(2)),
        vRect: Number(vRect.toFixed(2)),
        vFiltered: Number(vCapPrev.toFixed(2)),
      });
    }
    return pts;
  }, [acPeakV, rectifierMode, filterCapUF, seriesResistorOhms, state.rectifiedPeakVoltageV]);

  const handleReset = () => {
    setDiodeType('led_red');
    setDcSupplyV(5.0);
    setSeriesResistorOhms(220);
    setRectifierMode('full_wave_bridge');
    setAcPeakV(12);
    setFilterCapUF(470);
  };

  const spec = DIODE_THRESHOLD_SPECS[diodeType];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Component Selector Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Linh kiện Bán dẫn khảo sát:
          </span>
          {(Object.keys(DIODE_THRESHOLD_SPECS) as DiodeComponentType[]).map(key => {
            const item = DIODE_THRESHOLD_SPECS[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setDiodeType(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  diodeType === key
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {item.nameVi} (V_F={item.forwardVoltageV}V)
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
        </button>
      </div>

      {/* Overcurrent Warning */}
      {state.isCurrentExceededWarning && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 flex items-start gap-3 text-xs text-rose-950">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              Cảnh báo Quá dòng Định mức Linh kiện (I = {state.forwardCurrentMilliAmps.toFixed(1)} mA &gt; I_max = {state.maxSafeCurrentMa} mA):
            </div>
            <p className="mt-0.5">
              Dòng điện thuận vượt giới hạn an toàn có thể làm cháy tiếp giáp P-N của LED! Với V_in = {dcSupplyV.toFixed(1)} V, cần chọn điện trở hạn dòng tối thiểu <strong>R_min ≈ {state.recommendedMinResistorOhmsFor20mA} Ω</strong> để giới hạn dòng ở mức 20 mA.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Diode / LED Bias & Rectifier Schematic */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Mạch Phân cực Diode / LED & Điện trở Hạn dòng R
                </span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                  state.biasState === 'forward_conducting'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : state.biasState === 'forward_subthreshold'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                }`}
              >
                {state.biasStateLabelVi}
              </span>
            </div>

            <svg viewBox="0 0 560 220" className="w-full h-auto bg-slate-950 rounded-xl border border-slate-800">
              {/* Loop Wires */}
              <rect
                x="90"
                y="50"
                width="380"
                height="125"
                rx="8"
                fill="none"
                stroke="#64748b"
                strokeWidth="3"
              />

              {/* DC Source V_in */}
              <circle cx="90" cy="112" r="24" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
              <text x="90" y="109" fill="#38bdf8" fontSize="11" fontWeight="800" textAnchor="middle">
                V_in
              </text>
              <text x="90" y="123" fill="#bae6fd" fontSize="10" fontFamily="monospace" textAnchor="middle">
                {dcSupplyV >= 0 ? `+${dcSupplyV.toFixed(1)}V` : `${dcSupplyV.toFixed(1)}V`}
              </text>

              {/* Current-Limiting Resistor R on Top Wire */}
              <rect
                x="195"
                y="36"
                width="95"
                height="28"
                rx="4"
                fill="#1e293b"
                stroke="#f59e0b"
                strokeWidth="2"
              />
              <text x="242" y="54" fill="#fde68a" fontSize="11" fontWeight="700" textAnchor="middle">
                R = {seriesResistorOhms} Ω
              </text>
              <text x="242" y="26" fill="#fbbf24" fontSize="10" fontFamily="monospace" textAnchor="middle">
                V_R = {state.resistorVoltageDropV.toFixed(2)} V
              </text>

              {/* Diode / LED Symbol on Right Wire */}
              <circle
                cx="470"
                cy="112"
                r="28"
                fill={
                  state.biasState === 'forward_conducting'
                    ? `${spec.colorHex}33`
                    : '#0f172a'
                }
                stroke={spec.colorHex}
                strokeWidth="2.5"
              />
              {/* Triangle Anode -> Cathode pointing down */}
              <polygon
                points="456,100 484,100 470,124"
                fill={state.biasState === 'forward_conducting' ? spec.colorHex : '#475569'}
              />
              <line x1="454" y1="125" x2="486" y2="125" stroke="#e2e8f0" strokeWidth="3" />

              <text x="395" y="108" fill="#e2e8f0" fontSize="10" fontWeight="700" textAnchor="end">
                V_D = {state.diodeVoltageDropV.toFixed(2)} V
              </text>
              <text x="395" y="124" fill="#34d399" fontSize="11" fontWeight="700" fontFamily="monospace" textAnchor="end">
                I = {state.forwardCurrentMilliAmps.toFixed(2)} mA
              </text>

              <text x="280" y="204" fill="#cbd5e1" fontSize="11" fontFamily="monospace" textAnchor="middle">
                Phương trình mạch: I = max(0, (V_in - V_F) / R) | V_F = {state.forwardThresholdVoltageV.toFixed(1)} V
              </text>
            </svg>
          </div>

          {/* Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Dòng điện mạch I</div>
              <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                {state.forwardCurrentMilliAmps.toFixed(2)} mA
              </div>
              <div className="text-[11px] text-slate-500">
                Ngưỡng mở V_F = {state.forwardThresholdVoltageV.toFixed(1)} V
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Sụt áp trên R (V_R)</div>
              <div className="text-base font-bold text-amber-700 font-mono mt-0.5">
                {state.resistorVoltageDropV.toFixed(2)} V
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                P_R = {state.resistorPowerMilliWatts.toFixed(1)} mW
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Điện áp Chỉnh lưu đỉnh</div>
              <div className="text-base font-bold text-sky-700 font-mono mt-0.5">
                {state.rectifiedPeakVoltageV.toFixed(2)} V
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                V_DC(tb) = {state.rectifiedAverageDcVoltageV.toFixed(2)} V
              </div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200/80 p-3">
              <div className="text-[11px] font-semibold text-slate-500">Sau tụ lọc C ({filterCapUF} μF)</div>
              <div className="text-base font-bold text-indigo-700 font-mono mt-0.5">
                V_DC ≈ {state.filteredDcVoltageApproxV.toFixed(2)} V
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                ΔV_gợn = {state.peakToPeakRippleVoltageV.toFixed(2)} V ({state.rippleFrequencyHz} Hz)
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-emerald-600" />
            <h4 className="text-sm font-bold text-slate-900">Thông số Phân cực DC & Chỉnh lưu AC</h4>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện áp nguồn V_in (&lt; 0: Phân cực ngược; &gt; V_F: Dẫn thuận):</span>
                <span className="font-mono text-sky-700">{dcSupplyV.toFixed(1)} V</span>
              </div>
              <input
                type="range"
                min={-6.0}
                max={12.0}
                step={0.2}
                value={dcSupplyV}
                onChange={e => setDcSupplyV(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Điện trở hạn dòng mắc nối tiếp R:</span>
                <span className="font-mono text-amber-700">{seriesResistorOhms} Ω</span>
              </div>
              <input
                type="range"
                min={50}
                max={2000}
                step={10}
                value={seriesResistorOhms}
                onChange={e => setSeriesResistorOhms(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-700 mb-2">Chế độ Mạch Chỉnh lưu AC 50 Hz:</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRectifierMode('half_wave')}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-bold border ${
                    rectifierMode === 'half_wave'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  Nửa chu kỳ (1 Diode)
                </button>
                <button
                  type="button"
                  onClick={() => setRectifierMode('full_wave_bridge')}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-bold border ${
                    rectifierMode === 'full_wave_bridge'
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  Cầu Cả chu kỳ (4 Diode)
                </button>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Biên độ điện áp xoay chiều đầu vào V_peak:</span>
                <span className="font-mono text-indigo-700">{acPeakV} V</span>
              </div>
              <input
                type="range"
                min={4}
                max={24}
                step={1}
                value={acPeakV}
                onChange={e => setAcPeakV(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Tụ lọc phẳng đầu ra C_lọc:</span>
                <span className="font-mono text-emerald-700">{filterCapUF} μF</span>
              </div>
              <input
                type="range"
                min={0}
                max={2200}
                step={50}
                value={filterCapUF}
                onChange={e => setFilterCapUF(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* I-V Curve & Rectifier Waveform Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
            Đặc tuyến Vôn – Ampe I(V_in) của Mạch nối tiếp Diode/LED (Ngưỡng mở V_F = {state.forwardThresholdVoltageV} V)
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={ivCurveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="Vin" unit="V" tick={{ fontSize: 11 }} />
                <YAxis unit="mA" tick={{ fontSize: 11 }} />
                <Tooltip />
                <ReferenceLine x={state.forwardThresholdVoltageV} stroke="#ef4444" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="ImA"
                  name="Dòng điện I (mA)"
                  stroke="#10b981"
                  strokeWidth={2.4}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
            Dạng sóng Chỉnh lưu ({rectifierMode === 'half_wave' ? 'Nửa chu kỳ' : 'Cầu toàn chu kỳ'}) & Điện áp sau Tụ lọc
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rectifierWaveformData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="tMs" unit="ms" tick={{ fontSize: 11 }} />
                <YAxis unit="V" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="vAc"
                  name="AC đầu vào v_in(t)"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="vRect"
                  name="Sau chỉnh lưu v_out(t)"
                  stroke="#0284c7"
                  strokeWidth={2.2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="vFiltered"
                  name="DC sau tụ lọc C"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Comprehension Check */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <HelpCircle className="w-4 h-4" />
          Câu hỏi Kiểm tra Nhận thức Chuyên đề 11.3
        </div>
        <p className="text-xs font-bold text-slate-800">
          Khi mắc một đèn LED Đỏ (có điện áp ngưỡng thuận V_F = 1.8 V, dòng định mức I = 20 mA = 0.02 A) vào nguồn một chiều V_in = 5.0 V, cần mắc nối tiếp điện trở hạn dòng R bằng bao nhiêu?
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          {['R = 90 Ω', 'R = (5.0 - 1.8) / 0.02 = 160 Ω', 'R = 250 Ω', 'Không cần điện trở R'].map(
            (opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedQuiz(idx)}
                className={`p-2.5 rounded-xl border text-xs text-left transition-all ${
                  selectedQuiz === idx
                    ? idx === 1
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                      : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                }`}
              >
                {String.fromCharCode(65 + idx)}. {opt}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// MAIN GRADE 11 SPECIALIZED TOPICS WORKSPACE CONTAINER
// ============================================================================
export const Grade11SpecializedTopicsView: React.FC<Grade11SpecializedTopicsViewProps> = ({
  topic,
  onBack,
  onOpenExperiment,
}) => {
  const linkedExperiments = useMemo(
    () =>
      topic.relatedVerifiedExperimentIds
        .map(id => PHYSICS_EXPERIMENTS.find(e => e.id === id))
        .filter((e): e is NonNullable<typeof e> => Boolean(e)),
    [topic.relatedVerifiedExperimentIds]
  );

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại Danh mục Chuyên đề
          </button>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {topic.code} · Vật lý Lớp {topic.grade}
            </span>
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Đã triển khai tương tác
            </span>
          </div>
        </div>

        <h2 className="text-xl font-bold text-slate-900">{topic.titleVi}</h2>
        <p className="text-xs text-slate-600 mt-1">{topic.summary}</p>

        {/* Learning Objectives & Multi-Textbook Mapping Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-100">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              Yêu cầu cần đạt (GDPT 2018 — Chuyên đề học tập Vật lý 11)
            </div>
            <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
              {topic.learningObjectives.map((obj, idx) => (
                <li key={idx}>{obj}</li>
              ))}
            </ul>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Ánh xạ 3 Bộ Sách Giáo Khoa & Thí nghiệm Cốt lõi Liên kết
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {topic.textbookMappings.map(tm => {
                const seriesMeta = TEXTBOOK_SERIES_LIST.find(s => s.id === tm.textbookSeries);
                return (
                  <span
                    key={tm.textbookSeries}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 text-slate-700 border border-slate-200"
                  >
                    <strong>{seriesMeta?.shortCode}:</strong> {tm.lessonTitle}
                  </span>
                );
              })}
            </div>
            {linkedExperiments.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500">Mở thí nghiệm liên quan:</span>
                {linkedExperiments.map(exp => (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => onOpenExperiment(exp.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200"
                  >
                    #{exp.number} {exp.titleVi}
                    <ChevronRight className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Module Dispatch */}
      {topic.id === 'spec_11_1_gravitational_fields' && <GravitationalFieldsModule />}
      {topic.id === 'spec_11_2_radio_wave_transmission' && <RadioWaveTransmissionModule />}
      {topic.id === 'spec_11_3_intro_electronics' && <IntroElectronicsModule />}
    </div>
  ) as React.ReactElement;
};
