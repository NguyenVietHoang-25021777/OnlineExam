import React, { useState, useMemo } from 'react';
import { Sliders, RefreshCw } from 'lucide-react';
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
import {
  calculateBarMagnetField,
  calculateStraightWireField,
  calculateLoopOrSolenoidField,
} from './physicsEngine';
import { PhysicsExperimentId } from './physicsCatalog';
import { MathRenderer } from '../common/MathRenderer';

interface MagnetismSimProps {
  experimentId: PhysicsExperimentId;
}

// ============================================================================
// EXPERIMENT 18: BAR MAGNET & INTERACTIVE COMPASS
// ============================================================================
const BarMagnetSim: React.FC = () => {
  const [magnetAngleDeg, setMagnetAngleDeg] = useState<number>(0);
  const [dipoleMoment, setDipoleMoment] = useState<number>(1.2);
  const [compassX, setCompassX] = useState<number>(0.22); // m
  const [compassY, setCompassY] = useState<number>(0.12); // m

  const mapX = (xm: number) => 340 + (xm / 0.5) * 290;
  const mapY = (ym: number) => 155 - (ym / 0.3) * 130;

  const magnetRad = (magnetAngleDeg * Math.PI) / 180;

  const compassReading = useMemo(
    () =>
      calculateBarMagnetField({
        magnetX: 0,
        magnetY: 0,
        magnetAngleRad: magnetRad,
        dipoleMoment,
        halfLength: 0.1,
        probeX: compassX,
        probeY: compassY,
      }),
    [magnetRad, dipoleMoment, compassX, compassY]
  );

  const fieldGrid = useMemo(() => {
    const arr: { sx: number; sy: number; deg: number }[] = [];
    for (let gx = -0.45; gx <= 0.46; gx += 0.09) {
      for (let gy = -0.25; gy <= 0.26; gy += 0.08) {
        if (Math.hypot(gx, gy) < 0.13) continue;
        const b = calculateBarMagnetField({
          magnetX: 0,
          magnetY: 0,
          magnetAngleRad: magnetRad,
          dipoleMoment,
          halfLength: 0.1,
          probeX: gx,
          probeY: gy,
        });
        arr.push({
          sx: mapX(gx),
          sy: mapY(gy),
          deg: b.compassAngleDeg,
        });
      }
    }
    return arr;
  }, [magnetRad, dipoleMoment]);

  const cx = mapX(compassX);
  const cy = mapY(compassY);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
              Từ trường của Nam châm thẳng (Ra Bắc N - Vào Nam S) — Nhấp chuột để di chuyển La bàn thử
            </span>
            <h4 className="text-sm font-semibold text-white">
              Tại vị trí La bàn ({compassX.toFixed(2)}m; {compassY.toFixed(2)}m): |B⃗| = {compassReading.B.toFixed(2)} mT | Góc kim Bắc = {compassReading.compassAngleDeg.toFixed(1)}°
            </h4>
          </div>
          <button
            onClick={() => setMagnetAngleDeg(prev => (prev + 180) % 360)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Đảo cực Bắc - Nam (180°)</span>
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
              const xm = ((sx - 340) / 290) * 0.5;
              const ym = ((155 - sy) / 130) * 0.3;
              setCompassX(Number(Math.max(-0.45, Math.min(0.45, xm)).toFixed(2)));
              setCompassY(Number(Math.max(-0.26, Math.min(0.26, ym)).toFixed(2)));
            }}
          >
            {fieldGrid.map((item, idx) => (
              <g
                key={idx}
                transform={`translate(${item.sx}, ${item.sy}) rotate(${-item.deg})`}
                opacity={0.65}
              >
                <line x1="-8" y1="0" x2="8" y2="0" stroke="#c084fc" strokeWidth="1.5" />
                <polygon points="9,0 4,-3 4,3" fill="#f43f5e" />
              </g>
            ))}

            <g transform={`translate(340, 155) rotate(${-magnetAngleDeg})`}>
              <rect
                x="-65"
                y="-20"
                width="65"
                height="40"
                rx="4"
                fill="#2563eb"
                stroke="#bfdbfe"
                strokeWidth="1.5"
              />
              <text x="-32" y="5" fill="#fff" fontSize="14" fontWeight="800" textAnchor="middle">
                S
              </text>
              <rect
                x="0"
                y="-20"
                width="65"
                height="40"
                rx="4"
                fill="#dc2626"
                stroke="#fecaca"
                strokeWidth="1.5"
              />
              <text x="32" y="5" fill="#fff" fontSize="14" fontWeight="800" textAnchor="middle">
                N
              </text>
            </g>

            <g transform={`translate(${cx}, ${cy})`}>
              <circle cx="0" cy="0" r="22" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.5" />
              <g transform={`rotate(${-compassReading.compassAngleDeg})`}>
                <polygon points="18,0 0,-5 0,5" fill="#ef4444" />
                <polygon points="-18,0 0,-5 0,5" fill="#3b82f6" />
                <circle cx="0" cy="0" r="2.5" fill="#f8fafc" />
              </g>
              <text x="0" y="34" fill="#fde047" fontSize="10" fontWeight="700" textAnchor="middle">
                La bàn thử
              </text>
            </g>
          </svg>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Góc xoay nam châm</div>
            <div className="text-sm font-bold text-purple-400 font-mono">{magnetAngleDeg}°</div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Tọa độ La bàn (x; y)</div>
            <div className="text-sm font-bold text-white font-mono">
              ({compassX.toFixed(2)}; {compassY.toFixed(2)}) m
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Độ lớn cảm ứng từ (|B⃗|)</div>
            <div className="text-sm font-bold text-amber-400 font-mono">
              {compassReading.B.toFixed(2)} mT
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Hướng kim Bắc (B⃗)</div>
            <div className="text-sm font-bold text-rose-400 font-mono">
              {compassReading.compassAngleDeg.toFixed(1)}°
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="w-4 h-4 text-purple-600" />
          <h4 className="font-bold text-slate-800 text-sm">Điều khiển Nam châm & La bàn</h4>
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Góc quay của thanh nam châm</span>
            <span className="font-mono text-purple-700">{magnetAngleDeg}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            step={5}
            value={magnetAngleDeg}
            onChange={e => setMagnetAngleDeg(Number(e.target.value))}
            className="w-full accent-purple-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Mômen từ nam châm</span>
            <span className="font-mono text-amber-700">{dipoleMoment.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={3.0}
            step={0.1}
            value={dipoleMoment}
            onChange={e => setDipoleMoment(Number(e.target.value))}
            className="w-full accent-amber-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Vị trí ngang La bàn x (m)</span>
            <span className="font-mono text-slate-700">{compassX.toFixed(2)} m</span>
          </div>
          <input
            type="range"
            min={-0.45}
            max={0.45}
            step={0.02}
            value={compassX}
            onChange={e => setCompassX(Number(e.target.value))}
            className="w-full accent-slate-700 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Vị trí dọc La bàn y (m)</span>
            <span className="font-mono text-slate-700">{compassY.toFixed(2)} m</span>
          </div>
          <input
            type="range"
            min={-0.26}
            max={0.26}
            step={0.02}
            value={compassY}
            onChange={e => setCompassY(Number(e.target.value))}
            className="w-full accent-slate-700 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT 19: STRAIGHT CURRENT-CARRYING WIRE
// ============================================================================
const StraightWireSim: React.FC = () => {
  const [currentAmps, setCurrentAmps] = useState<number>(10); // A
  const [distanceMeters, setDistanceMeters] = useState<number>(0.08); // m
  const [directionOutOfPage, setDirectionOutOfPage] = useState<boolean>(true); // true = ⊙, false = ⊗

  const res = useMemo(
    () =>
      calculateStraightWireField({
        currentAmps,
        distanceMeters,
        directionOutOfPage,
      }),
    [currentAmps, distanceMeters, directionOutOfPage]
  );

  const curveData = useMemo(() => {
    const pts = [];
    for (let rCm = 2; rCm <= 25; rCm += 1) {
      const st = calculateStraightWireField({
        currentAmps,
        distanceMeters: rCm / 100,
        directionOutOfPage,
      });
      pts.push({
        rCm,
        B: Number(st.B_microTesla.toFixed(2)),
      });
    }
    return pts;
  }, [currentAmps, directionOutOfPage]);

  const probeRadiusPx = (distanceMeters / 0.25) * 115;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
              Từ trường của dòng điện thẳng dài — B = 2×10⁻⁷ · I / r
            </span>
            <h4 className="text-sm font-semibold text-white">
              Chiều dòng điện: {directionOutOfPage ? '⊙ Đi ra vuông góc mặt phẳng' : '⊗ Đi vào vuông góc mặt phẳng'} ⇒ Đường sức từ tròn đồng tâm{' '}
              {directionOutOfPage ? 'NGƯỢC chiều kim đồng hồ' : 'CÙNG chiều kim đồng hồ'}
            </h4>
          </div>
          <button
            onClick={() => setDirectionOutOfPage(p => !p)}
            className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition cursor-pointer"
          >
            Đảo chiều dòng điện ({directionOutOfPage ? '⊙ → ⊗' : '⊗ → ⊙'})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-6 bg-slate-950 rounded-xl border border-slate-800 p-3">
            <svg viewBox="0 0 320 260" className="w-full h-56 select-none">
              {[32, 58, 86, 114].map((rPx, idx) => (
                <g key={idx} opacity={0.85 - idx * 0.14}>
                  <circle
                    cx="160"
                    cy="130"
                    r={rPx}
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="1.8"
                    strokeDasharray="6 4"
                  />
                  <polygon
                    points={
                      directionOutOfPage
                        ? `${160 - 7},${130 - rPx} ${160 + 3},${130 - rPx - 4} ${160 + 3},${130 - rPx + 4}`
                        : `${160 + 7},${130 - rPx} ${160 - 3},${130 - rPx - 4} ${160 - 3},${130 - rPx + 4}`
                    }
                    fill="#c084fc"
                  />
                </g>
              ))}

              <line
                x1="160"
                y1="130"
                x2={160 + probeRadiusPx}
                y2="130"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <circle
                cx={160 + probeRadiusPx}
                cy="130"
                r="5.5"
                fill="#10b981"
                stroke="#fff"
                strokeWidth="1.5"
              />
              <line
                x1={160 + probeRadiusPx}
                y1="130"
                x2={160 + probeRadiusPx}
                y2={directionOutOfPage ? 85 : 175}
                stroke="#10b981"
                strokeWidth="2.8"
              />
              <text
                x={160 + probeRadiusPx + 14}
                y={directionOutOfPage ? 92 : 172}
                fill="#34d399"
                fontSize="11"
                fontWeight="700"
              >
                B⃗
              </text>

              <circle cx="160" cy="130" r="14" fill="#1e293b" stroke="#f8fafc" strokeWidth="2.2" />
              {directionOutOfPage ? (
                <circle cx="160" cy="130" r="4" fill="#f43f5e" />
              ) : (
                <g>
                  <line x1="153" y1="123" x2="167" y2="137" stroke="#38bdf8" strokeWidth="2.5" />
                  <line x1="167" y1="123" x2="153" y2="137" stroke="#38bdf8" strokeWidth="2.5" />
                </g>
              )}
            </svg>
          </div>

          <div className="md:col-span-6 bg-slate-950 rounded-xl border border-slate-800 p-3">
            <h5 className="text-xs font-bold text-slate-300 mb-1">
              Đồ thị cảm ứng từ B(r) theo khoảng cách r (cm)
            </h5>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={curveData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="rCm" unit="cm" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis unit="μT" tick={{ fontSize: 10, fill: '#94a3b8' }} width={44} />
                  <Tooltip />
                  <Line type="monotone" dataKey="B" stroke="#a855f7" strokeWidth={2.5} dot={false} name="B (μT)" />
                  <ReferenceDot
                    x={Math.round(distanceMeters * 100)}
                    y={Number(res.B_microTesla.toFixed(2))}
                    r={5.5}
                    fill="#10b981"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Cường độ dòng điện (I)</div>
            <div className="text-sm font-bold text-purple-400 font-mono">{currentAmps} A</div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Khoảng cách đến dây (r)</div>
            <div className="text-sm font-bold text-amber-400 font-mono">
              {(distanceMeters * 100).toFixed(0)} cm ({distanceMeters.toFixed(2)} m)
            </div>
          </div>
          <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
            <div className="text-[11px] text-slate-400">Cảm ứng từ tại M (B)</div>
            <div className="text-sm font-bold text-emerald-400 font-mono">
              {res.B_microTesla.toFixed(2)} μT
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="w-4 h-4 text-purple-600" />
          <h4 className="font-bold text-slate-800 text-sm">Thông số Dây dẫn thẳng dài</h4>
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Cường độ dòng điện I (A)</span>
            <span className="font-mono text-purple-700">{currentAmps} A</span>
          </div>
          <input
            type="range"
            min={1}
            max={50}
            step={1}
            value={currentAmps}
            onChange={e => setCurrentAmps(Number(e.target.value))}
            className="w-full accent-purple-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Khoảng cách từ điểm khảo sát đến dây r (cm)</span>
            <span className="font-mono text-emerald-700">{(distanceMeters * 100).toFixed(0)} cm</span>
          </div>
          <input
            type="range"
            min={0.02}
            max={0.25}
            step={0.01}
            value={distanceMeters}
            onChange={e => setDistanceMeters(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EXPERIMENT 20: CIRCULAR LOOP & SOLENOID (WITH AXIAL B(x) PROFILE GRAPH)
// ============================================================================
const LoopSolenoidSim: React.FC = () => {
  const [mode, setMode] = useState<'circular_loop' | 'solenoid'>('solenoid');
  const [currentAmps, setCurrentAmps] = useState<number>(5); // A
  const [turnsN, setTurnsN] = useState<number>(200); // turns
  const [radiusMeters, setRadiusMeters] = useState<number>(0.08); // m
  const [lengthMeters, setLengthMeters] = useState<number>(0.25); // m
  const [axialX, setAxialX] = useState<number>(0); // m
  const [reverseDirection, setReverseDirection] = useState<boolean>(false);

  const res = useMemo(
    () =>
      calculateLoopOrSolenoidField({
        mode,
        currentAmps,
        turnsN,
        radiusMeters,
        lengthMeters,
        axialX,
        reverseDirection,
      }),
    [mode, currentAmps, turnsN, radiusMeters, lengthMeters, axialX, reverseDirection]
  );

  const axialProfileData = useMemo(() => {
    const pts = [];
    for (let xCm = -25; xCm <= 25; xCm += 2) {
      const st = calculateLoopOrSolenoidField({
        mode,
        currentAmps,
        turnsN,
        radiusMeters,
        lengthMeters,
        axialX: xCm / 100,
        reverseDirection,
      });
      pts.push({
        xCm,
        B: Number(st.B_axialMilliTesla.toFixed(3)),
      });
    }
    return pts;
  }, [mode, currentAmps, turnsN, radiusMeters, lengthMeters, reverseDirection]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => {
            setMode('circular_loop');
            if (turnsN > 50) setTurnsN(10);
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            mode === 'circular_loop'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <MathRenderer content="Khung dây tròn (B_tâm = 2π·10⁻⁷ · NI / R)" />
        </button>
        <button
          onClick={() => {
            setMode('solenoid');
            if (turnsN < 50) setTurnsN(200);
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            mode === 'solenoid'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <MathRenderer content="Ống dây hình trụ Solenoid (B = 4π·10⁻⁷ · (N/l) · I)" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
                {mode === 'circular_loop'
                  ? `Từ trường của khung dây tròn (${turnsN} vòng, R = ${(radiusMeters * 100).toFixed(0)} cm)`
                  : `Từ trường của ống dây hình trụ Solenoid (${turnsN} vòng, l = ${(lengthMeters * 100).toFixed(0)} cm)`}
              </span>
              <h4 className="text-sm font-semibold text-white">
                Cảm ứng từ tại tâm B₀ = {res.B_milliTesla.toFixed(3)} mT | Tại x = {(axialX * 100).toFixed(0)} cm: B(x) = {res.B_axialMilliTesla.toFixed(3)} mT
              </h4>
            </div>
            <button
              onClick={() => setReverseDirection(p => !p)}
              className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer"
            >
              Đảo chiều dòng điện I ({reverseDirection ? '←' : '→'})
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-6 bg-slate-950 rounded-xl border border-slate-800 p-3">
              <svg viewBox="0 0 360 240" className="w-full h-52 select-none">
                {/* Field Lines */}
                {mode === 'solenoid' ? (
                  [-34, -17, 0, 17, 34].map((dy, idx) => (
                    <g key={idx}>
                      <line
                        x1="45"
                        y1={120 + dy}
                        x2="315"
                        y2={120 + dy}
                        stroke="#38bdf8"
                        strokeWidth={idx === 2 ? '2.8' : '1.6'}
                      />
                      <polygon
                        points={
                          !reverseDirection
                            ? `320,${120 + dy} 308,${115 + dy} 308,${125 + dy}`
                            : `40,${120 + dy} 52,${115 + dy} 52,${125 + dy}`
                        }
                        fill="#38bdf8"
                      />
                    </g>
                  ))
                ) : (
                  <>
                    {/* Central straight axis line + curved dipole-like arcs for circular loop */}
                    <line x1="45" y1="120" x2="315" y2="120" stroke="#38bdf8" strokeWidth="2.8" />
                    <path d="M 65 95 Q 180 112 295 95" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
                    <path d="M 65 145 Q 180 128 295 145" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
                    <path d="M 95 65 Q 180 104 265 65" fill="none" stroke="#38bdf8" strokeWidth="1.4" />
                    <path d="M 95 175 Q 180 136 265 175" fill="none" stroke="#38bdf8" strokeWidth="1.4" />
                  </>
                )}

                {mode === 'solenoid' ? (
                  <g>
                    {Array.from({ length: 8 }, (_, idx) => {
                      const wx = 85 + idx * 27;
                      return (
                        <ellipse
                          key={idx}
                          cx={wx}
                          cy="120"
                          rx="10"
                          ry="56"
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="2.6"
                        />
                      );
                    })}
                  </g>
                ) : (
                  <ellipse
                    cx="180"
                    cy="120"
                    rx="22"
                    ry="72"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="4.5"
                  />
                )}

                {/* Axial Probe Point at x */}
                <circle
                  cx={180 + (axialX / 0.25) * 125}
                  cy="120"
                  r="5.5"
                  fill="#10b981"
                  stroke="#fff"
                  strokeWidth="1.5"
                />

                <text
                  x={!reverseDirection ? 332 : 28}
                  y="124"
                  fill="#ef4444"
                  fontSize="12"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  N
                </text>
                <text
                  x={!reverseDirection ? 28 : 332}
                  y="124"
                  fill="#3b82f6"
                  fontSize="12"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  S
                </text>
              </svg>
            </div>

            {/* Axial Magnetic Field Profile B(x) */}
            <div className="md:col-span-6 bg-slate-950 rounded-xl border border-slate-800 p-3">
              <h5 className="text-xs font-bold text-slate-300 mb-1">
                Phân bố cảm ứng từ dọc trục B(x) [mT]
              </h5>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={axialProfileData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="xCm" unit="cm" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis unit="mT" tick={{ fontSize: 10, fill: '#94a3b8' }} width={46} />
                    <Tooltip />
                    <Line type="monotone" dataKey="B" stroke="#38bdf8" strokeWidth={2.5} dot={false} name="B(x) (mT)" />
                    <ReferenceDot
                      x={Math.round((axialX * 100) / 2) * 2}
                      y={Number(res.B_axialMilliTesla.toFixed(3))}
                      r={5.5}
                      fill="#10b981"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Dòng điện (I)</div>
              <div className="text-sm font-bold text-amber-400 font-mono">{currentAmps} A</div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">Số vòng dây (N)</div>
              <div className="text-sm font-bold text-white font-mono">{turnsN} vòng</div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">
                {mode === 'solenoid' ? 'Mật độ vòng (n = N/l)' : 'Bán kính khung (R)'}
              </div>
              <div className="text-sm font-bold text-purple-400 font-mono">
                {mode === 'solenoid'
                  ? `${res.turnsPerMeter.toFixed(0)} vòng/m`
                  : `${(radiusMeters * 100).toFixed(1)} cm`}
              </div>
            </div>
            <div className="bg-slate-800/90 rounded-xl p-2.5 border border-slate-700">
              <div className="text-[11px] text-slate-400">B lý thuyết tại tâm</div>
              <div className="text-sm font-bold text-sky-400 font-mono">
                {res.B_milliTesla.toFixed(3)} mT
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Sliders className="w-4 h-4 text-purple-600" />
            <h4 className="font-bold text-slate-800 text-sm">Thông số Khung dây / Ống dây</h4>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Cường độ dòng điện I (A)</span>
              <span className="font-mono text-amber-700">{currentAmps} A</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={25}
              step={0.5}
              value={currentAmps}
              onChange={e => setCurrentAmps(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Tổng số vòng dây N (vòng)</span>
              <span className="font-mono text-purple-700">{turnsN} vòng</span>
            </div>
            <input
              type="range"
              min={1}
              max={1000}
              step={10}
              value={turnsN}
              onChange={e => setTurnsN(Number(e.target.value))}
              className="w-full accent-purple-600 cursor-pointer"
            />
          </div>

          {mode === 'circular_loop' ? (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Bán kính khung dây tròn R (cm)</span>
                <span className="font-mono text-sky-700">{(radiusMeters * 100).toFixed(0)} cm</span>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.3}
                step={0.01}
                value={radiusMeters}
                onChange={e => setRadiusMeters(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>
          ) : (
            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>Chiều dài ống dây hình trụ l (cm)</span>
                <span className="font-mono text-sky-700">{(lengthMeters * 100).toFixed(0)} cm</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1.0}
                step={0.05}
                value={lengthMeters}
                onChange={e => setLengthMeters(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>
          )}

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Vị trí điểm đo dọc trục x (cm)</span>
              <span className="font-mono text-emerald-700">{(axialX * 100).toFixed(0)} cm</span>
            </div>
            <input
              type="range"
              min={-0.24}
              max={0.24}
              step={0.02}
              value={axialX}
              onChange={e => setAxialX(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export const MagnetismSimulations: React.FC<MagnetismSimProps> = ({ experimentId }) => {
  switch (experimentId) {
    case 'exp_18_bar_magnet':
      return <BarMagnetSim />;
    case 'exp_19_straight_wire_field':
      return <StraightWireSim />;
    case 'exp_20_loop_solenoid_field':
      return <LoopSolenoidSim />;
    default:
      return <BarMagnetSim />;
  }
};
