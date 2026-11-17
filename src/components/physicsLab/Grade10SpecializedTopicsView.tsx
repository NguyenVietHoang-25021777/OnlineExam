import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Sun,
  Leaf,
  Sliders,
  HelpCircle,
  Wrench,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  SpecializedTopicMeta,
  PhysicsExperimentId,
  PHYSICS_EXPERIMENTS,
  TEXTBOOK_SERIES_LIST,
} from './physicsCatalog';
import {
  calculateCelestialMeridianAndSky,
  calculateGreenhouseRadiativeForcing,
  EARTH_AND_SKY_GEOGRAPHIC_PRESETS,
} from './physicsEngine';
import { enhanceMathTree } from '../common/MathRenderer';

interface Grade10SpecializedTopicsViewProps {
  topic: SpecializedTopicMeta;
  onBack: () => void;
  onOpenExperiment: (experimentId: PhysicsExperimentId) => void;
}

// ============================================================================
// TOPIC 10.1: PHYSICS IN SELECTED CAREERS (VẬT LÍ TRONG MỘT SỐ NGÀNH NGHỀ)
// ============================================================================
const PhysicsCareersModule: React.FC<{
  onOpenExperiment: (experimentId: PhysicsExperimentId) => void;
}> = ({ onOpenExperiment }) => {
  const [selectedCareer, setSelectedCareer] = useState<
    'automotive_safety' | 'civil_bridge' | 'aerospace_radar' | 'medical_semiconductor'
  >('automotive_safety');

  // 1. Automotive Braking & Crash Impulse Parameters
  const [vehicleSpeedKmh, setVehicleSpeedKmh] = useState<number>(72);
  const [vehicleMassKg, setVehicleMassKg] = useState<number>(1500);
  const [roadMu, setRoadMu] = useState<number>(0.7);
  const [crumpleTimeSec, setCrumpleTimeSec] = useState<number>(0.15);

  // 2. Civil & Structural Crane / Steel Cable Parameters
  const [craneLoadKN, setCraneLoadKN] = useState<number>(40); // kN
  const [craneLoadArmM, setCraneLoadArmM] = useState<number>(15); // m
  const [counterweightArmM, setCounterweightArmM] = useState<number>(6); // m
  const [cableAreaCm2, setCableAreaCm2] = useState<number>(10); // cm²

  // 3. Aerospace Satellite Orbital Parameters
  const [orbitAltitudeKm, setOrbitAltitudeKm] = useState<number>(500); // km above Earth
  const [satelliteMassKg, setSatelliteMassKg] = useState<number>(600);

  // 4. Medical Diagnostic Ultrasound & Metrology Parameters
  const [ultrasoundFreqMHz, setUltrasoundFreqMHz] = useState<number>(5.0); // MHz
  const [echoTimeMicroSec, setEchoTimeMicroSec] = useState<number>(80); // μs

  const [selectedQuizAnswer, setSelectedQuizAnswer] = useState<number | null>(null);

  const handleResetCareerParams = () => {
    setVehicleSpeedKmh(72);
    setVehicleMassKg(1500);
    setRoadMu(0.7);
    setCrumpleTimeSec(0.15);
    setCraneLoadKN(40);
    setCraneLoadArmM(15);
    setCounterweightArmM(6);
    setCableAreaCm2(10);
    setOrbitAltitudeKm(500);
    setSatelliteMassKg(600);
    setUltrasoundFreqMHz(5.0);
    setEchoTimeMicroSec(80);
  };

  const calc = useMemo(() => {
    // 1. Automotive
    const vMps = vehicleSpeedKmh / 3.6;
    const g = 9.8;
    const decel = roadMu * g;
    const brakingDist = (vMps * vMps) / (2 * Math.max(0.1, decel));
    const kineticEnergyKJ = (0.5 * vehicleMassKg * vMps * vMps) / 1000;
    const momentumNs = vehicleMassKg * vMps;
    const impactForceKN = momentumNs / Math.max(0.02, crumpleTimeSec) / 1000;
    const rigidImpactForceKN = momentumNs / 0.03 / 1000;

    // 2. Civil Engineering (Torque M = F*d & Tensile Stress σ = F/A)
    const loadTorqueKNm = craneLoadKN * craneLoadArmM;
    const requiredCounterweightKN = loadTorqueKNm / Math.max(1, counterweightArmM);
    const cableStressMPa = (craneLoadKN * 1000) / (cableAreaCm2 * 1e-4) / 1e6; // MPa
    const steelElasticStrainPermille = (cableStressMPa / 200000) * 1000; // E_steel = 200 GPa = 200,000 MPa

    // 3. Aerospace Orbital Mechanics (v = sqrt(GM / (R_E + h)), GM = 3.986e14 m³/s², R_E = 6371 km)
    const rOrbitM = (6371 + orbitAltitudeKm) * 1000;
    const gmEarth = 3.986004418e14;
    const orbitalSpeedKms = Math.sqrt(gmEarth / rOrbitM) / 1000;
    const centripetalAccelMs2 = gmEarth / (rOrbitM * rOrbitM);
    const centripetalForceN = satelliteMassKg * centripetalAccelMs2;
    const orbitalPeriodMin = (2 * Math.PI * rOrbitM) / (orbitalSpeedKms * 1000) / 60;

    // 4. Medical Physics Ultrasound (v_tissue = 1540 m/s, λ = v/f, depth d = v * Δt / 2)
    const soundSpeedTissue = 1540; // m/s
    const wavelengthMm = (soundSpeedTissue / (ultrasoundFreqMHz * 1e6)) * 1000;
    const tissueDepthCm = ((soundSpeedTissue * (echoTimeMicroSec * 1e-6)) / 2) * 100;

    return {
      vMps,
      decel,
      brakingDist,
      kineticEnergyKJ,
      momentumNs,
      impactForceKN,
      rigidImpactForceKN,
      loadTorqueKNm,
      requiredCounterweightKN,
      cableStressMPa,
      steelElasticStrainPermille,
      orbitalSpeedKms,
      centripetalAccelMs2,
      centripetalForceN,
      orbitalPeriodMin,
      wavelengthMm,
      tissueDepthCm,
    };
  }, [
    vehicleSpeedKmh,
    vehicleMassKg,
    roadMu,
    crumpleTimeSec,
    craneLoadKN,
    craneLoadArmM,
    counterweightArmM,
    cableAreaCm2,
    orbitAltitudeKm,
    satelliteMassKg,
    ultrasoundFreqMHz,
    echoTimeMicroSec,
  ]);

  const careerComparisonData = useMemo(() => {
    return [36, 54, 72, 90, 108].map(kmh => {
      const v = kmh / 3.6;
      const sBrake = (v * v) / (2 * roadMu * 9.8);
      const ek = (0.5 * vehicleMassKg * v * v) / 1000;
      return {
        speedLabel: `${kmh} km/h`,
        brakingDistanceM: Number(sBrake.toFixed(1)),
        kineticEnergyKJ: Number(ek.toFixed(1)),
      };
    });
  }, [roadMu, vehicleMassKg]);

  const careerDomains = [
    {
      id: 'automotive_safety' as const,
      title: '1. Kỹ thuật Cơ khí & Ô tô an toàn',
      strands: 'Động học, Động lực học Newton, Công - Năng lượng & Động lượng',
      summary:
        'Tính toán quãng đường phanh s = v₀²/(2μg), thiết kế vùng hấp thụ xung lực (crumple zone) và túi khí kéo dài Δt để giảm lực va chạm F_tb = Δp/Δt.',
      linkedExp: 'exp_planned_g10_momentum_impulse_collisions' as PhysicsExperimentId,
    },
    {
      id: 'civil_bridge' as const,
      title: '2. Kỹ thuật Xây dựng Cầu đường & Kết cấu',
      strands: 'Tổng hợp lực, Moment lực, Cân bằng vật rắn & Định luật Hooke',
      summary:
        'Cân bằng moment cần trục tháp (M_tải = M_đối_trọng), kiểm soát ứng suất kéo cáp thép σ = F/S và biến dạng đàn hồi theo Định luật Hooke.',
      linkedExp: 'exp_planned_g10_forces_equilibrium_moments' as PhysicsExperimentId,
    },
    {
      id: 'aerospace_radar' as const,
      title: '3. Kỹ thuật Hàng không & Vũ trụ',
      strands: 'Chuyển động ném, Chuyển động tròn đều & Lực hướng tâm',
      summary:
        'Tính vận tốc vũ trụ cấp I v = √(GM/(R+h)), gia tốc hướng tâm a_ht = v²/r và chu kỳ quỹ đạo vệ tinh viễn thám quanh Trái Đất.',
      linkedExp: 'exp_planned_g10_circular_motion_centripetal' as PhysicsExperimentId,
    },
    {
      id: 'medical_semiconductor' as const,
      title: '4. Vật lý Y sinh (Siêu âm) & Đo lường Bán dẫn',
      strands: 'Đo lường chuẩn xác, Sóng siêu âm λ = v/f & Định vị xung phản xạ',
      summary:
        'Tính bước sóng phân giải siêu âm chẩn đoán λ = v/f (v = 1540 m/s trong mô mềm), định vị độ sâu tổn thương d = v·Δt/2 và kiểm soát sai số đo lường.',
      linkedExp: 'exp_planned_g10_measurement_uncertainty' as PhysicsExperimentId,
    },
  ];

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Career Domain Explorer Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {careerDomains.map(dom => {
          const isActive = selectedCareer === dom.id;
          return (
            <div
              key={dom.id}
              onClick={() => setSelectedCareer(dom.id)}
              className={`rounded-2xl p-4 border transition cursor-pointer flex flex-col justify-between ${
                isActive
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-white text-slate-800 border-slate-200 hover:border-sky-400'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Wrench className={`w-4 h-4 ${isActive ? 'text-sky-400' : 'text-sky-600'}`} />
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-sky-500/20 text-sky-400">
                    {isActive ? 'Đang mô phỏng' : 'Chọn ngành'}
                  </span>
                </div>
                <h4 className="text-sm font-extrabold">{dom.title}</h4>
                <div className={`text-[11px] font-semibold ${isActive ? 'text-sky-300' : 'text-sky-700'}`}>
                  Mạch Vật lý 10: {dom.strands}
                </div>
                <p className={`text-xs leading-relaxed ${isActive ? 'text-slate-300' : 'text-slate-600'}`}>
                  {dom.summary}
                </p>
              </div>
              <button
                onClick={e => {
                  e.stopPropagation();
                  onOpenExperiment(dom.linkedExp);
                }}
                className="mt-3 w-full py-1.5 px-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Mở thí nghiệm cốt lõi liên kết</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Interactive Engineering Simulator (Switches dynamically by selectedCareer) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                Bàn tính Kỹ thuật Tương tác • {careerDomains.find(c => c.id === selectedCareer)?.title}
              </span>
              <h4 className="text-base font-extrabold mt-0.5">
                {selectedCareer === 'automotive_safety' &&
                  'Ứng dụng Xung lượng (F·Δt = Δp) & Định lý Động năng (-F_ms·s = -½mv₀²)'}
                {selectedCareer === 'civil_bridge' &&
                  'Cân bằng Moment Cần trục tháp (∑M = 0) & Ứng suất Đàn hồi Cáp thép (σ = F/S)'}
                {selectedCareer === 'aerospace_radar' &&
                  'Quỹ đạo Tròn Vệ tinh Viễn thám (v = √(GM/r)) & Gia tốc Hướng tâm (a_ht = v²/r)'}
                {selectedCareer === 'medical_semiconductor' &&
                  'Siêu âm Chẩn đoán Y khoa (λ = v/f, d = v·Δt/2) & Độ phân giải Đo lường'}
              </h4>
            </div>
            <button
              onClick={handleResetCareerParams}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
              title="Đặt lại thông số kỹ thuật chuẩn"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {selectedCareer === 'automotive_safety' && (
            <>
              <div className="bg-slate-950 rounded-xl p-4 border border-slate-800">
                <svg viewBox="0 0 650 175" className="w-full h-auto">
                  <line x1="30" y1="135" x2="620" y2="135" stroke="#475569" strokeWidth="3" />
                  <rect
                    x="70"
                    y="118"
                    width={Math.min(460, calc.brakingDist * 5.5)}
                    height="10"
                    rx="4"
                    fill="#f59e0b"
                  />
                  <text x="70" y="156" fill="#fbbf24" fontSize="11" fontWeight="700">
                    Quãng đường phanh tối thiểu s_phanh = {calc.brakingDist.toFixed(1)} m (μ = {roadMu})
                  </text>
                  <rect
                    x="55"
                    y="78"
                    width="82"
                    height="36"
                    rx="8"
                    fill="#0284c7"
                    stroke="#e0f2fe"
                    strokeWidth="2"
                  />
                  <text x="96" y="100" fill="#ffffff" fontSize="11" fontWeight="700" textAnchor="middle">
                    {vehicleSpeedKmh} km/h
                  </text>
                  <text x="55" y="45" fill="#38bdf8" fontSize="11" fontFamily="monospace">
                    • Động năng cần tiêu tán W_đ = {calc.kineticEnergyKJ.toFixed(1)} kJ
                  </text>
                  <text x="55" y="64" fill="#34d399" fontSize="11" fontFamily="monospace">
                    • Lực va chạm có túi khí/vùng đệm (Δt={crumpleTimeSec}s): F_tb = {calc.impactForceKN.toFixed(1)} kN (Giảm từ {calc.rigidImpactForceKN.toFixed(0)} kN!)
                  </text>
                </svg>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Vận tốc hành trình v₀:</span>
                    <span className="font-mono text-sky-400">
                      {vehicleSpeedKmh} km/h ({calc.vMps.toFixed(1)} m/s)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={36}
                    max={126}
                    step={9}
                    value={vehicleSpeedKmh}
                    onChange={e => setVehicleSpeedKmh(Number(e.target.value))}
                    className="w-full accent-sky-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Hệ số bám mặt đường μ:</span>
                    <span className="font-mono text-amber-400">{roadMu.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={0.9}
                    step={0.05}
                    value={roadMu}
                    onChange={e => setRoadMu(parseFloat(e.target.value))}
                    className="w-full accent-amber-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Khối lượng xe m (kg):</span>
                    <span className="font-mono">{vehicleMassKg} kg</span>
                  </div>
                  <input
                    type="range"
                    min={1000}
                    max={3000}
                    step={100}
                    value={vehicleMassKg}
                    onChange={e => setVehicleMassKg(Number(e.target.value))}
                    className="w-full accent-sky-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Thời gian biến dạng vùng đệm Δt:</span>
                    <span className="font-mono text-emerald-400">{crumpleTimeSec.toFixed(2)} s</span>
                  </div>
                  <input
                    type="range"
                    min={0.03}
                    max={0.3}
                    step={0.01}
                    value={crumpleTimeSec}
                    onChange={e => setCrumpleTimeSec(parseFloat(e.target.value))}
                    className="w-full accent-emerald-500 mt-1"
                  />
                </div>
              </div>
            </>
          )}

          {selectedCareer === 'civil_bridge' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-amber-400 uppercase">Moment tải cần trục</div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    M_tải = {calc.loadTorqueKNm.toFixed(0)} kN·m
                  </div>
                  <div className="text-[11px] text-slate-400">F_tải · d₁ = {craneLoadKN} kN × {craneLoadArmM} m</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase">Đối trọng cân bằng</div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    P_đt = {calc.requiredCounterweightKN.toFixed(1)} kN
                  </div>
                  <div className="text-[11px] text-slate-400">Tại cánh tay đòn d₂ = {counterweightArmM} m</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-sky-400 uppercase">Ứng suất cáp thép σ</div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    {calc.cableStressMPa.toFixed(1)} MPa
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Biến dạng tỉ đối ε = {calc.steelElasticStrainPermille.toFixed(3)} ‰
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Trọng lượng kiện hàng F_tải (kN):</span>
                    <span className="font-mono text-amber-400">{craneLoadKN} kN</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={craneLoadKN}
                    onChange={e => setCraneLoadKN(Number(e.target.value))}
                    className="w-full accent-amber-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Tầm với cần trục d₁ (m):</span>
                    <span className="font-mono text-sky-400">{craneLoadArmM} m</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={1}
                    value={craneLoadArmM}
                    onChange={e => setCraneLoadArmM(Number(e.target.value))}
                    className="w-full accent-sky-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Cánh tay đòn đối trọng d₂ (m):</span>
                    <span className="font-mono text-emerald-400">{counterweightArmM} m</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={12}
                    step={1}
                    value={counterweightArmM}
                    onChange={e => setCounterweightArmM(Number(e.target.value))}
                    className="w-full accent-emerald-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Tiết diện cáp treo S (cm²):</span>
                    <span className="font-mono">{cableAreaCm2} cm²</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={25}
                    step={1}
                    value={cableAreaCm2}
                    onChange={e => setCableAreaCm2(Number(e.target.value))}
                    className="w-full accent-sky-500 mt-1"
                  />
                </div>
              </div>
            </>
          )}

          {selectedCareer === 'aerospace_radar' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-sky-400 uppercase">Vận tốc quỹ đạo tròn v</div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    {calc.orbitalSpeedKms.toFixed(2)} km/s
                  </div>
                  <div className="text-[11px] text-slate-400">v = √(GM / (R_⊕ + h))</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-amber-400 uppercase">Gia tốc & Lực hướng tâm</div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    a_ht = {calc.centripetalAccelMs2.toFixed(2)} m/s²
                  </div>
                  <div className="text-[11px] text-slate-400">F_ht = {calc.centripetalForceN.toFixed(0)} N</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase">Chu kỳ vệ tinh T</div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    {calc.orbitalPeriodMin.toFixed(1)} phút
                  </div>
                  <div className="text-[11px] text-slate-400">T = 2π(R_⊕ + h) / v</div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Độ cao quỹ đạo vệ tinh h (km):</span>
                    <span className="font-mono text-sky-400">{orbitAltitudeKm} km</span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={35786}
                    step={200}
                    value={orbitAltitudeKm}
                    onChange={e => setOrbitAltitudeKm(Number(e.target.value))}
                    className="w-full accent-sky-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Khối lượng vệ tinh m (kg):</span>
                    <span className="font-mono text-emerald-400">{satelliteMassKg} kg</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={2000}
                    step={50}
                    value={satelliteMassKg}
                    onChange={e => setSatelliteMassKg(Number(e.target.value))}
                    className="w-full accent-emerald-500 mt-1"
                  />
                </div>
              </div>
            </>
          )}

          {selectedCareer === 'medical_semiconductor' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-sky-400 uppercase">
                    Bước sóng phân giải Siêu âm λ = v / f
                  </div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    λ = {calc.wavelengthMm.toFixed(3)} mm
                  </div>
                  <div className="text-[11px] text-slate-400">
                    v_mô = 1540 m/s • Tần số đầu dò f = {ultrasoundFreqMHz.toFixed(1)} MHz
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase">
                    Độ sâu mặt phản xạ d = v · Δt / 2
                  </div>
                  <div className="text-lg font-mono font-extrabold mt-0.5">
                    d = {calc.tissueDepthCm.toFixed(2)} cm
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Thời gian thu xung vọng khứ hồi Δt = {echoTimeMicroSec} μs
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Tần số sóng siêu âm f (MHz):</span>
                    <span className="font-mono text-sky-400">{ultrasoundFreqMHz.toFixed(1)} MHz</span>
                  </div>
                  <input
                    type="range"
                    min={2.0}
                    max={15.0}
                    step={0.5}
                    value={ultrasoundFreqMHz}
                    onChange={e => setUltrasoundFreqMHz(parseFloat(e.target.value))}
                    className="w-full accent-sky-500 mt-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between font-bold text-slate-300">
                    <span>Thời gian vọng âm khứ hồi Δt (μs):</span>
                    <span className="font-mono text-emerald-400">{echoTimeMicroSec} μs</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={200}
                    step={5}
                    value={echoTimeMicroSec}
                    onChange={e => setEchoTimeMicroSec(Number(e.target.value))}
                    className="w-full accent-emerald-500 mt-1"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Chart & Comprehension Check */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
            Đồ thị Quãng đường phanh s (m) và Động năng W_đ (kJ) tăng bậc hai theo vận tốc
          </h4>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={careerComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="speedLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="brakingDistanceM" name="Quãng đường phanh (m)" fill="#f59e0b" />
                <Bar dataKey="kineticEnergyKJ" name="Động năng (kJ)" fill="#0284c7" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-sky-600" />
              <span>Câu hỏi vận dụng nghề nghiệp kỹ thuật:</span>
            </div>
            <p className="text-slate-700">
              Vì sao kỹ sư ô tô thiết kế đầu xe có vùng biến dạng hấp thụ xung lực (crumple zone) thay vì làm khung đầu xe cứng tuyệt đối?
            </p>
            {[
              'Để kéo dài thời gian va chạm Δt, từ đó giảm mạnh lực xung kích F_tb = Δp/Δt tác dụng lên hành khách.',
              'Để tăng động lượng Δp của xe khi va chạm.',
              'Để tăng gia tốc dừng xe lên cực đại.',
            ].map((opt, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedQuizAnswer(idx)}
                className={`w-full text-left px-3 py-2 rounded-lg border transition cursor-pointer ${
                  selectedQuizAnswer === idx
                    ? idx === 0
                      ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                      : 'bg-rose-600 text-white border-rose-600 font-bold'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// TOPIC 10.2: EARTH AND SKY (TRÁI ĐẤT VÀ BẦU TRỜI)
// ============================================================================
const EarthAndSkyModule: React.FC = () => {
  const [axialTiltDeg, setAxialTiltDeg] = useState<number>(23.44);
  const [observerLatitudeDeg, setObserverLatitudeDeg] = useState<number>(21.0); // Hanoi ~21°N
  const [orbitalMonth, setOrbitalMonth] = useState<number>(6); // 3=Equinox, 6=Summer Solstice, 9=Autumn, 12=Winter
  const [moonOrbitAngleDeg, setMoonOrbitAngleDeg] = useState<number>(180); // 0=New Moon (Solar Eclipse), 180=Full Moon

  const handleResetAstro = () => {
    setAxialTiltDeg(23.44);
    setObserverLatitudeDeg(21.0);
    setOrbitalMonth(6);
    setMoonOrbitAngleDeg(180);
  };

  const astroCalc = useMemo(() => {
    const res = calculateCelestialMeridianAndSky({
      observerLatitudeDeg,
      axialTiltDeg,
      orbitalMonth,
      moonOrbitAngleDeg,
    });
    return {
      ...res,
      solarDeclinationDeg: res.declinationDeg,
    };
  }, [axialTiltDeg, observerLatitudeDeg, orbitalMonth, moonOrbitAngleDeg]);

  const seasonalChartData = useMemo(() => {
    return Array.from({ length: 12 }).map((_, idx) => {
      const m = idx + 1;
      const mRes = calculateCelestialMeridianAndSky({
        observerLatitudeDeg,
        axialTiltDeg,
        orbitalMonth: m,
      });
      return {
        month: `T${m}`,
        noonAltitude: Number(mRes.noonAltitudeDeg.toFixed(1)),
        dayHours: Number(mRes.dayLengthHours.toFixed(2)),
      };
    });
  }, [axialTiltDeg, observerLatitudeDeg]);

  const moonRad = (moonOrbitAngleDeg * Math.PI) / 180;
  const earthX = 360;
  const earthY = 115;
  const moonX = earthX - 95 * Math.cos(moonRad);
  const moonY = earthY - 68 * Math.sin(moonRad);

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Sun-Earth-Moon & Axial Tilt Canvas */}
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 shadow-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Chuyên đề 10.2 • Mô hình Thiên cầu, Độ nghiêng trục Trái Đất & Pha Mặt Trăng
              </span>
              <h4 className="text-sm font-semibold text-white">
                Vĩ độ φ = {astroCalc.formattedLatitude} •{' '}
                {astroCalc.isPolarisVisible && astroCalc.polarisApproxAltitudeDeg !== null
                  ? `Độ cao Sao Bắc Cực (xấp xỉ) h_Polaris ≈ ${astroCalc.polarisApproxAltitudeDeg.toFixed(1)}°`
                  : 'Sao Bắc Cực khuất dưới chân trời (Nam bán cầu)'}{' '}
                • Độ cao qua kinh tuyến trên h_max = 90° - |φ - δ| = {astroCalc.noonAltitudeDeg.toFixed(1)}°
              </h4>
            </div>
            <div className="flex items-center gap-1.5">
              {[
                { label: 'Xuân phân (T3)', m: 3 },
                { label: 'Hạ chí (T6)', m: 6 },
                { label: 'Thu phân (T9)', m: 9 },
                { label: 'Đông chí (T12)', m: 12 },
              ].map(btn => (
                <button
                  key={btn.m}
                  onClick={() => setOrbitalMonth(btn.m)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    orbitalMonth === btn.m
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
              <button
                onClick={handleResetAstro}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Đặt lại thông số thiên văn chuẩn"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl border border-slate-800 p-4">
            <svg viewBox="0 0 700 230" className="w-full h-auto">
              {/* Sun on the Left */}
              <circle cx="85" cy="115" r="38" fill="#f59e0b" />
              <text x="85" y="172" fill="#fcd34d" fontSize="11" fontWeight="700" textAnchor="middle">
                MẶT TRỜI
              </text>
              {/* Parallel sunlight rays */}
              {[-25, 0, 25].map(dy => (
                <line
                  key={dy}
                  x1="135"
                  y1={115 + dy}
                  x2="255"
                  y2={115 + dy}
                  stroke="#fbbf24"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
              ))}

              {/* Moon Orbit around Earth */}
              <ellipse
                cx={earthX}
                cy={earthY}
                rx="95"
                ry="68"
                fill="none"
                stroke="#334155"
                strokeDasharray="4 4"
              />

              {/* Earth with Axial Tilt */}
              <g transform={`rotate(${-axialTiltDeg}, ${earthX}, ${earthY})`}>
                <line
                  x1={earthX}
                  y1={earthY - 46}
                  x2={earthX}
                  y2={earthY + 46}
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                />
                <text x={earthX} y={earthY - 52} fill="#38bdf8" fontSize="9" fontWeight="700" textAnchor="middle">
                  Bắc Thiên Cực (Polaris)
                </text>
                <circle cx={earthX} cy={earthY} r="28" fill="#0284c7" stroke="#e0f2fe" strokeWidth="2" />
                {/* Equator */}
                <line
                  x1={earthX - 28}
                  y1={earthY}
                  x2={earthX + 28}
                  y2={earthY}
                  stroke="#fde047"
                  strokeDasharray="3 2"
                />
              </g>

              {/* Moon */}
              <circle cx={moonX} cy={moonY} r="11" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1.5" />
              <text x={moonX} y={moonY - 15} fill="#e2e8f0" fontSize="10" fontWeight="700" textAnchor="middle">
                Mặt Trăng ({astroCalc.illuminatedFractionPercent.toFixed(0)}%)
              </text>

              {/* Right Educational Note */}
              <rect x="485" y="18" width="198" height="192" rx="10" fill="#0f172a" stroke="#334155" />
              <text x="498" y="38" fill="#38bdf8" fontSize="10" fontWeight="700">
                THÔNG SỐ THIÊN CẦU & THỜI GIAN
              </text>
              <text x="498" y="58" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
                • Độ nghiêng trục ε: {axialTiltDeg.toFixed(2)}°
              </text>
              <text x="498" y="78" fill="#e2e8f0" fontSize="10" fontFamily="monospace">
                • Xích vĩ Mặt Trời δ: {astroCalc.solarDeclinationDeg.toFixed(2)}°
              </text>
              <text x="498" y="98" fill="#38bdf8" fontSize="10" fontFamily="monospace" fontWeight="700">
                • Sao Bắc Cực (xấp xỉ):{' '}
                {astroCalc.polarisApproxAltitudeDeg !== null
                  ? `${astroCalc.polarisApproxAltitudeDeg.toFixed(1)}°`
                  : 'Khuất (<0°)'}
              </text>
              <text x="498" y="118" fill="#fbbf24" fontSize="10" fontFamily="monospace" fontWeight="700">
                • Độ cao trưa h_max: {astroCalc.noonAltitudeDeg.toFixed(2)}°
              </text>
              <text x="498" y="138" fill="#34d399" fontSize="10" fontFamily="monospace" fontWeight="700">
                • Độ dài ban ngày: {astroCalc.dayLengthHours.toFixed(2)} h
              </text>
              <text x="498" y="158" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                • Diện tích sáng MT: {astroCalc.illuminatedFractionPercent.toFixed(0)}%
              </text>
              <text x="498" y="180" fill="#94a3b8" fontSize="9">
                * Quy ước: h_max = 90° - |φ - δ|
              </text>
              <text x="498" y="193" fill="#94a3b8" fontSize="9">
                (Đúng tổng quát cho Bắc & Nam bán cầu).
              </text>
            </svg>
          </div>

          <div className="p-3 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-amber-300">Công thức qua kinh tuyến trên tổng quát:</strong>{' '}
              <span className="font-mono text-white">
                h_max = 90° - |φ - δ| = 90° - |{observerLatitudeDeg.toFixed(1)}° - ({astroCalc.solarDeclinationDeg.toFixed(2)}°)| = {astroCalc.noonAltitudeDeg.toFixed(2)}°
              </span>{' '}
              ({astroCalc.meridianBearing === 'zenith' ? 'Tại thiên đỉnh' : astroCalc.meridianBearing === 'south_of_zenith' ? 'Lệch về phía Nam thiên đỉnh' : 'Lệch về phía Bắc thiên đỉnh'})
            </span>
            <span className="font-semibold text-sky-300">{astroCalc.tideRegimeVi}</span>
          </div>

          <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-700/60 text-[11px] text-amber-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Giới hạn của mô hình thủy triều đơn giản:</strong> Chỉ số Triều cường / Triều kém ở trên chỉ xét sự thẳng hàng hình học (syzygy) của Mặt Trời – Trái Đất – Mặt Trăng theo góc pha synodic. Mô hình thủy triều thực tế tại bờ biển (nhật triều hay bán nhật triều, độ trễ pha và biên độ thực) không thể suy ra chỉ từ pha Mặt Trăng mà còn phụ thuộc vào sự tự quay của Trái Đất, xích vĩ Mặt Trăng – Mặt Trời và địa hình thềm lục địa từng vùng biển.
            </span>
          </div>
        </div>

        {/* Right: Controls */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-600" />
              <h4 className="text-sm font-bold text-slate-900">Điều chỉnh thông số Thiên văn</h4>
            </div>
            <button
              onClick={handleResetAstro}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              title="Đặt lại mặc định"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Vĩ độ địa lý φ (+N Bắc / -S Nam bán cầu):</span>
              <span className="font-mono text-sky-700">{astroCalc.formattedLatitude}</span>
            </div>
            <input
              type="range"
              min={-66.5}
              max={66.5}
              step={0.5}
              value={observerLatitudeDeg}
              onChange={e => setObserverLatitudeDeg(parseFloat(e.target.value))}
              className="w-full accent-sky-600"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {EARTH_AND_SKY_GEOGRAPHIC_PRESETS.map(preset => (
                <button
                  key={preset.id}
                  onClick={() => setObserverLatitudeDeg(preset.latitudeDeg)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer transition ${
                    Math.abs(observerLatitudeDeg - preset.latitudeDeg) < 1e-4
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {preset.buttonLabel}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Độ nghiêng trục Trái Đất ε:</span>
              <span className="font-mono text-amber-700">{axialTiltDeg.toFixed(2)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              step={0.5}
              value={axialTiltDeg}
              onChange={e => setAxialTiltDeg(parseFloat(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Tháng trên quỹ đạo quanh Mặt Trời:</span>
              <span className="font-mono">Tháng {orbitalMonth}</span>
            </div>
            <input
              type="range"
              min={1}
              max={12}
              step={1}
              value={orbitalMonth}
              onChange={e => setOrbitalMonth(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Vị trí góc Mặt Trăng (0° Sóc → 180° Vọng):</span>
              <span className="font-mono">{moonOrbitAngleDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              step={15}
              value={moonOrbitAngleDeg}
              onChange={e => setMoonOrbitAngleDeg(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-[11px] text-slate-700">
            <div className="font-bold text-slate-900">
              Xấp xỉ độ cao Sao Bắc Cực (Polaris Approximation):
            </div>
            <p>
              Ở Bắc bán cầu (φ ≥ 0°), Sao Bắc Cực nằm rất gần Bắc Thiên Cực (xích vĩ thực δ_Polaris ≈ +89.26°, cách cực khoảng 0.74°). Khi coi gần đúng δ_Polaris ≈ +90°, công thức tổng quát h_max = 90° - |φ - δ| cho giá trị <strong>xấp xỉ</strong>:{' '}
              {astroCalc.isPolarisVisible && astroCalc.polarisApproxAltitudeDeg !== null ? (
                <strong className="font-mono text-sky-700">
                  h_Polaris ≈ φ = {astroCalc.polarisApproxAltitudeDeg.toFixed(1)}° (độ cao qua kinh tuyến trên chính xác: {astroCalc.polarisUpperTransitAltitudeDeg?.toFixed(2)}°)
                </strong>
              ) : (
                <strong className="font-mono text-rose-700">
                  Không quan sát được ở Nam bán cầu (φ &lt; 0°)
                </strong>
              )}
              .
            </p>
          </div>
        </div>
      </div>

      {/* Seasonal Daylight & Solar Altitude Chart */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
        <h4 className="text-xs sm:text-sm font-bold text-slate-900">
          Đồ thị Biến thiên Độ dài ban ngày (giờ) và Độ cao Mặt Trời lúc giữa trưa (°) qua 12 tháng trong năm
        </h4>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={seasonalChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                type="monotone"
                dataKey="noonAltitude"
                name="Độ cao Mặt Trời trưa H (°)"
                stroke="#f59e0b"
                strokeWidth={2.5}
              />
              <Line
                type="monotone"
                dataKey="dayHours"
                name="Độ dài ban ngày (giờ)"
                stroke="#0284c7"
                strokeWidth={2.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

// ============================================================================
// TOPIC 10.3: PHYSICS & ENVIRONMENTAL PROTECTION (VẬT LÍ VỚI BẢO VỆ MÔI TRƯỜNG)
// ============================================================================
const PhysicsEnvironmentModule: React.FC = () => {
  const [solarIrradianceWm2, setSolarIrradianceWm2] = useState<number>(850);
  const [pvAreaM2, setPvAreaM2] = useState<number>(40);
  const [pvEfficiencyPercent, setPvEfficiencyPercent] = useState<number>(20);
  const [windSpeedMps, setWindSpeedMps] = useState<number>(8.0);
  const [rotorRadiusM, setRotorRadiusM] = useState<number>(6.0);
  const [wallInsulationThicknessCm, setWallInsulationThicknessCm] = useState<number>(10);
  const [co2ConcentrationPpm, setCo2ConcentrationPpm] = useState<number>(420); // Pre-industrial C0 = 280 ppm

  const handleResetEnv = () => {
    setSolarIrradianceWm2(850);
    setPvAreaM2(40);
    setPvEfficiencyPercent(20);
    setWindSpeedMps(8.0);
    setRotorRadiusM(6.0);
    setWallInsulationThicknessCm(10);
    setCo2ConcentrationPpm(420);
  };

  const envCalc = useMemo(() => {
    // 1. Exact Physical Formula: Solar PV electrical power: P_pv = I * S * η
    const solarPowerKW = (solarIrradianceWm2 * pvAreaM2 * (pvEfficiencyPercent / 100)) / 1000;
    // 2. Exact Physical Formula: Wind Turbine power: P_wind = 0.5 * ρ * A * v^3 * Cp (ρ = 1.225 kg/m³, Cp = 0.40)
    const sweptArea = Math.PI * rotorRadiusM * rotorRadiusM;
    const windPowerKW = (0.5 * 1.225 * sweptArea * Math.pow(windSpeedMps, 3) * 0.4) / 1000;
    const totalCleanPowerKW = solarPowerKW + windPowerKW;

    // 3. Exact Physical Formula: Fourier heat conduction loss: P_cond = k * A * ΔT / d
    const dMeters = Math.max(0.02, wallInsulationThicknessCm / 100);
    const heatLossKW = (0.04 * 120 * 10) / dMeters / 1000;

    // 4. Radiative Forcing of CO2 (Myhre et al., 1998 / IPCC): ΔF = 5.35 * ln(C / C0) (W/m², C0 = 280 ppm)
    const ghForcing = calculateGreenhouseRadiativeForcing({
      co2ConcentrationPpm,
      baselineCo2Ppm: 280,
      climateSensitivityLambda: 0.8,
    });
    const radiativeForcingWm2 = ghForcing.radiativeForcingWm2;
    const estimatedWarmingDegC = ghForcing.illustrativeEquilibriumTempDeltaC;

    // 5. Illustrative daily & 20-year CO2 abatement (assuming 5 peak hours/day and grid factor 0.72 kg CO2/kWh)
    const dailyCleanKWh = totalCleanPowerKW * 5;
    const dailyCo2SavedKg = dailyCleanKWh * 0.72;
    const annualCo2SavedTons = (dailyCo2SavedKg * 365) / 1000;
    const twentyYearCo2SavedTons = annualCo2SavedTons * 20;

    return {
      solarPowerKW,
      windPowerKW,
      totalCleanPowerKW,
      heatLossKW,
      radiativeForcingWm2,
      estimatedWarmingDegC,
      dailyCleanKWh,
      dailyCo2SavedKg,
      annualCo2SavedTons,
      twentyYearCo2SavedTons,
    };
  }, [
    solarIrradianceWm2,
    pvAreaM2,
    pvEfficiencyPercent,
    windSpeedMps,
    rotorRadiusM,
    wallInsulationThicknessCm,
    co2ConcentrationPpm,
  ]);

  const windCurveData = useMemo(() => {
    const sweptArea = Math.PI * rotorRadiusM * rotorRadiusM;
    return [2, 4, 6, 8, 10, 12].map(v => ({
      vLabel: `${v} m/s`,
      windKW: Number(((0.5 * 1.225 * sweptArea * Math.pow(v, 3) * 0.4) / 1000).toFixed(2)),
      solarKW: Number(envCalc.solarPowerKW.toFixed(2)),
    }));
  }, [rotorRadiusM, envCalc.solarPowerKW]);

  const longTermProjectionData = useMemo(() => {
    return [1, 5, 10, 15, 20, 25].map(years => ({
      yearLabel: `${years} năm`,
      cumulativeCo2Tons: Number((envCalc.annualCo2SavedTons * years).toFixed(1)),
    }));
  }, [envCalc.annualCo2SavedTons]);

  return enhanceMathTree(
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-slate-900 rounded-2xl p-5 border border-slate-800 text-white space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Chuyên đề 10.3 • Vật lý Năng lượng Tái tạo, Cân bằng Bức xạ Nhà kính & Cách nhiệt
              </span>
              <h4 className="text-base font-extrabold mt-0.5">
                Tổng công suất sạch: {envCalc.totalCleanPowerKW.toFixed(2)} kW • Giảm phát thải 20 năm:{' '}
                {envCalc.twentyYearCo2SavedTons.toFixed(1)} tấn CO₂
              </h4>
            </div>
            <button
              onClick={handleResetEnv}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
              title="Đặt lại thông số môi trường chuẩn"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div className="text-[10px] font-bold text-amber-400 uppercase">
                1. Pin quang điện Mặt Trời
              </div>
              <div className="text-lg font-mono font-extrabold text-white">
                {envCalc.solarPowerKW.toFixed(2)} kW
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                P_PV = I · S · η ({pvEfficiencyPercent}%)
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div className="text-[10px] font-bold text-sky-400 uppercase">
                2. Tuabin Điện gió (P ∝ v³)
              </div>
              <div className="text-lg font-mono font-extrabold text-white">
                {envCalc.windPowerKW.toFixed(2)} kW
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                P_gió = ½ · C_p · ρ · πR² · v³
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div className="text-[10px] font-bold text-emerald-400 uppercase">
                3. Thất thoát dẫn nhiệt tường
              </div>
              <div className="text-lg font-mono font-extrabold text-white">
                {envCalc.heatLossKW.toFixed(3)} kW
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                Q/t = k · A · ΔT / d
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
              <div className="text-[10px] font-bold text-rose-400 uppercase">
                4. Cưỡng bức bức xạ CO₂ (IPCC)
              </div>
              <div className="text-lg font-mono font-extrabold text-rose-300">
                {envCalc.radiativeForcingWm2 >= 0 ? '+' : ''}
                {envCalc.radiativeForcingWm2.toFixed(2)} W/m²
              </div>
              <div className="text-[10px] text-slate-400 font-mono">
                ΔF = 5.35·ln(C/280) • Ước lượng minh họa ΔT_eq ≈{' '}
                {envCalc.estimatedWarmingDegC >= 0 ? '+' : ''}
                {envCalc.estimatedWarmingDegC.toFixed(2)}°C
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-700/60 text-xs text-emerald-200 space-y-1">
            <div className="font-bold text-emerald-300">
              Phân biệt Công thức Vật lý chuẩn và Ước lượng Cân bằng Minh họa:
            </div>
            <p>
              • <strong>Công thức vật lý & bức xạ chuẩn:</strong> Công suất quang điện <span className="font-mono">P_PV = I·S·η</span> (W, kW), động năng dòng khí qua tuabin <span className="font-mono">P_gió = ½ρAv³C_p</span> (giới hạn Betz lý thuyết 59.3%), định luật dẫn nhiệt Fourier <span className="font-mono">P = kAΔT/d</span>, và công thức cưỡng bức bức xạ logarit của nồng độ CO₂ theo IPCC (Myhre et al., 1998): <span className="font-mono">ΔF = 5.35 × ln(C / C₀)</span> (đơn vị: W/m², với C và C₀ = 280 ppm là nồng độ CO₂ khí quyển).
            </p>
            <p>
              • <strong>Ước lượng nhiệt độ cân bằng minh họa (Illustrative Equilibrium Estimate):</strong> Độ tăng nhiệt độ bề mặt <span className="font-mono">ΔT_eq ≈ λ_climate · ΔF</span> (với hệ số độ nhạy khí hậu minh họa λ_climate ≈ 0.8 K/(W/m²), tương ứng ~3.0°C khi nồng độ CO₂ tăng gấp đôi lên 560 ppm) chỉ là <em>ước lượng cân bằng không thứ nguyên mang tính minh họa sư phạm</em>, không phải dự báo khí hậu chính xác (do chưa xét quán tính nhiệt đại dương, phản hồi mây - băng quyển và các khí nhà kính khác).
            </p>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-600" />
              <h4 className="text-sm font-bold text-slate-900">Thông số Năng lượng & Khí hậu</h4>
            </div>
            <button
              onClick={handleResetEnv}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              title="Đặt lại mặc định"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Cường độ bức xạ Mặt Trời I:</span>
              <span className="font-mono text-amber-700">{solarIrradianceWm2} W/m²</span>
            </div>
            <input
              type="range"
              min={200}
              max={1000}
              step={50}
              value={solarIrradianceWm2}
              onChange={e => setSolarIrradianceWm2(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Diện tích tấm Pin S & Hiệu suất η:</span>
              <span className="font-mono">
                {pvAreaM2} m² / {pvEfficiencyPercent}%
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={pvAreaM2}
                onChange={e => setPvAreaM2(Number(e.target.value))}
                className="accent-amber-600"
              />
              <input
                type="range"
                min={12}
                max={26}
                step={1}
                value={pvEfficiencyPercent}
                onChange={e => setPvEfficiencyPercent(Number(e.target.value))}
                className="accent-amber-600"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Tốc độ gió v (m/s):</span>
              <span className="font-mono text-sky-700">{windSpeedMps.toFixed(1)} m/s</span>
            </div>
            <input
              type="range"
              min={2}
              max={14}
              step={0.5}
              value={windSpeedMps}
              onChange={e => setWindSpeedMps(parseFloat(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Độ dày lớp cách nhiệt tường d:</span>
              <span className="font-mono text-emerald-700">{wallInsulationThicknessCm} cm</span>
            </div>
            <input
              type="range"
              min={2}
              max={25}
              step={1}
              value={wallInsulationThicknessCm}
              onChange={e => setWallInsulationThicknessCm(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700">
              <span>Nồng độ CO₂ khí quyển C (C₀ = 280 ppm):</span>
              <span className="font-mono text-rose-700">{co2ConcentrationPpm} ppm</span>
            </div>
            <input
              type="range"
              min={180}
              max={800}
              step={10}
              value={co2ConcentrationPpm}
              onChange={e => setCo2ConcentrationPpm(Number(e.target.value))}
              className="w-full accent-rose-600"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              <button
                onClick={() => setCo2ConcentrationPpm(280)}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                Tiền CN (280 ppm)
              </button>
              <button
                onClick={() => setCo2ConcentrationPpm(420)}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                Hiện nay (420 ppm)
              </button>
              <button
                onClick={() => setCo2ConcentrationPpm(560)}
                className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                2×C₀ (560 ppm)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Wind Cubic Power vs Solar Chart & Multi-decade CO2 Abatement Projection */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
            Đồ thị 1: Quy luật bậc ba của Công suất Điện gió P_gió ∝ v³ so với Điện mặt trời (kW)
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={windCurveData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="vLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="windKW"
                  name="Công suất Tuabin gió (kW)"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="solarKW"
                  name="Công suất Pin mặt trời (kW)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-xs sm:text-sm font-bold text-slate-900">
            Đồ thị 2: Dự báo Tích lũy Giảm phát thải CO₂ Dài hạn (1 – 25 năm, đơn vị: Tấn CO₂)
          </h4>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={longTermProjectionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="yearLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="cumulativeCo2Tons"
                  name="Tổng lượng CO₂ giảm phát thải tích lũy (Tấn)"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};

export const Grade10SpecializedTopicsView: React.FC<Grade10SpecializedTopicsViewProps> = ({
  topic,
  onBack,
  onOpenExperiment,
}) => {
  const relatedExps = PHYSICS_EXPERIMENTS.filter(e =>
    topic.relatedVerifiedExperimentIds.includes(e.id)
  );

  return enhanceMathTree(
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
              <button
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-sky-600 hover:text-sky-700 font-bold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại Danh mục 9 Chuyên đề học tập</span>
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold">
                Vật lý Lớp {topic.grade} • {topic.code}
              </span>
              <span className="px-2.5 py-0.5 rounded bg-emerald-600 text-white font-bold">
                Đã xác thực • Sẵn sàng học tập
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {topic.code}: {topic.titleVi}
              <span className="text-sm font-medium text-slate-400 ml-2">({topic.titleEn})</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-4xl">{topic.summary}</p>
          </div>

          <div className="flex items-center gap-2">
            {topic.id === 'spec_10_1_physics_careers' && (
              <Compass className="w-8 h-8 text-sky-600" />
            )}
            {topic.id === 'spec_10_2_earth_and_sky' && (
              <Sun className="w-8 h-8 text-amber-500" />
            )}
            {topic.id === 'spec_10_3_physics_environment' && (
              <Leaf className="w-8 h-8 text-emerald-600" />
            )}
          </div>
        </div>

        {/* 3 Textbook Series Alignment Bar */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {topic.textbookMappings.map(tm => {
            const tbMeta = TEXTBOOK_SERIES_LIST.find(t => t.id === tm.textbookSeries);
            return (
              <div
                key={tm.textbookSeries}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                    <span>Sách CĐ {tbMeta?.titleVi}</span>
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                    CT: Tạm thời
                  </span>
                </div>
                <div className="text-slate-600">{tm.lessonTitle}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Module Body */}
      {topic.id === 'spec_10_1_physics_careers' && (
        <PhysicsCareersModule onOpenExperiment={onOpenExperiment} />
      )}
      {topic.id === 'spec_10_2_earth_and_sky' && <EarthAndSkyModule />}
      {topic.id === 'spec_10_3_physics_environment' && <PhysicsEnvironmentModule />}

      {/* Bottom Objectives & Related Experiments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Yêu cầu cần đạt của {topic.code} (Chương trình GDPT 2018):
          </div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {topic.learningObjectives.map((obj, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Thí nghiệm cốt lõi Lớp 10 liên kết trực tiếp:
          </div>
          <div className="flex flex-wrap gap-2">
            {relatedExps.map(rel => (
              <button
                key={rel.id}
                onClick={() => onOpenExperiment(rel.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer"
              >
                <span>
                  Mở #{rel.number}: {rel.titleVi}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  ) as React.ReactElement;
};
