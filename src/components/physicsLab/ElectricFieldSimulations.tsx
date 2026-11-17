import React, { useState, useMemo } from 'react';
import { Sliders, Plus, Trash2, RefreshCw } from 'lucide-react';
import {
  calculateTwoPointCharges,
  calculateElectricFieldSuperposition,
  PointCharge2D,
} from './physicsEngine';
import { PhysicsExperimentId } from './physicsCatalog';
import { MathRenderer, renderSvgMathText } from '../common/MathRenderer';

interface ElectricFieldSimProps {
  experimentId: PhysicsExperimentId;
}

// ============================================================================
// EXPERIMENT 8: INTERACTION BETWEEN TWO POINT CHARGES (COULOMB'S LAW)
// ============================================================================
const TwoPointChargesSim: React.FC = () => {
  const [q1MicroC, setQ1MicroC] = useState<number>(4);
  const [q2MicroC, setQ2MicroC] = useState<number>(-4);
  const [distanceMeters, setDistanceMeters] = useState<number>(0.4);
  const [epsilon, setEpsilon] = useState<number>(1);
  const [showFieldGrid, setShowFieldGrid] = useState<boolean>(true);

  const res = useMemo(
    () =>
      calculateTwoPointCharges({
        q1MicroC,
        q2MicroC,
        distanceMeters,
        dielectricEpsilon: epsilon,
      }),
    [q1MicroC, q2MicroC, distanceMeters, epsilon]
  );

  const mapX = (xm: number) => 340 + (xm / 0.6) * 290;
  const mapY = (ym: number) => 150 - (ym / 0.35) * 130;

  const q1x = -distanceMeters / 2;
  const q2x = distanceMeters / 2;

  const chargesForField: PointCharge2D[] = useMemo(
    () => [
      { id: 'q1', qMicroC: q1MicroC, x: q1x, y: 0 },
      { id: 'q2', qMicroC: q2MicroC, x: q2x, y: 0 },
    ],
    [q1MicroC, q2MicroC, q1x, q2x]
  );

  const gridArrows = useMemo(() => {
    if (!showFieldGrid) return [];
    const list: { x1: number; y1: number; x2: number; y2: number; mag: number }[] = [];
    for (let gx = -0.55; gx <= 0.56; gx += 0.1) {
      for (let gy = -0.3; gy <= 0.31; gy += 0.1) {
        if (Math.hypot(gx - q1x, gy) < 0.06 || Math.hypot(gx - q2x, gy) < 0.06) continue;
        const f = calculateElectricFieldSuperposition(chargesForField, gx, gy, 1, epsilon);
        if (f.E < 1) continue;
        const rad = (f.angleDeg * Math.PI) / 180;
        const sx = mapX(gx);
        const sy = mapY(gy);
        const len = 18;
        list.push({
          x1: sx - (len / 2) * Math.cos(rad),
          y1: sy + (len / 2) * Math.sin(rad),
          x2: sx + (len / 2) * Math.cos(rad),
          y2: sy - (len / 2) * Math.sin(rad),
          mag: f.E,
        });
      }
    }
    return list;
  }, [chargesForField, q1x, q2x, showFieldGrid, epsilon]);

  const s1x = mapX(q1x);
  const s2x = mapX(q2x);
  const sy = mapY(0);
  const arrowLen = Math.min(95, Math.max(28, Math.log10(res.coulombForce + 1) * 42));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
              Định luật Coulomb — Tương tác tĩnh điện giữa hai điện tích điểm (ε = {epsilon.toFixed(1)})
            </span>
            <h4 className="text-sm font-semibold text-white">
              {res.interactionType === 'attractive'
                ? `● Hai điện tích trái dấu HÚT NHAU với lực F = ${res.coulombForce.toFixed(3)} N`
                : res.interactionType === 'repulsive'
                ? `▲ Hai điện tích cùng dấu ĐẨY NHAU với lực F = ${res.coulombForce.toFixed(3)} N`
                : '○ Không có lực tương tác tĩnh điện (F = 0 N)'}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setQ1MicroC(prev => -prev)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Đảo dấu q₁</span>
            </button>
            <button
              onClick={() => setQ2MicroC(prev => -prev)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Đảo dấu q₂</span>
            </button>
          </div>
        </div>

        <div className="bg-slate-950 rounded-xl border border-slate-800 p-3">
          <svg viewBox="0 0 680 300" className="w-full h-64 select-none">
            <g transform="translate(16, 18)">
              <rect x="0" y="-12" width="380" height="22" rx="6" fill="#0f172a" stroke="#334155" />
              <text x="12" y="3" fill="#ef4444" fontSize="10" fontWeight="700">● Điện tích dương (+)</text>
              <text x="135" y="3" fill="#3b82f6" fontSize="10" fontWeight="700">● Điện tích âm (-)</text>
              <text x="245" y="3" fill="#fbbf24" fontSize="10" fontWeight="700">● Lực Coulomb F⃗₁₂, F⃗₂₁</text>
            </g>

            {gridArrows.map((ar, idx) => {
              const angle = Math.atan2(ar.y2 - ar.y1, ar.x2 - ar.x1);
              const hx1 = ar.x2 - 5 * Math.cos(angle - Math.PI / 6);
              const hy1 = ar.y2 - 5 * Math.sin(angle - Math.PI / 6);
              const hx2 = ar.x2 - 5 * Math.cos(angle + Math.PI / 6);
              const hy2 = ar.y2 - 5 * Math.sin(angle + Math.PI / 6);
              return (
                <g key={idx} opacity={0.55}>
                  <line x1={ar.x1} y1={ar.y1} x2={ar.x2} y2={ar.y2} stroke="#818cf8" strokeWidth="1.4" />
                  <polygon points={`${ar.x2},${ar.y2} ${hx1},${hy1} ${hx2},${hy2}`} fill="#818cf8" />
                </g>
              );
            })}

            <line
              x1={s1x}
              y1={sy + 52}
              x2={s2x}
              y2={sy + 52}
              stroke="#94a3b8"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
            <text
              x={(s1x + s2x) / 2}
              y={sy + 70}
              fill="#cbd5e1"
              fontSize="11"
              fontWeight="700"
              textAnchor="middle"
            >
              r = {(distanceMeters * 100).toFixed(0)} cm ({distanceMeters.toFixed(2)} m)
            </text>

            {res.coulombForce > 1e-5 && (
              <>
                {res.interactionType === 'attractive' ? (
                  <>
                    <line
                      x1={s1x + 20}
                      y1={sy}
                      x2={s1x + 20 + arrowLen}
                      y2={sy}
                      stroke="#fbbf24"
                      strokeWidth="3"
                    />
                    <polygon
                      points={`${s1x + 20 + arrowLen},${sy} ${s1x + 10 + arrowLen},${sy - 6} ${s1x + 10 + arrowLen},${sy + 6}`}
                      fill="#fbbf24"
                    />
                    <text
                      x={s1x + 20 + arrowLen / 2}
                      y={sy - 12}
                      fill="#fbbf24"
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      F⃗₂₁
                    </text>

                    <line
                      x1={s2x - 20}
                      y1={sy}
                      x2={s2x - 20 - arrowLen}
                      y2={sy}
                      stroke="#fbbf24"
                      strokeWidth="3"
                    />
                    <polygon
                      points={`${s2x - 20 - arrowLen},${sy} ${s2x - 10 - arrowLen},${sy - 6} ${s2x - 10 - arrowLen},${sy + 6}`}
                      fill="#fbbf24"
                    />
                    <text
                      x={s2x - 20 - arrowLen / 2}
                      y={sy - 12}
                      fill="#fbbf24"
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      F⃗₁₂
                    </text>
                  </>
                ) : (
                  <>
                    <line
                      x1={s1x - 20}
                      y1={sy}
                      x2={s1x - 20 - arrowLen}
                      y2={sy}
                      stroke="#fbbf24"
                      strokeWidth="3"
                    />
                    <polygon
                      points={`${s1x - 20 - arrowLen},${sy} ${s1x - 10 - arrowLen},${sy - 6} ${s1x - 10 - arrowLen},${sy + 6}`}
                      fill="#fbbf24"
                    />
                    <text
                      x={s1x - 20 - arrowLen / 2}
                      y={sy - 12}
                      fill="#fbbf24"
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      F⃗₂₁
                    </text>

                    <line
                      x1={s2x + 20}
                      y1={sy}
                      x2={s2x + 20 + arrowLen}
                      y2={sy}
                      stroke="#fbbf24"
                      strokeWidth="3"
                    />
                    <polygon
                      points={`${s2x + 20 + arrowLen},${sy} ${s2x + 10 + arrowLen},${sy - 6} ${s2x + 10 + arrowLen},${sy + 6}`}
                      fill="#fbbf24"
                    />
                    <text
                      x={s2x + 20 + arrowLen / 2}
                      y={sy - 12}
                      fill="#fbbf24"
                      fontSize="11"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      F⃗₁₂
                    </text>
                  </>
                )}
              </>
            )}

            <circle
              cx={s1x}
              cy={sy}
              r="20"
              fill={q1MicroC > 0 ? '#ef4444' : q1MicroC < 0 ? '#3b82f6' : '#64748b'}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            <text x={s1x} y={sy + 4} fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle">
              {q1MicroC > 0 ? `+${q1MicroC}` : q1MicroC}μC
            </text>

            <circle
              cx={s2x}
              cy={sy}
              r="20"
              fill={q2MicroC > 0 ? '#ef4444' : q2MicroC < 0 ? '#3b82f6' : '#64748b'}
              stroke="#ffffff"
              strokeWidth="2.5"
            />
            <text x={s2x} y={sy + 4} fill="#fff" fontSize="11" fontWeight="700" textAnchor="middle">
              {q2MicroC > 0 ? `+${q2MicroC}` : q2MicroC}μC
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Lực tương tác Coulomb (F)</div>
            <div className="text-sm font-bold text-amber-400 font-mono">
              {res.coulombForce.toFixed(3)} N
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">E₁ tại vị trí q₂</div>
            <div className="text-sm font-bold text-rose-400 font-mono">
              {(res.fieldAtQ2DueToQ1 / 1000).toFixed(1)} kV/m
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">E₂ tại vị trí q₁</div>
            <div className="text-sm font-bold text-sky-400 font-mono">
              {(res.fieldAtQ1DueToQ2 / 1000).toFixed(1)} kV/m
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">E tổng hợp tại trung điểm</div>
            <div className="text-sm font-bold text-indigo-400 font-mono">
              {(res.midpointField / 1000).toFixed(1)} kV/m
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="w-4 h-4 text-indigo-600" />
          <h4 className="font-bold text-slate-800 text-sm">Thông số hai điện tích</h4>
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Điện tích q₁ (μC)</span>
            <span className="font-mono text-rose-600">
              {q1MicroC > 0 ? `+${q1MicroC}` : q1MicroC} μC
            </span>
          </div>
          <input
            type="range"
            min={-10}
            max={10}
            step={0.5}
            value={q1MicroC}
            onChange={e => setQ1MicroC(Number(e.target.value))}
            className="w-full accent-rose-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Điện tích q₂ (μC)</span>
            <span className="font-mono text-sky-600">
              {q2MicroC > 0 ? `+${q2MicroC}` : q2MicroC} μC
            </span>
          </div>
          <input
            type="range"
            min={-10}
            max={10}
            step={0.5}
            value={q2MicroC}
            onChange={e => setQ2MicroC(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Khoảng cách r (m)</span>
            <span className="font-mono text-indigo-700">{distanceMeters.toFixed(2)} m</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.9}
            step={0.02}
            value={distanceMeters}
            onChange={e => setDistanceMeters(Number(e.target.value))}
            className="w-full accent-indigo-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Hằng số điện môi (ε)</span>
            <span className="font-mono text-slate-700">{epsilon.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            step={0.5}
            value={epsilon}
            onChange={e => setEpsilon(Number(e.target.value))}
            className="w-full accent-slate-700 cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-semibold text-slate-700">
            Hiển thị mạng lưới vectơ điện trường E⃗
          </span>
          <input
            type="checkbox"
            checked={showFieldGrid}
            onChange={e => setShowFieldGrid(e.target.checked)}
            className="w-4 h-4 accent-indigo-600 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT 9: SUPERPOSITION OF MULTIPLE POINT CHARGES
// ============================================================================
const MultiplePointChargesSim: React.FC = () => {
  const [charges, setCharges] = useState<PointCharge2D[]>([
    { id: 'c1', qMicroC: 5, x: -0.25, y: 0.12 },
    { id: 'c2', qMicroC: -5, x: 0.25, y: 0.12 },
    { id: 'c3', qMicroC: 4, x: 0, y: -0.18 },
  ]);
  const [probeX, setProbeX] = useState<number>(0);
  const [probeY, setProbeY] = useState<number>(0.02);
  const [testChargeMicroC, setTestChargeMicroC] = useState<number>(1.0);

  const mapX = (xm: number) => 340 + (xm / 0.6) * 290;
  const mapY = (ym: number) => 155 - (ym / 0.35) * 130;

  const probeField = useMemo(
    () => calculateElectricFieldSuperposition(charges, probeX, probeY, testChargeMicroC),
    [charges, probeX, probeY, testChargeMicroC]
  );

  const gridArrows = useMemo(() => {
    const arr: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let gx = -0.55; gx <= 0.56; gx += 0.1) {
      for (let gy = -0.3; gy <= 0.31; gy += 0.1) {
        if (charges.some(c => Math.hypot(gx - c.x, gy - c.y) < 0.055)) continue;
        const f = calculateElectricFieldSuperposition(charges, gx, gy);
        if (f.E < 1) continue;
        const rad = (f.angleDeg * Math.PI) / 180;
        const sx = mapX(gx);
        const sy = mapY(gy);
        const len = 17;
        arr.push({
          x1: sx - (len / 2) * Math.cos(rad),
          y1: sy + (len / 2) * Math.sin(rad),
          x2: sx + (len / 2) * Math.cos(rad),
          y2: sy - (len / 2) * Math.sin(rad),
        });
      }
    }
    return arr;
  }, [charges]);

  const handleAddCharge = () => {
    if (charges.length >= 6) return;
    const nextIdx = charges.length + 1;
    setCharges(prev => [
      ...prev,
      {
        id: `c_${Date.now()}`,
        qMicroC: nextIdx % 2 === 0 ? -3 : 3,
        x: Number(((Math.random() - 0.5) * 0.6).toFixed(2)),
        y: Number(((Math.random() - 0.5) * 0.36).toFixed(2)),
      },
    ]);
  };

  const px = mapX(probeX);
  const py = mapY(probeY);
  const eRad = (probeField.angleDeg * Math.PI) / 180;
  const fRad = (probeField.forceAngleDeg * Math.PI) / 180;
  const resLen = Math.min(85, Math.max(25, Math.log10(probeField.E + 1) * 14));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
              <MathRenderer content="Nguyên lý chồng chất điện trường E⃗ = ∑ E⃗ᵢ & Lực điện F⃗ = q_test · E⃗" />
            </span>
            <h4 className="text-sm font-semibold text-white">
              Tại M({probeX.toFixed(2)}m; {probeY.toFixed(2)}m): |E⃗| = {(probeField.E / 1000).toFixed(1)} kV/m | Điện thế V = {(probeField.potentialV / 1000).toFixed(1)} kV
            </h4>
          </div>
          <button
            onClick={handleAddCharge}
            disabled={charges.length >= 6}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm điện tích ({charges.length}/6)</span>
          </button>
        </div>

        <div className="bg-slate-950 rounded-xl border border-slate-800 p-2">
          <svg
            viewBox="0 0 680 310"
            className="w-full h-72 select-none cursor-crosshair"
            onClick={e => {
              const rect = e.currentTarget.getBoundingClientRect();
              const sx = ((e.clientX - rect.left) / rect.width) * 680;
              const sy = ((e.clientY - rect.top) / rect.height) * 310;
              const xm = ((sx - 340) / 290) * 0.6;
              const ym = ((155 - sy) / 130) * 0.35;
              setProbeX(Number(Math.max(-0.55, Math.min(0.55, xm)).toFixed(2)));
              setProbeY(Number(Math.max(-0.32, Math.min(0.32, ym)).toFixed(2)));
            }}
          >
            {/* Legend */}
            <g transform="translate(16, 18)">
              <rect x="0" y="-12" width="380" height="22" rx="6" fill="#0f172a" stroke="#334155" />
              <text x="12" y="3" fill="#fbbf24" fontSize="10" fontWeight="700">{renderSvgMathText('● E⃗_tổng: Điện trường tổng hợp')}</text>
              <text x="195" y="3" fill="#10b981" fontSize="10" fontWeight="700">{renderSvgMathText('● F⃗ = q_test·E⃗: Lực lên điện tích thử')}</text>
            </g>

            {gridArrows.map((ar, idx) => {
              const angle = Math.atan2(ar.y2 - ar.y1, ar.x2 - ar.x1);
              const hx1 = ar.x2 - 5 * Math.cos(angle - Math.PI / 6);
              const hy1 = ar.y2 - 5 * Math.sin(angle - Math.PI / 6);
              const hx2 = ar.x2 - 5 * Math.cos(angle + Math.PI / 6);
              const hy2 = ar.y2 - 5 * Math.sin(angle + Math.PI / 6);
              return (
                <g key={idx} opacity={0.5}>
                  <line x1={ar.x1} y1={ar.y1} x2={ar.x2} y2={ar.y2} stroke="#818cf8" strokeWidth="1.4" />
                  <polygon points={`${ar.x2},${ar.y2} ${hx1},${hy1} ${hx2},${hy2}`} fill="#818cf8" />
                </g>
              );
            })}

            {charges.map((ch, idx) => {
              const cx = mapX(ch.x);
              const cy = mapY(ch.y);
              return (
                <g key={ch.id}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r="16"
                    fill={ch.qMicroC > 0 ? '#ef4444' : ch.qMicroC < 0 ? '#3b82f6' : '#64748b'}
                    stroke="#fff"
                    strokeWidth="2"
                  />
                  <text x={cx} y={cy + 4} fill="#fff" fontSize="10" fontWeight="700" textAnchor="middle">
                    q{idx + 1}
                  </text>
                </g>
              );
            })}

            {/* Resultant E vector at probe point M */}
            {probeField.E > 1 && (
              <g>
                <line
                  x1={px}
                  y1={py}
                  x2={px + resLen * Math.cos(eRad)}
                  y2={py - resLen * Math.sin(eRad)}
                  stroke="#fbbf24"
                  strokeWidth="3"
                />
                <circle
                  cx={px + resLen * Math.cos(eRad)}
                  cy={py - resLen * Math.sin(eRad)}
                  r="4"
                  fill="#fbbf24"
                />
                <text
                  x={px + (resLen + 16) * Math.cos(eRad)}
                  y={py - (resLen + 16) * Math.sin(eRad)}
                  fill="#fbbf24"
                  fontSize="11"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {renderSvgMathText('E⃗_tổng')}
                </text>
              </g>
            )}

            {/* Force vector F = q_test * E on test charge */}
            {Math.abs(testChargeMicroC) > 0.05 && probeField.E > 1 && (
              <g>
                <line
                  x1={px}
                  y1={py}
                  x2={px + (resLen * 0.78) * Math.cos(fRad)}
                  y2={py - (resLen * 0.78) * Math.sin(fRad)}
                  stroke="#10b981"
                  strokeWidth="2.5"
                  strokeDasharray="4 2"
                />
                <circle
                  cx={px + (resLen * 0.78) * Math.cos(fRad)}
                  cy={py - (resLen * 0.78) * Math.sin(fRad)}
                  r="3.5"
                  fill="#10b981"
                />
                <text
                  x={px + (resLen * 0.78 + 16) * Math.cos(fRad)}
                  y={py - (resLen * 0.78 + 16) * Math.sin(fRad) + 12}
                  fill="#34d399"
                  fontSize="10"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  F⃗ ({testChargeMicroC > 0 ? 'Cùng chiều E⃗' : 'Ngược chiều E⃗'})
                </text>
              </g>
            )}

            <circle
              cx={px}
              cy={py}
              r="7.5"
              fill={testChargeMicroC >= 0 ? '#10b981' : '#f43f5e'}
              stroke="#fff"
              strokeWidth="2"
            />
            <text x={px + 12} y={py - 8} fill="#34d399" fontSize="11" fontWeight="700">
              {renderSvgMathText(`q_test (${testChargeMicroC > 0 ? `+${testChargeMicroC}` : testChargeMicroC}μC)`)}
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Cường độ E tổng hợp</div>
            <div className="text-sm font-bold text-amber-400 font-mono">
              {(probeField.E / 1000).toFixed(2)} kV/m
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Góc hướng của E⃗ / F⃗</div>
            <div className="text-sm font-bold text-sky-400 font-mono">
              {probeField.angleDeg.toFixed(0)}° / {probeField.forceAngleDeg.toFixed(0)}°
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Điện thế tổng hợp (V)</div>
            <div className="text-sm font-bold text-indigo-400 font-mono">
              {(probeField.potentialV / 1000).toFixed(2)} kV
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400"><MathRenderer content="Lực lên q_test (|F⃗|)" /></div>
            <div className="text-sm font-bold text-emerald-400 font-mono">
              {probeField.forceOnTestChargeN.toFixed(3)} N
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3 max-h-[560px] overflow-y-auto">
        <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
          <div className="flex justify-between text-xs font-bold text-emerald-900">
            <span><MathRenderer content="Điện tích thử q_test (μC)" /></span>
            <span className="font-mono">
              {testChargeMicroC > 0 ? `+${testChargeMicroC}` : testChargeMicroC} μC
            </span>
          </div>
          <input
            type="range"
            min={-5}
            max={5}
            step={0.5}
            value={testChargeMicroC}
            onChange={e => setTestChargeMicroC(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
          <p className="text-[11px] text-emerald-800">
            <MathRenderer content="Đổi dấu q_test < 0 để kiểm chứng F⃗ ngược chiều E⃗ nhưng độ lớn E⃗ không đổi." />
          </p>
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h4 className="font-bold text-slate-800 text-sm">Danh sách điện tích nguồn</h4>
        </div>

        {charges.map((ch, idx) => (
          <div key={ch.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Điện tích q{idx + 1}: {ch.qMicroC > 0 ? `+${ch.qMicroC}` : ch.qMicroC} μC
              </span>
              {charges.length > 2 && (
                <button
                  onClick={() => setCharges(prev => prev.filter(item => item.id !== ch.id))}
                  className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div>
              <input
                type="range"
                min={-10}
                max={10}
                step={0.5}
                value={ch.qMicroC}
                onChange={e => {
                  const val = Number(e.target.value);
                  setCharges(prev =>
                    prev.map(item => (item.id === ch.id ? { ...item, qMicroC: val } : item))
                  );
                }}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-500">x: {ch.x}m</span>
                <input
                  type="range"
                  min={-0.5}
                  max={0.5}
                  step={0.05}
                  value={ch.x}
                  onChange={e => {
                    const val = Number(e.target.value);
                    setCharges(prev =>
                      prev.map(item => (item.id === ch.id ? { ...item, x: val } : item))
                    );
                  }}
                  className="w-full accent-slate-600 cursor-pointer"
                />
              </div>
              <div>
                <span className="text-slate-500">y: {ch.y}m</span>
                <input
                  type="range"
                  min={-0.3}
                  max={0.3}
                  step={0.05}
                  value={ch.y}
                  onChange={e => {
                    const val = Number(e.target.value);
                    setCharges(prev =>
                      prev.map(item => (item.id === ch.id ? { ...item, y: val } : item))
                    );
                  }}
                  className="w-full accent-slate-600 cursor-pointer"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ElectricFieldSimulations: React.FC<ElectricFieldSimProps> = ({ experimentId }) => {
  if (experimentId === 'exp_9_multiple_charges') {
    return <MultiplePointChargesSim />;
  }
  return <TwoPointChargesSim />;
};
