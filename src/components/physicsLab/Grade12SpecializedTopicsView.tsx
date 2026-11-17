import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Zap,
  Stethoscope,
  Atom,
  Sliders,
  HelpCircle,
  RotateCcw,
  AlertTriangle,
  ShieldAlert,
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
  calculateTransformerAndTransmission,
  calculateMedicalPhysicsModels,
  calculateQuantumPhysicsModels,
  MEDICAL_TISSUE_PRESETS,
  MedicalTissueId,
  UltrasoundInterfaceId,
  MatterParticlePresetId,
} from './physicsEngine';
import { enhanceMathTree } from '../common/MathRenderer';

interface Grade12SpecializedTopicsViewProps {
  topic: SpecializedTopicMeta;
  onBack: () => void;
  onOpenExperiment: (experimentId: PhysicsExperimentId) => void;
}

// ============================================================================
// TOPIC 12.1: ALTERNATING-CURRENT APPLICATIONS (DÒNG ĐIỆN XOAY CHIỀU — CHUYÊN ĐỀ 12.1)
// ============================================================================
const ACApplicationsModule: React.FC = () => {
  const [primaryVoltageV, setPrimaryVoltageV] = useState<number>(220);
  const [primaryTurnsN1, setPrimaryTurnsN1] = useState<number>(500);
  const [secondaryTurnsN2, setSecondaryTurnsN2] = useState<number>(1500);
  const [secondaryCurrentAmps, setSecondaryCurrentAmps] = useState<number>(4.0);
  const [transformerEfficiencyPct, setTransformerEfficiencyPct] = useState<number>(100);

  // High-voltage transmission parameters
  const [transmittedPowerKw, setTransmittedPowerKw] = useState<number>(2000); // 2000 kW = 2 MW
  const [transmissionVoltageKv, setTransmissionVoltageKv] = useState<number>(22); // 22 kV
  const [lineResistanceOhms, setLineResistanceOhms] = useState<number>(12);
  const [powerFactorCosPhi, setPowerFactorCosPhi] = useState<number>(0.9);
  const [stepUpFactorM, setStepUpFactorM] = useState<number>(10);
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);

  const state = useMemo(
    () =>
      calculateTransformerAndTransmission({
        primaryVoltageV,
        primaryTurnsN1,
        secondaryTurnsN2,
        secondaryLoadCurrentAmps: secondaryCurrentAmps,
        transformerEfficiencyPercent: transformerEfficiencyPct,
        transmittedPowerKw,
        transmissionVoltageKv,
        lineResistanceOhms,
        loadPowerFactorCosPhi: powerFactorCosPhi,
        comparisonStepUpFactorM: stepUpFactorM,
      }),
    [
      primaryVoltageV,
      primaryTurnsN1,
      secondaryTurnsN2,
      secondaryCurrentAmps,
      transformerEfficiencyPct,
      transmittedPowerKw,
      transmissionVoltageKv,
      lineResistanceOhms,
      powerFactorCosPhi,
      stepUpFactorM,
    ]
  );

  const transmissionChartData = useMemo(() => {
    const pts: Array<{ uKv: number; lossPercent: number; efficiencyPercent: number }> = [];
    const voltages = [10, 22, 35, 66, 110, 220, 500];
    for (const u of voltages) {
      const step = calculateTransformerAndTransmission({
        primaryVoltageV,
        primaryTurnsN1,
        secondaryTurnsN2,
        transmittedPowerKw,
        transmissionVoltageKv: u,
        lineResistanceOhms,
        loadPowerFactorCosPhi: powerFactorCosPhi,
      });
      pts.push({
        uKv: u,
        lossPercent: Number(step.linePowerLossPercent.toFixed(2)),
        efficiencyPercent: Number(step.transmissionEfficiencyPercent.toFixed(2)),
      });
    }
    return pts;
  }, [
    primaryVoltageV,
    primaryTurnsN1,
    secondaryTurnsN2,
    transmittedPowerKw,
    lineResistanceOhms,
    powerFactorCosPhi,
  ]);

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Transformer & High-Voltage Grid Schematic */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-600" />
                Mô hình Máy biến áp (U₂/U₁ = N₂/N₁) & Đường dây Truyền tải Điện năng Cao áp
              </h3>
              <p className="text-xs text-slate-500">
                So sánh máy biến áp lý tưởng (η = 100%) với máy biến áp thực tế và bài toán giảm hao phí ΔP = I²R
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
              {state.transformerType === 'step_up'
                ? `MÁY TĂNG ÁP (k = ${state.turnsRatioN2OverN1.toFixed(2)})`
                : state.transformerType === 'step_down'
                  ? `MÁY HẠ ÁP (k = ${state.turnsRatioN2OverN1.toFixed(2)})`
                  : 'BIẾN ÁP CÁCH LY (k = 1.00)'}
            </span>
          </div>

          <svg
            viewBox="0 0 640 270"
            className="w-full h-auto rounded-xl bg-slate-950 border border-slate-800"
          >
            {/* Left: Laminated Iron Core Transformer */}
            <g transform="translate(35, 35)">
              <text x={115} y={0} fill="#94a3b8" fontSize="11" fontWeight="700" textAnchor="middle">
                MÁY BIẾN ÁP LÕI THÉP KỸ THUẬT ĐIỆN
              </text>
              {/* Outer core */}
              <rect
                x={45}
                y={22}
                width={140}
                height={145}
                rx={10}
                fill="#334155"
                stroke="#64748b"
                strokeWidth={3}
              />
              {/* Inner window */}
              <rect
                x={75}
                y={50}
                width={80}
                height={89}
                rx={4}
                fill="#020617"
                stroke="#475569"
                strokeWidth={2}
              />
              {/* Primary winding N1 on left limb */}
              {[38, 56, 74, 92, 110, 128].map((y, idx) => (
                <line
                  key={idx}
                  x1={40}
                  y1={y}
                  x2={80}
                  y2={y}
                  stroke="#38bdf8"
                  strokeWidth={5}
                  strokeLinecap="round"
                />
              ))}
              {/* Secondary winding N2 on right limb */}
              {[34, 48, 62, 76, 90, 104, 118, 132].map((y, idx) => (
                <line
                  key={idx}
                  x1={150}
                  y1={y}
                  x2={190}
                  y2={y}
                  stroke="#fbbf24"
                  strokeWidth={5}
                  strokeLinecap="round"
                />
              ))}
              <text x={22} y={88} fill="#38bdf8" fontSize="11" fontWeight="800" textAnchor="middle">
                N₁={primaryTurnsN1}
              </text>
              <text x={215} y={88} fill="#fbbf24" fontSize="11" fontWeight="800" textAnchor="middle">
                N₂={secondaryTurnsN2}
              </text>
              <text x={115} y={190} fill="#e2e8f0" fontSize="11" fontWeight="700" textAnchor="middle">
                U₁ = {primaryVoltageV} V → U₂ = {state.idealSecondaryVoltageV.toFixed(1)} V
              </text>
              <text x={115} y={208} fill="#34d399" fontSize="11" fontWeight="700" textAnchor="middle">
                I₁,lt = {state.idealPrimaryCurrentAmps.toFixed(2)} A | I₂ = {secondaryCurrentAmps.toFixed(2)} A
              </text>
            </g>

            {/* Right: Long-Distance Transmission Line */}
            <g transform="translate(310, 35)">
              <text x={150} y={0} fill="#94a3b8" fontSize="11" fontWeight="700" textAnchor="middle">
                ĐƯỜNG DÂY TRUYỀN TẢI ĐIỆN NĂNG ĐI XA (R_dây = {lineResistanceOhms} Ω)
              </text>
              <rect
                x={10}
                y={24}
                width={280}
                height={145}
                rx={12}
                fill="#0f172a"
                stroke="#334155"
                strokeWidth={2}
              />
              {/* Transmission line wires */}
              <line x1={30} y1={65} x2={270} y2={65} stroke="#f43f5e" strokeWidth={3} />
              <rect
                x={115}
                y={53}
                width={70}
                height={24}
                rx={4}
                fill="#1e293b"
                stroke="#f43f5e"
                strokeWidth={2}
              />
              <text x={150} y={69} fill="#fda4af" fontSize="11" fontWeight="800" textAnchor="middle">
                R = {lineResistanceOhms} Ω
              </text>

              <text x={150} y={102} fill="#38bdf8" fontSize="12" fontWeight="800" textAnchor="middle">
                P_phát = {transmittedPowerKw} kW | U_phát = {transmissionVoltageKv} kV
              </text>
              <text x={150} y={122} fill="#fbbf24" fontSize="11" fontWeight="700" textAnchor="middle">
                Dòng trên dây I = P / (U·cosφ) = {state.lineCurrentAmps.toFixed(2)} A
              </text>
              <text x={150} y={142} fill="#f43f5e" fontSize="12" fontWeight="800" textAnchor="middle">
                Hao phí ΔP = I²R = {(state.linePowerLossWatts / 1000).toFixed(2)} kW (
                {state.linePowerLossPercent.toFixed(2)}%)
              </text>
              <text x={150} y={195} fill="#34d399" fontSize="11" fontWeight="700" textAnchor="middle">
                Nếu tăng điện áp {stepUpFactorM} lần ({transmissionVoltageKv * stepUpFactorM} kV) ⇒ ΔP giảm{' '}
                {state.lossReductionFactorM2} lần (còn {(state.steppedUpLineLossWatts / 1000).toFixed(3)} kW)
              </text>
            </g>
          </svg>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Điện áp thứ cấp U₂</div>
              <div className="text-sm font-bold font-mono text-slate-900">
                {state.idealSecondaryVoltageV.toFixed(1)} V
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">Tổn hao máy biến áp</div>
              <div className="text-sm font-bold font-mono text-rose-700">
                {state.transformerPowerLossWatts.toFixed(1)} W (η={transformerEfficiencyPct}%)
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
              <div className="text-[11px] text-rose-700">Hao phí đường dây ΔP</div>
              <div className="text-sm font-bold font-mono text-rose-900">
                {(state.linePowerLossWatts / 1000).toFixed(2)} kW ({state.linePowerLossPercent.toFixed(1)}%)
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-700">Hiệu suất truyền tải H</div>
              <div className="text-sm font-bold font-mono text-emerald-900">
                {state.transmissionEfficiencyPercent.toFixed(2)}%
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50/90 border border-amber-200 text-xs text-amber-950 space-y-1">
            <div className="font-bold text-amber-900">
              Điều kiện áp dụng quy luật giảm hao phí M² lần & Phân biệt Máy biến áp Lý tưởng vs. Thực tế:
            </div>
            <p>
              • <strong>Máy biến áp lý tưởng (η = 100%):</strong> U₂/U₁ = N₂/N₁, I₁/I₂ = N₂/N₁ và công suất bảo
              toàn P₁ = P₂. Trong <strong>máy biến áp thực tế (η &lt; 100%)</strong> có tổn hao dòng Foucault &
              trễ từ trong lõi thép cộng tỏa nhiệt Joule cuộn dây nên P₁ = P₂/η và I₁,thực = I₁,lý tưởng / η (
              hiện tại I₁,thực = {state.practicalPrimaryCurrentAmps.toFixed(2)} A so với I₁,lý tưởng ={' '}
              {state.idealPrimaryCurrentAmps.toFixed(2)} A).
            </p>
            <p>
              • <strong>Giả thiết quy luật giảm hao phí M² lần:</strong> Khi giữ nguyên công suất phát P, điện
              trở đường dây R và hệ số công suất cosφ, tăng điện áp truyền tải U lên M = {stepUpFactorM} lần làm
              dòng điện I = P/(U·cosφ) giảm M lần ⇒ công suất tỏa nhiệt ΔP = I²R = P²R/(U²·cos²φ) giảm chính xác{' '}
              <strong>M² = {state.lossReductionFactorM2} lần</strong>.
            </p>
          </div>
        </div>

        {/* Right 5 Cols: Sliders */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600" />
              Thông số Máy biến áp & Đường dây Truyền tải
            </h3>
            <button
              onClick={() => {
                setPrimaryVoltageV(220);
                setPrimaryTurnsN1(500);
                setSecondaryTurnsN2(1500);
                setTransformerEfficiencyPct(100);
                setTransmittedPowerKw(2000);
                setTransmissionVoltageKv(22);
                setLineResistanceOhms(12);
                setPowerFactorCosPhi(0.9);
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Số vòng sơ cấp N₁</span>
                  <span className="font-mono font-bold text-sky-700">{primaryTurnsN1}</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={2000}
                  step={50}
                  value={primaryTurnsN1}
                  onChange={e => setPrimaryTurnsN1(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Số vòng thứ cấp N₂</span>
                  <span className="font-mono font-bold text-amber-700">{secondaryTurnsN2}</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={3000}
                  step={50}
                  value={secondaryTurnsN2}
                  onChange={e => setSecondaryTurnsN2(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Điện áp sơ cấp U₁ (V)</span>
                  <span className="font-mono font-bold text-sky-700">{primaryVoltageV} V</span>
                </div>
                <input
                  type="range"
                  min={110}
                  max={500}
                  step={10}
                  value={primaryVoltageV}
                  onChange={e => setPrimaryVoltageV(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Hiệu suất MBA thực tế η (%)</span>
                  <span className="font-mono font-bold text-indigo-700">{transformerEfficiencyPct}%</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={100}
                  step={1}
                  value={transformerEfficiencyPct}
                  onChange={e => setTransformerEfficiencyPct(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Công suất phát P (kW)</span>
                    <span className="font-mono font-bold text-sky-700">{transmittedPowerKw} kW</span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={5000}
                    step={250}
                    value={transmittedPowerKw}
                    onChange={e => setTransmittedPowerKw(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Hệ số nâng áp so sánh M</span>
                    <span className="font-mono font-bold text-emerald-700">
                      M = {stepUpFactorM}× (ΔP ↓ {stepUpFactorM * stepUpFactorM}×)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={20}
                    step={1}
                    value={stepUpFactorM}
                    onChange={e => setStepUpFactorM(Number(e.target.value))}
                    className="w-full accent-emerald-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Điện áp truyền tải U_phát (kV)</span>
                  <span className="font-mono font-bold text-emerald-700">{transmissionVoltageKv} kV</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={500}
                  step={2}
                  value={transmissionVoltageKv}
                  onChange={e => setTransmissionVoltageKv(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
                <div className="flex gap-1.5 mt-1">
                  {[22, 110, 220, 500].map(kv => (
                    <button
                      key={kv}
                      onClick={() => setTransmissionVoltageKv(kv)}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-mono font-semibold"
                    >
                      {kv} kV
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Điện trở dây R (Ω)</span>
                    <span className="font-mono font-bold">{lineResistanceOhms} Ω</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={50}
                    step={1}
                    value={lineResistanceOhms}
                    onChange={e => setLineResistanceOhms(Number(e.target.value))}
                    className="w-full accent-rose-600"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Hệ số cosφ</span>
                    <span className="font-mono font-bold">{powerFactorCosPhi.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.0}
                    step={0.05}
                    value={powerFactorCosPhi}
                    onChange={e => setPowerFactorCosPhi(Number(e.target.value))}
                    className="w-full accent-indigo-600"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chart: Line Loss vs Voltage */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-2">
        <h4 className="text-sm font-bold text-slate-900">
          Đồ thị Tỉ lệ Hao phí Đường dây ΔP/P (%) và Hiệu suất Truyền tải theo Cấp Điện áp (kV)
        </h4>
        <p className="text-xs text-slate-500">
          Vì ΔP = P²R / (U·cosφ)² tỉ lệ nghịch với U², nâng điện áp truyền tải từ 22 kV lên 220 kV (10 lần)
          giúp giảm hao phí tỏa nhiệt xuống 100 lần
        </p>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={transmissionChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="uKv" tick={{ fontSize: 11 }} unit=" kV" />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="lossPercent"
                name="Tỉ lệ hao phí ΔP/P (%)"
                stroke="#e11d48"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="efficiencyPercent"
                name="Hiệu suất truyền tải H (%)"
                stroke="#10b981"
                strokeWidth={2.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick Verification Quiz */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-amber-600" />
          Câu hỏi Kiểm tra Nhanh (Chuyên đề 12.1 — Máy biến áp & Truyền tải điện năng)
        </h4>
        <p className="text-xs font-bold text-slate-800">
          Trong quá trình truyền tải một công suất điện P xác định đi xa trên đường dây có điện trở R, nếu dùng
          máy biến áp tăng điện áp hiệu dụng ở hai đầu nơi phát lên gấp 10 lần (giữ cosφ không đổi) thì công
          suất hao phí do tỏa nhiệt trên đường dây ΔP sẽ thay đổi như thế nào?
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            'Giảm đi 10 lần',
            'Giảm đi 100 lần (do ΔP tỉ lệ nghịch với bình phương điện áp U²)',
            'Tăng lên 10 lần',
            'Không thay đổi vì công suất phát P không đổi',
          ].map((opt, idx) => (
            <button
              key={idx}
              onClick={() => setSelectedQuiz(idx)}
              className={`text-left p-2.5 rounded-lg text-xs border transition-all ${
                selectedQuiz === idx
                  ? idx === 1
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                    : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {selectedQuiz !== null && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            Giải thích: Công suất hao phí trên đường dây là ΔP = I²R = P²R / (U²·cos²φ). Khi tăng U lên M = 10
            lần thì ΔP giảm M² = 10² = 100 lần.
          </div>
        )}
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// TOPIC 12.2: MEDICAL PHYSICS DIAGNOSTICS (VẬT LÍ TRONG CHẨN ĐOÁN Y HỌC — CHUYÊN ĐỀ 12.2)
// ============================================================================
const MedicalPhysicsModule: React.FC = () => {
  const [tissueId, setTissueId] = useState<MedicalTissueId>('bone');
  const [thicknessCm, setThicknessCm] = useState<number>(3.0);
  const [xrayTubeKv, setXrayTubeKv] = useState<number>(80);

  const [ultrasoundInterface, setUltrasoundInterface] =
    useState<UltrasoundInterfaceId>('air_to_skin_no_gel');
  const [echoTimeUs, setEchoTimeUs] = useState<number>(65); // 65 μs -> ~5.005 cm in soft tissue
  const [mriFieldTesla, setMriFieldTesla] = useState<number>(1.5);
  const [mriTimeMs, setMriTimeMs] = useState<number>(400);
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);

  const state = useMemo(
    () =>
      calculateMedicalPhysicsModels({
        tissueId,
        thicknessCm,
        xrayTubeVoltageKv: xrayTubeKv,
        ultrasoundInterface,
        echoTimeMicroseconds: echoTimeUs,
        mriFieldTesla,
        mriEvolutionTimeMs: mriTimeMs,
      }),
    [tissueId, thicknessCm, xrayTubeKv, ultrasoundInterface, echoTimeUs, mriFieldTesla, mriTimeMs]
  );

  const xrayCurveData = useMemo(() => {
    const pts: Array<{ xCm: number; softTissuePct: number; bonePct: number; selectedPct: number }> =
      [];
    for (let x = 0; x <= 10; x += 0.5) {
      const step = calculateMedicalPhysicsModels({
        tissueId,
        thicknessCm: x,
      });
      pts.push({
        xCm: x,
        softTissuePct: Number(step.softTissueReferenceTransmittedPercent.toFixed(2)),
        bonePct: Number(step.boneReferenceTransmittedPercent.toFixed(2)),
        selectedPct: Number(step.transmittedXrayIntensityPercent.toFixed(2)),
      });
    }
    return pts;
  }, [tissueId]);

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Separated Safety Warnings: Ionizing Radiation (X-ray/CT) vs Non-Ionizing Strong Magnetic/RF Fields (MRI) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-amber-900">
              1. An toàn Bức xạ Ion hóa (Chỉ áp dụng cho X-quang & CT — Nguyên tắc ALARA):
            </div>
            <p className="leading-relaxed">
              Tia X trong chụp X-quang và CT là sóng điện từ năng lượng cao (bước sóng λ_min = hc/(eU_AK) cỡ pm)
              có khả năng ion hóa tế bào sống. Cần tuân thủ nguyên tắc ALARA: tối ưu thời gian phát tia, che
              chắn các mô nhạy cảm bằng tạp dề chì (Pb, μ lớn) và không sử dụng các chỉ số giáo dục này cho
              mục đích chẩn đoán lâm sàng.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-4 rounded-2xl bg-violet-50 border border-violet-200 text-xs text-violet-950">
          <AlertTriangle className="w-5 h-5 text-violet-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-violet-900">
              2. An toàn Từ trường mạnh & Sóng RF trong MRI (KHÔNG phải bức xạ ion hóa):
            </div>
            <p className="leading-relaxed">
              Chụp cộng hưởng từ MRI và Siêu âm hoàn toàn <strong>không phát bức xạ ion hóa</strong>. Tuy nhiên,
              từ trường tĩnh rất mạnh B₀ (1.5 T – 7.0 T) và xung tần số vô tuyến (RF) của MRI có các nguy cơ vật
              lý riêng biệt: <strong>(a) hiệu ứng hút phóng vật kim loại sắt từ</strong> (bình oxy, dụng cụ y
              tế), <strong>(b) gây nhiễu/dịch chuyển máy tạo nhịp tim & cấy ghép kim loại</strong>,{' '}
              <strong>(c) làm nóng mô do hấp thụ năng lượng sóng RF (chỉ số SAR)</strong>, và{' '}
              <strong>(d) tiếng ồn âm thanh lớn</strong> từ cuộn dây biến thiên từ trường (gradient).
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Multi-Modality Physics Comparison */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-sky-600" />
            1. Suy giảm Tia X (I = I₀·e^(-μx)), Siêu âm Xung – Tiếng vọng (d = vt/2) & Cộng hưởng từ MRI
          </h3>

          {/* 3 Modality Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* X-ray & CT Card */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-2">
              <div className="text-xs font-bold text-sky-300 uppercase">X-Quang & Cắt lớp CT</div>
              <div className="text-[11px] text-slate-300">
                Mô khảo sát: <strong className="text-white">{state.tissueNameVi}</strong>
              </div>
              <div className="font-mono text-xs space-y-1">
                <div>μ = {state.linearAttenuationMuPerCm} cm⁻¹</div>
                <div>HVL = {state.halfValueLayerCm.toFixed(2)} cm</div>
                <div className="text-emerald-400 font-bold">
                  I_truyền qua = {state.transmittedXrayIntensityPercent.toFixed(2)}%
                </div>
                <div className="text-amber-300">
                  Hấp thụ = {state.absorbedXrayFractionPercent.toFixed(2)}%
                </div>
                <div className="text-slate-400 text-[10px]">
                  Chỉ số CT: {state.hounsfieldUnitHU.toFixed(0)} HU | λ_min ={' '}
                  {state.xrayMinWavelengthPm.toFixed(1)} pm
                </div>
              </div>
            </div>

            {/* Ultrasound Card */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-2">
              <div className="text-xs font-bold text-teal-300 uppercase">Siêu âm Chẩn đoán</div>
              <div className="text-[11px] text-slate-300">
                R = ((Z₂ - Z₁)/(Z₂ + Z₁))² | d = c·t / 2
              </div>
              <div className="font-mono text-xs space-y-1">
                <div>
                  Z₁ = {state.z1MRayl} → Z₂ = {state.z2MRayl} MRayl
                </div>
                <div className="text-rose-400 font-bold">
                  Phản xạ R = {state.intensityReflectionPercent.toFixed(3)}%
                </div>
                <div className="text-emerald-400 font-bold">
                  Truyền qua T = {state.intensityTransmissionPercent.toFixed(3)}%
                </div>
                <div className="text-sky-300">
                  Độ sâu d = {state.reflectorDepthCm.toFixed(2)} cm (t={echoTimeUs} μs)
                </div>
                <div className="text-slate-400 text-[10px]">
                  Doppler Δf ≈ {state.dopplerShiftHz.toFixed(0)} Hz
                </div>
              </div>
            </div>

            {/* MRI Card */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-2">
              <div className="text-xs font-bold text-violet-300 uppercase">Cộng hưởng từ MRI</div>
              <div className="text-[11px] text-slate-300">
                f₀ = (γ / 2π) · B₀ (Proton ¹H)
              </div>
              <div className="font-mono text-xs space-y-1">
                <div>Từ trường B₀ = {state.mriFieldTesla.toFixed(1)} T</div>
                <div className="text-violet-300 font-bold">
                  f₀ = {state.larmorFrequencyMHz.toFixed(2)} MHz (ω₀ ={' '}
                  {(state.protonLarmorAngularFrequencyRadPerSec / 1e8).toFixed(2)}×10⁸ rad/s)
                </div>
                <div className="text-emerald-400">
                  Hồi phục dọc M_z/M₀ = {(state.mriLongitudinalRecoveryRatioMz * 100).toFixed(1)}%
                </div>
                <div className="text-amber-300">
                  Suy giảm ngang M_xy/M₀ = {(state.mriTransverseDecayRatioMxy * 100).toFixed(1)}%
                </div>
                <div className="text-slate-400 text-[10px]">
                  Từ trường tĩnh B₀ & sóng RF (Không ion hóa)
                </div>
              </div>
            </div>
          </div>

          {/* Chart: Beer-Lambert X-ray Attenuation */}
          <div className="pt-2 space-y-2">
            <h4 className="text-xs font-bold text-slate-800">
              Đồ thị Suy giảm Cường độ Tia X theo Chiều dày Mô I(x) = I₀·e^(-μx) (Tạo tương phản Xương vs Mô mềm)
            </h4>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={xrayCurveData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="xCm" tick={{ fontSize: 11 }} unit=" cm" />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine x={thicknessCm} stroke="#6366f1" strokeDasharray="4 4" />
                  <Line
                    type="monotone"
                    dataKey="softTissuePct"
                    name="Mô mềm (μ = 0.20 cm⁻¹)"
                    stroke="#0284c7"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="bonePct"
                    name="Xương đặc (μ = 0.60 cm⁻¹)"
                    stroke="#e11d48"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="selectedPct"
                    name={`Mô đang chọn (${state.tissueNameVi})`}
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              Điều chỉnh Thông số X-quang, Siêu âm & MRI
            </h3>
            <button
              onClick={() => {
                setTissueId('bone');
                setThicknessCm(3.0);
                setXrayTubeKv(80);
                setUltrasoundInterface('air_to_skin_no_gel');
                setEchoTimeUs(65);
                setMriFieldTesla(1.5);
                setMriTimeMs(400);
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                1. Chọn Mô sinh học (Khảo sát suy giảm tia X & chỉ số CT):
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(MEDICAL_TISSUE_PRESETS) as MedicalTissueId[]).map(id => (
                  <button
                    key={id}
                    onClick={() => setTissueId(id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold text-left border ${
                      tissueId === id
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {MEDICAL_TISSUE_PRESETS[id].nameVi}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Bề dày mô x (cm)</span>
                  <span className="font-mono font-bold text-sky-700">{thicknessCm.toFixed(1)} cm</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={10.0}
                  step={0.5}
                  value={thicknessCm}
                  onChange={e => setThicknessCm(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Điện áp ống X (kVp)</span>
                  <span className="font-mono font-bold text-sky-700">
                    {xrayTubeKv} kV (λ_min={state.xrayMinWavelengthPm.toFixed(1)} pm)
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={150}
                  step={10}
                  value={xrayTubeKv}
                  onChange={e => setXrayTubeKv(Number(e.target.value))}
                  className="w-full accent-sky-600"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-2.5">
              <label className="block text-xs font-bold text-slate-700">
                2. Mặt phân cách Siêu âm (Vai trò của Gel siêu âm):
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  {
                    id: 'air_to_skin_no_gel' as const,
                    label: 'Không khí → Da (KHÔNG bôi Gel: phản xạ 99.9% sóng!)',
                  },
                  {
                    id: 'gel_to_skin' as const,
                    label: 'Gel dẫn âm → Da (Có bôi Gel: truyền qua 99.99% sóng)',
                  },
                  {
                    id: 'soft_tissue_to_fat' as const,
                    label: 'Mô mềm → Mô mỡ (Phản xạ một phần tạo ảnh B-scan)',
                  },
                  {
                    id: 'soft_tissue_to_bone' as const,
                    label: 'Mô mềm → Xương (Chênh lệch âm trở lớn, phản xạ ~43%)',
                  },
                ].map(item => (
                  <button
                    key={item.id}
                    onClick={() => setUltrasoundInterface(item.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold text-left border ${
                      ultrasoundInterface === item.id
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Thời gian thu tiếng vọng siêu âm t_echo (μs)</span>
                  <span className="font-mono font-bold text-teal-700">
                    {echoTimeUs} μs ⇒ d = {state.reflectorDepthCm.toFixed(2)} cm
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={echoTimeUs}
                  onChange={e => setEchoTimeUs(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>3. Từ trường MRI B₀ (T)</span>
                  <span className="font-mono font-bold text-violet-700">
                    {mriFieldTesla.toFixed(1)} T ({state.larmorFrequencyMHz.toFixed(1)} MHz)
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={7.0}
                  step={0.5}
                  value={mriFieldTesla}
                  onChange={e => setMriFieldTesla(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Thời gian hồi phục t (ms)</span>
                  <span className="font-mono font-bold text-violet-700">{mriTimeMs} ms</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={1500}
                  step={50}
                  value={mriTimeMs}
                  onChange={e => setMriTimeMs(Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Verification Quiz */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-sky-600" />
          Câu hỏi Kiểm tra Nhanh (Chuyên đề 12.2 — Vật lí trong Chẩn đoán Y học)
        </h4>
        <p className="text-xs font-bold text-slate-800">
          Vì sao khi siêu âm chẩn đoán, bác sĩ luôn phải bôi một lớp gel mỏng giữa đầu dò phát sóng siêu âm và
          bề mặt da của bệnh nhân?
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            'Để làm mát đầu dò siêu âm không bị nóng.',
            'Để loại bỏ lớp không khí giữa đầu dò và da; vì âm trở của không khí rất nhỏ so với mô mềm nên nếu có lớp không khí thì gần 99.9% năng lượng siêu âm bị phản xạ ngay tại mặt ngoài da.',
            'Để biến sóng siêu âm thành tia X xuyên sâu hơn.',
            'Để tăng tần số cộng hưởng từ Larmor của hạt nhân.',
          ].map((opt, idx) => (
            <button
              key={idx}
              onClick={() => setSelectedQuiz(idx)}
              className={`text-left p-2.5 rounded-lg text-xs border transition-all ${
                selectedQuiz === idx
                  ? idx === 1
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                    : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {selectedQuiz !== null && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            Giải thích: Hệ số phản xạ R = ((Z₂ - Z₁)/(Z₂ + Z₁))². Không khí có Z₁ ≈ 0.0004 MRayl còn da có Z₂ ≈
            1.63 MRayl nên R ≈ 99.9%. Gel siêu âm có âm trở Z ≈ 1.60 MRayl xấp xỉ âm trở của da nên giúp R ≈
            0.01%, cho phép gần 100% sóng siêu âm truyền vào cơ thể.
          </div>
        )}
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// TOPIC 12.3: INTRODUCTION TO QUANTUM PHYSICS (LƯỢNG TỬ ÁNH SÁNG — CHUYÊN ĐỀ 12.3)
// ============================================================================
const IntroQuantumPhysicsModule: React.FC = () => {
  const [photonWavelengthNm, setPhotonWavelengthNm] = useState<number>(500);
  const [particlePresetId, setParticlePresetId] = useState<MatterParticlePresetId>('electron');
  const [particleSpeedExponent, setParticleSpeedExponent] = useState<number>(6.3); // 10^6.3 ≈ 2.0e6 m/s
  const [initialN, setInitialN] = useState<number>(3);
  const [finalN, setFinalN] = useState<number>(2);
  const [selectedQuiz, setSelectedQuiz] = useState<number | null>(null);

  const particleSpeedMps = Math.pow(10, particleSpeedExponent);

  const state = useMemo(
    () =>
      calculateQuantumPhysicsModels({
        photonWavelengthNm,
        particlePresetId,
        particleSpeedMps,
        initialQuantumNumberN: initialN,
        finalQuantumNumberN: finalN,
      }),
    [photonWavelengthNm, particlePresetId, particleSpeedMps, initialN, finalN]
  );

  const bohrLevels = [1, 2, 3, 4, 5, 6].map(n => ({
    n,
    energyEv: -13.6 / (n * n),
  }));

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Bohr Energy Level Diagram & de Broglie Wave */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Atom className="w-4 h-4 text-violet-600" />
                Giản đồ Mức năng lượng Nguyên tử Hiđrô (E_n = -13.6/n² eV) & Bước sóng de Broglie
              </h3>
              <p className="text-xs text-slate-500">{state.spectralSeriesNameVi}</p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                state.transitionType === 'emission'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : state.transitionType === 'absorption'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-slate-100 text-slate-700 border border-slate-200'
              }`}
            >
              {state.transitionType === 'emission'
                ? `PHÁT XẠ PHOTON (n=${initialN} → n=${finalN})`
                : state.transitionType === 'absorption'
                  ? `HẤP THỤ PHOTON (n=${initialN} → n=${finalN})`
                  : `TRẠNG THÁI DỪNG (n=${initialN})`}
            </span>
          </div>

          <svg
            viewBox="0 0 640 275"
            className="w-full h-auto rounded-xl bg-slate-950 border border-slate-800"
          >
            {/* Bohr Energy Levels E_1 .. E_6 */}
            {bohrLevels.map(lvl => {
              // Map energy [-13.6 .. 0] non-linearly for clear visual spacing
              const yMap: Record<number, number> = {
                1: 235,
                2: 145,
                3: 100,
                4: 72,
                5: 52,
                6: 36,
              };
              const y = yMap[lvl.n];
              const isSelected = lvl.n === initialN || lvl.n === finalN;
              return (
                <g key={lvl.n}>
                  <line
                    x1={75}
                    y1={y}
                    x2={420}
                    y2={y}
                    stroke={isSelected ? '#38bdf8' : '#475569'}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                  <text x={65} y={y + 4} fill="#e2e8f0" fontSize="11" fontWeight="700" textAnchor="end">
                    n = {lvl.n}
                  </text>
                  <text x={430} y={y + 4} fill="#94a3b8" fontSize="11" fontFamily="monospace">
                    E_{lvl.n} = {lvl.energyEv.toFixed(2)} eV
                  </text>
                </g>
              );
            })}

            {/* Transition Arrow */}
            {initialN !== finalN &&
              (() => {
                const yMap: Record<number, number> = {
                  1: 235,
                  2: 145,
                  3: 100,
                  4: 72,
                  5: 52,
                  6: 36,
                };
                const y1 = yMap[initialN];
                const y2 = yMap[finalN];
                const color = state.transitionType === 'emission' ? '#34d399' : '#fbbf24';
                return (
                  <g>
                    <line x1={235} y1={y1} x2={235} y2={y2} stroke={color} strokeWidth={3} />
                    <circle cx={235} cy={y1} r={5} fill={color} />
                    <circle cx={235} cy={y2} r={6} fill="#fff" stroke={color} strokeWidth={2} />
                    <text x={250} y={(y1 + y2) / 2 + 4} fill={color} fontSize="12" fontWeight="800">
                      ΔE = {state.transitionEnergyEv.toFixed(3)} eV (λ ={' '}
                      {state.transitionWavelengthNm.toFixed(1)} nm)
                    </text>
                  </g>
                );
              })()}
          </svg>

          {/* de Broglie Non-Relativistic Validity Notice */}
          <div
            className={`p-3.5 rounded-xl border text-xs space-y-1 ${
              state.isNonRelativisticValid
                ? 'bg-violet-50 border-violet-200 text-violet-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5">
              {state.isNonRelativisticValid ? (
                <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              Bước sóng de Broglie λ_dB = h / (m·v) của {state.particleNameVi}:
            </div>
            <p className="font-mono">
              v = {state.particleSpeedMps.toExponential(2)} m/s (β = v/c ={' '}
              {state.speedRatioBetaVOverC.toFixed(4)}) ⇒ p ={' '}
              {state.particleMomentumKgMps.toExponential(3)} kg·m/s ⇒ λ_dB ={' '}
              {state.deBroglieWavelengthMeters.toExponential(3)} m ({state.deBroglieWavelengthPm.toFixed(2)}{' '}
              pm)
            </p>
            <p className="text-[11px]">
              {state.isNonRelativisticValid
                ? 'Đang ở miền phi tương đối tính (v/c ≤ 0.10): công thức cổ điển p = m·v và λ = h/(mv) hoàn toàn chính xác.'
                : 'Cảnh báo miền tương đối tính (v/c > 0.10): khi vận tốc hạt tiến gần tốc độ ánh sáng c, cần hiệu chỉnh động lượng tương đối tính p = γmv.'}
            </p>
          </div>

          {/* Explicit Scientific Scope Notice: Bohr Semi-Classical Approximation vs Modern Quantum Mechanics */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
            {state.bohrModelApproximationNoteVi}
          </div>
        </div>

        {/* Right 5 Cols: Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-violet-600" />
              Điều khiển Lượng tử Photon, Hạt de Broglie & Mức Năng lượng Bohr
            </h3>
            <button
              onClick={() => {
                setPhotonWavelengthNm(500);
                setParticlePresetId('electron');
                setParticleSpeedExponent(6.3);
                setInitialN(3);
                setFinalN(2);
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Đặt lại
            </button>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>1. Bước sóng Photon ánh sáng λ (nm)</span>
                <span className="font-mono font-bold text-violet-700">
                  {photonWavelengthNm} nm (E = {state.photonEnergyEv.toFixed(2)} eV)
                </span>
              </div>
              <input
                type="range"
                min={100}
                max={1000}
                step={10}
                value={photonWavelengthNm}
                onChange={e => setPhotonWavelengthNm(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
              <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                Động lượng photon p = h/λ = {state.photonMomentumKgMps.toExponential(3)} kg·m/s
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-2.5">
              <label className="block text-xs font-bold text-slate-700">
                2. Hạt khảo sát Bước sóng de Broglie λ = h/(mv):
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'electron', label: 'Electron (e⁻)' },
                    { id: 'proton', label: 'Proton (p)' },
                    { id: 'neutron', label: 'Neutron (n)' },
                    { id: 'alpha', label: 'Hạt α (⁴He)' },
                    { id: 'macroscopic_bullet', label: 'Vật vĩ mô (10 g)' },
                  ] as const
                ).map(p => (
                  <button
                    key={p.id}
                    onClick={() => setParticlePresetId(p.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      particlePresetId === p.id
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Vận tốc hạt v (thang logarit 10^x m/s)</span>
                  <span className="font-mono font-bold text-indigo-700">
                    {particleSpeedMps.toExponential(2)} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={2.0}
                  max={7.8}
                  step={0.1}
                  value={particleSpeedExponent}
                  onChange={e => setParticleSpeedExponent(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-2.5">
              <label className="block text-xs font-bold text-slate-700">
                3. Chuyển mức Năng lượng Nguyên tử Hiđrô (n_đầu → n_cuối):
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-xs text-slate-600 block mb-1">Mức đầu n_i:</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5, 6].map(n => (
                      <button
                        key={n}
                        onClick={() => setInitialN(n)}
                        className={`flex-1 py-1 rounded text-xs font-bold ${
                          initialN === n
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-xs text-slate-600 block mb-1">Mức cuối n_f:</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5, 6].map(n => (
                      <button
                        key={n}
                        onClick={() => setFinalN(n)}
                        className={`flex-1 py-1 rounded text-xs font-bold ${
                          finalN === n
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Verification Quiz */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-violet-600" />
          Câu hỏi Kiểm tra Nhanh (Chuyên đề 12.3 — Lượng tử ánh sáng & Nguyên tử Bohr)
        </h4>
        <p className="text-xs font-bold text-slate-800">
          Theo mẫu nguyên tử Bohr của nguyên tử Hiđrô (E_n = -13.6/n² eV), khi electron chuyển từ trạng thái
          dừng n = 3 (E₃ ≈ -1.511 eV) về trạng thái dừng n = 2 (E₂ = -3.400 eV) thì nguyên tử sẽ:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            'Phát xạ một photon có năng lượng ΔE = E₃ - E₂ ≈ 1.889 eV (vạch đỏ Hα ≈ 656.3 nm thuộc dãy Balmer).',
            'Hấp thụ một photon có năng lượng ΔE = 1.889 eV.',
            'Phát xạ một photon có năng lượng 12.09 eV thuộc vùng tử ngoại.',
            'Không phát xạ cũng không hấp thụ photon.',
          ].map((opt, idx) => (
            <button
              key={idx}
              onClick={() => setSelectedQuiz(idx)}
              className={`text-left p-2.5 rounded-lg text-xs border transition-all ${
                selectedQuiz === idx
                  ? idx === 0
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                    : 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {selectedQuiz !== null && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            Giải thích: Khi chuyển từ mức cao n=3 về mức thấp n=2, nguyên tử phát xạ photon ΔE = E₃ - E₂ =
            -1.511 - (-3.400) = 1.889 eV, ứng với bước sóng λ = hc/ΔE ≈ 656.3 nm (vạch đỏ Hα trong dãy
            Balmer).
          </div>
        )}
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// MAIN GRADE 12 SPECIALIZED TOPICS VIEW WRAPPER
// ============================================================================
export const Grade12SpecializedTopicsView: React.FC<Grade12SpecializedTopicsViewProps> = ({
  topic,
  onBack,
  onOpenExperiment,
}) => {
  const relatedExps = useMemo(
    () => PHYSICS_EXPERIMENTS.filter(e => topic.relatedVerifiedExperimentIds.includes(e.id)),
    [topic.relatedVerifiedExperimentIds]
  );

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại Danh mục Chuyên đề
          </button>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
              {topic.code} · Vật lý Lớp 12 (GDPT 2018)
            </span>
            <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Đã triển khai tương tác
            </span>
          </div>
        </div>

        <h2 className="text-xl font-bold text-slate-900">{topic.titleVi}</h2>
        <p className="text-xs text-slate-500 font-medium mb-2">{topic.titleEn}</p>
        <p className="text-sm text-slate-700 leading-relaxed">{topic.summary}</p>

        {/* Multi-Textbook Alignment Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-slate-100">
          {topic.textbookMappings.map(tm => {
            const seriesMeta = TEXTBOOK_SERIES_LIST.find(s => s.id === tm.textbookSeries);
            return (
              <div
                key={tm.textbookSeries}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs"
              >
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  {seriesMeta?.shortCode ?? tm.textbookSeries}: {tm.lessonTitle}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{tm.chapterOrTopic}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Specialized Topic Interactive Module */}
      {topic.id === 'spec_12_1_ac_applications' && <ACApplicationsModule />}
      {topic.id === 'spec_12_2_medical_physics' && <MedicalPhysicsModule />}
      {topic.id === 'spec_12_3_intro_quantum' && <IntroQuantumPhysicsModule />}

      {/* Related Core Experiments Cross-Links */}
      {relatedExps.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5 space-y-3">
          <h4 className="text-sm font-bold text-slate-900">
            Thí nghiệm Cốt lõi Liên quan Trực tiếp ({relatedExps.length})
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {relatedExps.map(exp => (
              <button
                key={exp.id}
                onClick={() => onOpenExperiment(exp.id)}
                className="p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 text-left transition-all flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-bold text-indigo-700">
                    Bài #{exp.number} · Lớp {exp.grade}
                  </div>
                  <div className="text-xs font-bold text-slate-900 mt-0.5">{exp.titleVi}</div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  ) as React.ReactElement;
};
