import React, { useState, useMemo } from 'react';
import {
  Zap,
  Sliders,
  Plus,
  Trash2,
  Power,
  Lightbulb,
  Gauge,
  RotateCcw,
} from 'lucide-react';
import {
  solveDCCircuit,
  CircuitTopology,
  CircuitComponentSpec,
} from './physicsEngine';
import { MathRenderer } from '../common/MathRenderer';

export const CircuitLabSimulation: React.FC = () => {
  const [topology, setTopology] = useState<CircuitTopology>('series');
  const [sourceVoltage, setSourceVoltage] = useState<number>(12); // V
  const [internalResistance, setInternalResistance] = useState<number>(0); // Ω
  const [mainSwitchClosed, setMainSwitchClosed] = useState<boolean>(true);
  const [voltmeterTarget, setVoltmeterTarget] = useState<string>('source');

  const [components, setComponents] = useState<CircuitComponentSpec[]>([
    {
      id: 'comp_1',
      label: 'Đ₁ / R₁',
      type: 'bulb',
      resistance: 6,
      ratedPowerWatts: 12,
      branchSwitchClosed: true,
    },
    {
      id: 'comp_2',
      label: 'Đ₂ / R₂',
      type: 'bulb',
      resistance: 6,
      ratedPowerWatts: 12,
      branchSwitchClosed: true,
    },
    {
      id: 'comp_3',
      label: 'R₃',
      type: 'resistor',
      resistance: 12,
      ratedPowerWatts: 12,
      branchSwitchClosed: true,
    },
  ]);

  const solved = useMemo(
    () =>
      solveDCCircuit({
        topology,
        sourceVoltage,
        internalResistance,
        mainSwitchClosed,
        components,
      }),
    [topology, sourceVoltage, internalResistance, mainSwitchClosed, components]
  );

  const selectedVoltmeterReading = useMemo(() => {
    if (voltmeterTarget === 'source') return solved.terminalVoltage;
    const found = solved.componentReadings.find(c => c.id === voltmeterTarget);
    return found ? found.voltage : solved.terminalVoltage;
  }, [voltmeterTarget, solved]);

  const handleAddComponent = () => {
    if (components.length >= 4) return;
    const idx = components.length + 1;
    setComponents(prev => [
      ...prev,
      {
        id: `comp_${Date.now()}`,
        label: `Đ${idx} / R${idx}`,
        type: 'bulb',
        resistance: 6,
        ratedPowerWatts: 12,
        branchSwitchClosed: true,
      },
    ]);
  };

  // Helper to render a component node (Bulb or Resistor) at (cx, cy)
  const renderComponentSvg = (compIndex: number, cx: number, cy: number) => {
    const reading = solved.componentReadings[compIndex];
    if (!reading) return null;
    const comp = components[compIndex];
    const isBulb = comp.type === 'bulb';
    const glowRadius = isBulb && reading.isConducting
      ? Math.min(44, 16 + reading.brightnessRatio * 18)
      : 0;

    return (
      <g key={comp.id} transform={`translate(${cx}, ${cy})`}>
        {/* Bulb Glow Halo */}
        {isBulb && reading.isConducting && glowRadius > 0 && (
          <circle
            cx="0"
            cy="0"
            r={glowRadius}
            fill="#fde047"
            opacity={Math.min(0.85, 0.25 + reading.brightnessRatio * 0.45)}
          />
        )}

        {isBulb ? (
          <g>
            <circle
              cx="0"
              cy="0"
              r="18"
              fill={reading.isConducting ? '#facc15' : '#1e293b'}
              stroke={reading.isConducting ? '#fef08a' : '#94a3b8'}
              strokeWidth="2.2"
            />
            {/* Filament cross */}
            <line x1="-9" y1="-9" x2="9" y2="9" stroke={reading.isConducting ? '#713f12' : '#64748b'} strokeWidth="2" />
            <line x1="-9" y1="9" x2="9" y2="-9" stroke={reading.isConducting ? '#713f12' : '#64748b'} strokeWidth="2" />
          </g>
        ) : (
          <g>
            <rect
              x="-26"
              y="-12"
              width="52"
              height="24"
              rx="4"
              fill="#1e293b"
              stroke="#38bdf8"
              strokeWidth="2.2"
            />
            <text x="0" y="4" fill="#e0f2fe" fontSize="10" fontWeight="700" textAnchor="middle">
              {comp.resistance}Ω
            </text>
          </g>
        )}

        <text
          x="0"
          y="-24"
          fill="#f8fafc"
          fontSize="11"
          fontWeight="700"
          textAnchor="middle"
        >
          {comp.label} ({comp.resistance}Ω)
        </text>
        <text
          x="0"
          y="33"
          fill={reading.isConducting ? '#fde047' : '#94a3b8'}
          fontSize="10"
          fontWeight="600"
          textAnchor="middle"
        >
          I={reading.current.toFixed(2)}A | U={reading.voltage.toFixed(1)}V | P={reading.power.toFixed(1)}W
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Topology & Switch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase text-slate-400 mr-1">Sơ đồ mạch chuẩn SGK:</span>
          {[
            { id: 'series', label: 'Mạch nối tiếp (R₁ nt R₂ ...)' },
            { id: 'parallel', label: 'Mạch song song (R₁ // R₂ ...)' },
            { id: 'mixed', label: 'Mạch hỗn hợp: R₁ nt (R₂ // R₃)' },
          ].map(tItem => (
            <button
              key={tItem.id}
              onClick={() => {
                const nextTop = tItem.id as CircuitTopology;
                setTopology(nextTop);
                if (nextTop === 'mixed' && components.length < 3) {
                  setComponents([
                    {
                      id: 'comp_1',
                      label: 'Đ₁ / R₁',
                      type: 'bulb',
                      resistance: 6,
                      ratedPowerWatts: 12,
                      branchSwitchClosed: true,
                    },
                    {
                      id: 'comp_2',
                      label: 'Đ₂ / R₂',
                      type: 'bulb',
                      resistance: 6,
                      ratedPowerWatts: 12,
                      branchSwitchClosed: true,
                    },
                    {
                      id: 'comp_3',
                      label: 'R₃',
                      type: 'resistor',
                      resistance: 12,
                      ratedPowerWatts: 12,
                      branchSwitchClosed: true,
                    },
                  ]);
                }
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                topology === tItem.id
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tItem.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMainSwitchClosed(prev => !prev)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              mainSwitchClosed
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-rose-600 hover:bg-rose-500 text-white'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{mainSwitchClosed ? 'Khóa K chính: ĐÓNG (Mạch kín)' : 'Khóa K chính: MỞ (Mạch hở)'}</span>
          </button>
        </div>
      </div>

      {/* Live Kirchhoff KVL & KCL Verification Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-mono font-bold text-amber-900">
          ⚡ <MathRenderer content={solved.kvlCheckSummary} />
        </div>
        <div className="px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-mono font-bold text-sky-900">
          🔀 <MathRenderer content={solved.kclCheckSummary} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Schematic Workbench */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Bàn thí nghiệm Mạch điện một chiều (DC)
              </span>
              <h4 className="text-sm font-semibold text-white">
                <MathRenderer
                  content={
                    solved.isCircuitClosed
                      ? `● Dòng điện mạch chính I = ${solved.totalCurrent.toFixed(2)} A | R_tđ = ${solved.equivalentResistance.toFixed(2)} Ω | P_tổng = ${solved.totalPower.toFixed(2)} W`
                      : '○ Mạch đang hở (I = 0.00 A) — Đóng khóa K để dòng điện chạy qua mạch'
                  }
                />
              </h4>
            </div>

            {/* Digital Meters Header */}
            <div className="flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-sky-500/40 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-sky-500/20 text-sky-400 text-xs font-bold flex items-center justify-center">
                  A
                </span>
                <span className="text-xs font-mono font-bold text-sky-300">
                  {solved.ammeterReading.toFixed(2)} A
                </span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-500/40 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold flex items-center justify-center">
                  V
                </span>
                <span className="text-xs font-mono font-bold text-amber-300">
                  {selectedVoltmeterReading.toFixed(2)} V
                </span>
              </div>
            </div>
          </div>

          {/* Interactive SVG Circuit Schematic */}
          <div className="bg-slate-950 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 700 340" className="w-full h-72 select-none">
              {/* Outer Main Loop Wires */}
              <rect
                x="70"
                y="50"
                width="560"
                height="240"
                rx="12"
                fill="none"
                stroke={solved.isCircuitClosed ? '#38bdf8' : '#475569'}
                strokeWidth="3"
              />

              {/* Animated Current Flow Dots when circuit is closed */}
              {solved.isCircuitClosed && solved.totalCurrent > 0.01 && (
                <rect
                  x="70"
                  y="50"
                  width="560"
                  height="240"
                  rx="12"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="3"
                  strokeDasharray="6 18"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="240"
                    to="0"
                    dur={`${Math.max(0.4, 3.5 / Math.max(0.3, solved.totalCurrent))}s`}
                    repeatCount="indefinite"
                  />
                </rect>
              )}

              {/* Battery Source on Bottom Wire (x = 240, y = 290) */}
              <g transform="translate(230, 290)">
                <rect x="-35" y="-22" width="70" height="44" rx="6" fill="#0f172a" stroke="#334155" />
                {/* Long positive plate, short thick negative plate */}
                <line x1="-8" y1="-16" x2="-8" y2="16" stroke="#ef4444" strokeWidth="3" />
                <line x1="8" y1="-9" x2="8" y2="9" stroke="#38bdf8" strokeWidth="4.5" />
                <text x="-18" y="-8" fill="#ef4444" fontSize="11" fontWeight="700">+</text>
                <text x="16" y="-8" fill="#38bdf8" fontSize="11" fontWeight="700">-</text>
                <text x="0" y="34" fill="#f8fafc" fontSize="11" fontWeight="700" textAnchor="middle">
                  Nguồn E = {sourceVoltage}V {internalResistance > 0 ? `(r=${internalResistance}Ω)` : ''}
                </text>
              </g>

              {/* Main Switch K on Bottom Wire (x = 420, y = 290) */}
              <g
                transform="translate(420, 290)"
                className="cursor-pointer"
                onClick={() => setMainSwitchClosed(p => !p)}
              >
                <rect x="-32" y="-18" width="64" height="36" fill="#090d16" />
                <circle cx="-18" cy="0" r="4.5" fill="#94a3b8" />
                <circle cx="18" cy="0" r="4.5" fill="#94a3b8" />
                <line
                  x1="-18"
                  y1="0"
                  x2={mainSwitchClosed ? 18 : 12}
                  y2={mainSwitchClosed ? 0 : -18}
                  stroke={mainSwitchClosed ? '#10b981' : '#f43f5e'}
                  strokeWidth="3.5"
                />
                <text
                  x="0"
                  y="32"
                  fill={mainSwitchClosed ? '#34d399' : '#fb7185'}
                  fontSize="11"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  Khóa K ({mainSwitchClosed ? 'Đóng' : 'Mở'})
                </text>
              </g>

              {/* Ammeter on Left Vertical Wire (x = 70, y = 170) */}
              <g transform="translate(70, 170)">
                <circle cx="0" cy="0" r="20" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
                <text x="0" y="4" fill="#38bdf8" fontSize="13" fontWeight="800" textAnchor="middle">
                  A
                </text>
                <text x="34" y="4" fill="#7dd3fc" fontSize="10" fontWeight="700">
                  {solved.ammeterReading.toFixed(2)}A
                </text>
              </g>

              {/* Component Topology Rendering */}
              {topology === 'series' && (
                <g>
                  {components.map((_, idx) => {
                    const spacing = 460 / (components.length + 1);
                    const cx = 110 + spacing * (idx + 1);
                    return renderComponentSvg(idx, cx, 50);
                  })}
                </g>
              )}

              {topology === 'parallel' && (
                <g>
                  {/* Mask top wire between x=180 and x=520 and draw parallel rungs */}
                  <rect x="180" y="40" width="340" height="20" fill="#090d16" />
                  <line x1="180" y1="50" x2="180" y2="210" stroke="#38bdf8" strokeWidth="2.5" />
                  <line x1="520" y1="50" x2="520" y2="210" stroke="#38bdf8" strokeWidth="2.5" />
                  {components.map((comp, idx) => {
                    const ry = 50 + idx * (160 / Math.max(1, components.length - 1));
                    return (
                      <g key={comp.id}>
                        <line
                          x1="180"
                          y1={ry}
                          x2="520"
                          y2={ry}
                          stroke={comp.branchSwitchClosed !== false && solved.isCircuitClosed ? '#38bdf8' : '#475569'}
                          strokeWidth="2.5"
                        />
                        {renderComponentSvg(idx, 350, ry)}
                      </g>
                    );
                  })}
                </g>
              )}

              {topology === 'mixed' && (
                <g>
                  {/* Component 0 in series on top-left (x=210, y=50), remaining in parallel between x=330 and x=560 */}
                  {renderComponentSvg(0, 200, 50)}
                  {components.length > 1 && (
                    <>
                      <rect x="330" y="40" width="230" height="20" fill="#090d16" />
                      <line x1="330" y1="50" x2="330" y2="190" stroke="#38bdf8" strokeWidth="2.5" />
                      <line x1="560" y1="50" x2="560" y2="190" stroke="#38bdf8" strokeWidth="2.5" />
                      {components.slice(1).map((comp, idx) => {
                        const subCount = components.length - 1;
                        const ry = subCount === 1 ? 50 : 50 + idx * (140 / (subCount - 1));
                        return (
                          <g key={comp.id}>
                            <line
                              x1="330"
                              y1={ry}
                              x2="560"
                              y2={ry}
                              stroke={
                                comp.branchSwitchClosed !== false && solved.isCircuitClosed
                                  ? '#38bdf8'
                                  : '#475569'
                              }
                              strokeWidth="2.5"
                            />
                            {renderComponentSvg(idx + 1, 445, ry)}
                          </g>
                        );
                      })}
                    </>
                  )}
                </g>
              )}
            </svg>
          </div>

          {/* Summary Telemetry Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400"><MathRenderer content="Điện trở tương đương (R_tđ)" /></div>
              <div className="text-sm font-bold text-amber-400 font-mono">
                {Number.isFinite(solved.equivalentResistance)
                  ? `${solved.equivalentResistance.toFixed(2)} Ω`
                  : '∞ (Mạch hở)'}
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Dòng điện mạch chính (I)</div>
              <div className="text-sm font-bold text-sky-400 font-mono">
                {solved.totalCurrent.toFixed(2)} A
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400"><MathRenderer content="Hiệu điện thế mạch ngoài (U_AB)" /></div>
              <div className="text-sm font-bold text-emerald-400 font-mono">
                {solved.terminalVoltage.toFixed(2)} V
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Tổng công suất tiêu thụ (P)</div>
              <div className="text-sm font-bold text-rose-400 font-mono">
                {solved.totalPower.toFixed(2)} W
              </div>
            </div>
          </div>
        </div>

        {/* Right: Component & Source Controls */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 max-h-[580px] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600" />
              <h4 className="font-bold text-slate-800 text-sm">Cấu hình Nguồn & Linh kiện</h4>
            </div>
            <button
              onClick={handleAddComponent}
              disabled={components.length >= 4}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm nhánh</span>
            </button>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Suất điện động nguồn (E / U)</span>
              <span className="font-mono text-amber-700">{sourceVoltage} V</span>
            </div>
            <input
              type="range"
              min={1.5}
              max={36}
              step={1.5}
              value={sourceVoltage}
              onChange={e => setSourceVoltage(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Điện trở trong của nguồn (r)</span>
              <span className="font-mono text-slate-700">{internalResistance.toFixed(1)} Ω</span>
            </div>
            <input
              type="range"
              min={0}
              max={5}
              step={0.5}
              value={internalResistance}
              onChange={e => setInternalResistance(Number(e.target.value))}
              className="w-full accent-slate-700 cursor-pointer"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Vị trí đo của Vôn kế (V):
            </label>
            <select
              value={voltmeterTarget}
              onChange={e => setVoltmeterTarget(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-50"
            >
              <option value="source">Hai cực nguồn điện (U mạch ngoài AB)</option>
              {components.map(c => (
                <option key={c.id} value={c.id}>
                  Hai đầu linh kiện {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            {components.map((comp, idx) => {
              const reading = solved.componentReadings[idx];
              return (
                <div
                  key={comp.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-800">{comp.label}</span>
                      <button
                        onClick={() =>
                          setComponents(prev =>
                            prev.map(item =>
                              item.id === comp.id
                                ? { ...item, type: item.type === 'bulb' ? 'resistor' : 'bulb' }
                                : item
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-bold cursor-pointer"
                      >
                        {comp.type === 'bulb' ? '💡 Bóng đèn' : '▭ Điện trở'}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          setComponents(prev =>
                            prev.map(item =>
                              item.id === comp.id
                                ? { ...item, branchSwitchClosed: !item.branchSwitchClosed }
                                : item
                            )
                          )
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                          comp.branchSwitchClosed !== false
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {comp.branchSwitchClosed !== false ? 'Nhánh: Đóng' : 'Nhánh: Ngắt'}
                      </button>
                      {components.length > 1 && (
                        <button
                          onClick={() =>
                            setComponents(prev => prev.filter(item => item.id !== comp.id))
                          }
                          className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] font-medium text-slate-600">
                      <span>Điện trở R{idx + 1}</span>
                      <span className="font-mono font-bold text-slate-900">{comp.resistance} Ω</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      step={1}
                      value={comp.resistance}
                      onChange={e => {
                        const val = Number(e.target.value);
                        setComponents(prev =>
                          prev.map(item =>
                            item.id === comp.id ? { ...item, resistance: val } : item
                          )
                        );
                      }}
                      className="w-full accent-amber-600 cursor-pointer"
                    />
                  </div>

                  {reading && (
                    <div className="flex justify-between text-[11px] font-mono text-slate-600 pt-1 border-t border-slate-200/70">
                      <span>I = {reading.current.toFixed(2)}A</span>
                      <span>U = {reading.voltage.toFixed(2)}V</span>
                      <span className="font-bold text-amber-700">P = {reading.power.toFixed(2)}W</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
