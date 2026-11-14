import {
  calculateLinearMotion,
  calculateInclinedPlane,
  calculateHorizontalProjectile,
  calculateObliqueProjectile,
  calculateNewtonDynamics,
  calculateWaveInterference,
  calculateStandingWave,
  calculateTwoPointCharges,
  calculateElectricFieldSuperposition,
  solveDCCircuit,
  calculateThermalEquilibrium,
  calculateThermalExpansion,
  calculatePhaseChangeState,
  calculateIdealGasState,
  calculateBarMagnetField,
  calculateStraightWireField,
  calculateLoopOrSolenoidField,
} from './physicsEngine';

export interface ReferenceTestRecord {
  id: string;
  domain: string;
  scenario: string;
  inputs: string;
  expected: number | string | boolean;
  actual: number | string | boolean;
  tolerance: number | string;
  passed: boolean;
}

const results: ReferenceTestRecord[] = [];

function checkNumeric(
  id: string,
  domain: string,
  scenario: string,
  inputs: string,
  actual: number,
  expected: number,
  tolerance = 1e-4
) {
  const passed =
    Number.isFinite(actual) &&
    Number.isFinite(expected) &&
    Math.abs(actual - expected) <= tolerance;
  results.push({
    id,
    domain,
    scenario,
    inputs,
    expected: Number(expected.toFixed(6)),
    actual: Number(actual.toFixed(6)),
    tolerance,
    passed,
  });
  if (!passed) {
    throw new Error(
      `[FAIL] ${id} (${scenario}): expected ${expected} ± ${tolerance}, got ${actual}`
    );
  }
}

function checkExact(
  id: string,
  domain: string,
  scenario: string,
  inputs: string,
  actual: string | boolean | number,
  expected: string | boolean | number
) {
  const passed = actual === expected;
  results.push({
    id,
    domain,
    scenario,
    inputs,
    expected,
    actual,
    tolerance: 'EXACT',
    passed,
  });
  if (!passed) {
    throw new Error(
      `[FAIL] ${id} (${scenario}): expected ${String(expected)}, got ${String(actual)}`
    );
  }
}

export function runAllPhysicsReferenceTests(): ReferenceTestRecord[] {
  results.length = 0;

  // =========================================================================
  // 1. LINEAR MOTION (Exp 1)
  // =========================================================================
  // Case 1A: Normal uniform acceleration (x0=2 m, v0=3 m/s, a=4 m/s², t=5 s)
  // Analytical: x = 2 + 3*5 + 0.5*4*25 = 67 m, v = 3 + 4*5 = 23 m/s
  const lm1 = calculateLinearMotion({ x0: 2, v0: 3, a: 4, t: 5 });
  checkNumeric('LM-01', 'Linear Motion', 'Normal accelerated motion x(t)', 'x0=2, v0=3, a=4, t=5', lm1.x, 67, 1e-6);
  checkNumeric('LM-02', 'Linear Motion', 'Normal accelerated motion v(t)', 'x0=2, v0=3, a=4, t=5', lm1.v, 23, 1e-6);

  // Case 1B: Direction reversal (v0=10 m/s, a=-2 m/s², t=8 s)
  // Analytical: t_stop = 5 s, x_turn = 25 m, x(8) = 10*8 - 0.5*2*64 = 16 m
  // Total path s = |25 - 0| + |16 - 25| = 25 + 9 = 34 m (while displacement = 16 m)
  const lm2 = calculateLinearMotion({ x0: 0, v0: 10, a: -2, t: 8 });
  checkNumeric('LM-03', 'Linear Motion', 'Direction reversal displacement Δx', 'x0=0, v0=10, a=-2, t=8', lm2.displacement, 16, 1e-6);
  checkNumeric('LM-04', 'Linear Motion', 'Direction reversal total path s', 'x0=0, v0=10, a=-2, t=8', lm2.distanceTraveled, 34, 1e-6);
  checkNumeric('LM-05', 'Linear Motion', 'Direction reversal turning time t_turn', 'x0=0, v0=10, a=-2, t=8', lm2.turningTime ?? -1, 5, 1e-6);

  // Case 1C: Invalid NaN/Negative time clamping
  const lmInvalid = calculateLinearMotion({ x0: Number.NaN, v0: 5, a: 0, t: -10 });
  checkNumeric('LM-06', 'Linear Motion', 'Invalid NaN x0 & negative t clamping', 'x0=NaN, v0=5, a=0, t=-10', lmInvalid.x, 0, 1e-6);

  // =========================================================================
  // 2. INCLINED PLANE (Exp 2)
  // =========================================================================
  // Case 2A: Static equilibrium on 30° incline (m=2 kg, θ=30°, μs=0.60, μk=0.50, g=10 m/s²)
  // Analytical: P_|| = 2*10*sin(30°) = 10 N, N = 2*10*cos(30°) = 17.320508 N
  // F_ms_max = 0.60 * 17.320508 = 10.392305 N >= 10 N -> Static equilibrium (a=0, F_friction=10 N)
  const incStatic = calculateInclinedPlane({ mass: 2, angleDeg: 30, muStatic: 0.6, muKinetic: 0.5, g: 10, t: 2 });
  checkExact('INC-01', 'Inclined Plane', 'Static equilibrium state when tan(30°)<μs', 'm=2, θ=30°, μs=0.6, μk=0.5, g=10', incStatic.isSliding, false);
  checkNumeric('INC-02', 'Inclined Plane', 'Static friction equals P_parallel (not μs*N)', 'm=2, θ=30°, μs=0.6, μk=0.5, g=10', incStatic.frictionForce, 10, 1e-5);
  checkNumeric('INC-03', 'Inclined Plane', 'Critical angle θ_gh = arctan(0.6)', 'μs=0.6', incStatic.criticalAngleDeg, 30.963757, 1e-4);

  // Case 2B: Sliding down 30° incline (m=2 kg, θ=30°, μs=0.3, μk=0.2, g=10 m/s²)
  // Analytical: a = g*(sin30° - 0.2*cos30°) = 10*(0.5 - 0.17320508) = 3.267949 m/s²
  const incSlide = calculateInclinedPlane({ mass: 2, angleDeg: 30, muStatic: 0.3, muKinetic: 0.2, g: 10, t: 2 });
  checkExact('INC-04', 'Inclined Plane', 'Sliding state when tan(30°)>μs', 'm=2, θ=30°, μs=0.3, μk=0.2, g=10', incSlide.isSliding, true);
  checkNumeric('INC-05', 'Inclined Plane', 'Sliding acceleration a', 'm=2, θ=30°, μs=0.3, μk=0.2, g=10', incSlide.acceleration, 3.267949, 1e-4);

  // =========================================================================
  // 3. HORIZONTAL & OBLIQUE PROJECTILE MOTION (Exp 3 & Exp 4)
  // =========================================================================
  // Case 3A: Horizontal launch from cliff h=45 m, v0=15 m/s, g=10 m/s²
  // Analytical: T = sqrt(2*45/10) = 3 s, L = 15 * 3 = 45 m, v_impact = sqrt(15² + 30²) = 33.541020 m/s
  const hp1 = calculateHorizontalProjectile({ v0: 15, h: 45, g: 10, t: 5 });
  checkNumeric('HP-01', 'Horizontal Projectile', 'Flight time T = √(2h/g)', 'v0=15, h=45, g=10', hp1.flightTime, 3, 1e-6);
  checkNumeric('HP-02', 'Horizontal Projectile', 'Horizontal range L = v0*T (clamped at t=5s > T)', 'v0=15, h=45, g=10, t=5', hp1.x, 45, 1e-6);
  checkNumeric('HP-03', 'Horizontal Projectile', 'Post-impact y=0 ground clamping', 'v0=15, h=45, g=10, t=5', hp1.y, 0, 1e-6);
  checkNumeric('HP-04', 'Horizontal Projectile', 'Impact speed √(v0² + 2gh)', 'v0=15, h=45, g=10', hp1.impactVelocity, 33.54102, 1e-4);

  // Case 3B: Classical 45° oblique launch from ground (v0=20 m/s, angle=45°, h0=0, g=10 m/s²)
  // Analytical: R = v0²*sin(90°)/g = 400/10 = 40 m; H_max = v0²*sin²(45°)/(2g) = 10 m
  const op45 = calculateObliqueProjectile({ v0: 20, angleDeg: 45, h0: 0, g: 10, t: 1.41421356 });
  checkNumeric('OP-01', 'Oblique Projectile', '45° launch horizontal range R', 'v0=20, α=45°, h0=0, g=10', op45.range, 40, 1e-4);
  checkNumeric('OP-02', 'Oblique Projectile', '45° launch max height H_max', 'v0=20, α=45°, h0=0, g=10', op45.maxHeight, 10, 1e-4);

  // Case 3C: Complementary angles 30° and 60° from h0=0 have identical horizontal range
  // Analytical: R = 400 * sin(60°)/10 = 20 * sqrt(3) = 34.641016 m
  const op30 = calculateObliqueProjectile({ v0: 20, angleDeg: 30, h0: 0, g: 10, t: 0 });
  const op60 = calculateObliqueProjectile({ v0: 20, angleDeg: 60, h0: 0, g: 10, t: 0 });
  checkNumeric('OP-03', 'Oblique Projectile', 'Complementary angle 30° range', 'v0=20, α=30°, h0=0, g=10', op30.range, 34.641016, 1e-4);
  checkNumeric('OP-04', 'Oblique Projectile', 'Complementary angle 60° equals 30° range', 'v0=20, α=60°, h0=0, g=10', op60.range, op30.range, 1e-6);

  // =========================================================================
  // 4. NEWTON'S LAWS & HORIZONTAL DYNAMICS (Exp 5)
  // =========================================================================
  // Case 4A: Moving block decelerating under kinetic friction stops at t_stop = -v0/a
  // Block m=2 kg, v0=6 m/s, F=0 N, μ=0.3, g=10 m/s²
  // Analytical: F_ms = 0.3 * 20 = 6 N opposing motion -> a = -3 m/s² -> stops at t_stop = 2 s at x = 6 m. At t=5 s, x remains 6 m and v=0!
  const ndStop = calculateNewtonDynamics({ mass: 2, appliedForce: 0, forceAngleDeg: 0, mu: 0.3, g: 10, v0: 6, t: 5 });
  checkNumeric('ND-01', 'Newton Dynamics', 'Moving block decelerating under friction stops at x=6m', 'm=2, F=0, v0=6, μ=0.3, g=10, t=5', ndStop.positionAtT, 6, 1e-5);
  checkNumeric('ND-02', 'Newton Dynamics', 'Velocity remains 0 after friction stop', 'm=2, F=0, v0=6, μ=0.3, g=10, t=5', ndStop.velocityAtT, 0, 1e-6);

  // Case 4B: Angled pull reducing normal force N = mg - F*sin(θ)
  // m=5 kg, g=10 m/s² (mg=50 N), F=20 N at θ=30° (Fy=10 N, Fx=17.320508 N), μ=0.25
  // Analytical: N = 50 - 10 = 40 N, F_ms = 0.25 * 40 = 10 N, F_net = 17.320508 - 10 = 7.320508 N, a = 1.464102 m/s²
  const ndAngled = calculateNewtonDynamics({ mass: 5, appliedForce: 20, forceAngleDeg: 30, mu: 0.25, g: 10, v0: 0, t: 2 });
  checkNumeric('ND-03', 'Newton Dynamics', 'Normal force reduced by upward pull N = mg - F·sinθ', 'm=5, F=20, θ=30°, g=10', ndAngled.normalForce, 40, 1e-5);
  checkNumeric('ND-04', 'Newton Dynamics', 'Horizontal acceleration with angled pull', 'm=5, F=20, θ=30°, μ=0.25, g=10', ndAngled.acceleration, 1.464102, 1e-4);

  // Case 4C: Newton's 3rd Law action-reaction pair (m_A=2 kg, m_B=5 kg, F=20 N)
  const ndLaw3 = calculateNewtonDynamics({ mass: 2, secondMass: 5, appliedForce: 20, forceAngleDeg: 0, mu: 0, g: 9.8, v0: 0, t: 1 });
  checkNumeric('ND-05', 'Newton Dynamics', 'Law 3 action-reaction acceleration ratio |a_A|/|a_B| = m_B/m_A', 'mA=2, mB=5, F=20', Math.abs(ndLaw3.accelerationA_Law3 / ndLaw3.accelerationB_Law3), 2.5, 1e-6);

  // =========================================================================
  // 5. WAVES: INTERFERENCE & STANDING WAVES (Exp 6 & Exp 7)
  // =========================================================================
  // Case 5A: Antinodal line count strictly between S1 and S2 when d is an exact multiple of λ
  // d=6 cm, f=5 Hz, v=10 cm/s -> λ = 2 cm -> -6 < 2k < 6 -> k ∈ {-2, -1, 0, 1, 2} -> 5 lines
  const wiMax = calculateWaveInterference({
    sourceDistance: 6,
    frequency: 5,
    waveSpeed: 10,
    amplitude: 3,
    pointX: 0,
    pointY: 4,
    t: 0,
  });
  checkExact('WV-01', 'Waves', 'Antinodal line count strictly between S1 and S2 (d=6, λ=2)', 'd=6cm, λ=2cm', wiMax.totalAntinodalLines, 5);
  checkNumeric('WV-02', 'Waves', 'Central perpendicular bisector (x=0) constructive amplitude = 2A', 'A=3cm, x=0, y=4', wiMax.resultingAmplitude, 6, 1e-6);

  // Case 5B: Destructive interference on S1S2 segment at x=0.5 cm (d=4 cm, λ=2 cm -> d1=2.5, d2=1.5 -> Δd = -1.0 cm = -0.5λ)
  const wiMin = calculateWaveInterference({
    sourceDistance: 4,
    frequency: 5,
    waveSpeed: 10,
    amplitude: 3,
    pointX: 0.5,
    pointY: 0,
    t: 0.15,
  });
  checkExact('WV-03', 'Waves', 'Destructive interference classification at |Δd| = 0.5λ', 'd=4cm, λ=2cm, M=(0.5,0)', wiMin.interferenceType, 'destructive');
  checkNumeric('WV-04', 'Waves', 'Destructive interference resultant amplitude = 0', 'd=4cm, λ=2cm, M=(0.5,0)', wiMin.resultingAmplitude, 0, 1e-5);

  // Case 5C: Standing wave on a string (L=1.2 m, T=57.6 N, μ=0.001 kg/m -> v = sqrt(57600) = 240 m/s, n=3)
  // Analytical: λ = 2L/3 = 0.8 m, f_1 = 240/2.4 = 100 Hz, f_3 = 300 Hz, nodes = 4, antinodes = 3
  const swFixed = calculateStandingWave({ length: 1.2, tension: 57.6, linearMassDensity: 0.001, harmonic: 3 });
  checkNumeric('WV-05', 'Waves', 'Standing wave speed v = √(T/μ)', 'T=57.6N, μ=0.001kg/m', swFixed.waveSpeed, 240, 1e-5);
  checkNumeric('WV-06', 'Waves', 'Standing wave n=3 harmonic frequency f_3', 'L=1.2m, v=240m/s, n=3', swFixed.frequency, 300, 1e-5);
  checkExact('WV-07', 'Waves', 'Standing wave n=3 node count = n+1', 'L=1.2m, n=3', swFixed.nodesCount, 4);

  // =========================================================================
  // 6. ELECTROSTATICS: COULOMB'S LAW & ELECTRIC FIELD (Exp 8 & Exp 9)
  // =========================================================================
  // Case 6A: Coulomb's Law (q1=+4 μC, q2=-6 μC, r=0.3 m, ε=2, k=9e9)
  // Analytical: F = 9e9 * 24e-12 / (2 * 0.09) = 0.216 / 0.18 = 1.20 N (attractive)
  const coul = calculateTwoPointCharges({ q1MicroC: 4, q2MicroC: -6, distanceMeters: 0.3, dielectricEpsilon: 2 });
  checkNumeric('EL-01', 'Electrostatics', 'Coulomb force in dielectric ε=2', 'q1=4μC, q2=-6μC, r=0.3m, ε=2', coul.coulombForce, 1.2, 1e-5);
  checkExact('EL-02', 'Electrostatics', 'Opposite charges are attractive', 'q1=+4μC, q2=-6μC', coul.interactionType, 'attractive');

  // Case 6B: Electric field midpoint of an electric dipole (q1=+2 μC at (-1,0), q2=-2 μC at (+1,0), probe=(0,0), k=9e9)
  // Analytical: E1x = +9e9*2e-6/1² = +18000 V/m, E2x = +18000 V/m -> Ex = 36000 V/m, V = 0 V
  const dip = calculateElectricFieldSuperposition(
    [
      { id: '1', qMicroC: 2, x: -1, y: 0 },
      { id: '2', qMicroC: -2, x: 1, y: 0 },
    ],
    0,
    0,
    -1,
    1
  );
  checkNumeric('EL-03', 'Electrostatics', 'Dipole midpoint electric field Ex', 'q1=+2μC(-1,0), q2=-2μC(1,0)', dip.Ex, 36000, 1e-3);
  checkNumeric('EL-04', 'Electrostatics', 'Dipole midpoint potential V = 0 V', 'q1=+2μC(-1,0), q2=-2μC(1,0)', dip.potentialV, 0, 1e-6);
  checkNumeric('EL-05', 'Electrostatics', 'Negative test charge q_test=-1μC force Fx points opposite Ex', 'q_test=-1μC', dip.Fx, -0.036, 1e-5);

  // =========================================================================
  // 7. DC CIRCUITS (Exp 10)
  // =========================================================================
  // Case 7A: Mixed circuit E=12 V, r=1 Ω, R1=3 Ω in series with (R2=4 Ω || R3=12 Ω)
  // Analytical: R23 = (4*12)/(4+12) = 3 Ω -> R_eq = 3 + 3 = 6 Ω -> I_main = 12 / (6 + 1) = 12/7 A = 1.714286 A
  // U_AB = 12 - 12/7 = 72/7 = 10.285714 V
  const dcMixed = solveDCCircuit({
    topology: 'mixed',
    sourceVoltage: 12,
    internalResistance: 1,
    mainSwitchClosed: true,
    components: [
      { id: 'R1', label: 'R1', type: 'resistor', resistance: 3 },
      { id: 'R2', label: 'R2', type: 'resistor', resistance: 4 },
      { id: 'R3', label: 'R3', type: 'resistor', resistance: 12 },
    ],
  });
  checkNumeric('DC-01', 'DC Circuits', 'Mixed topology R_eq = R1 + (R2||R3)', 'R1=3Ω, R2=4Ω, R3=12Ω', dcMixed.equivalentResistance, 6, 1e-6);
  checkNumeric('DC-02', 'DC Circuits', 'Mixed topology total current I = E/(R_eq+r)', 'E=12V, r=1Ω, Req=6Ω', dcMixed.totalCurrent, 12 / 7, 1e-5);
  checkNumeric(
    'DC-03',
    'DC Circuits',
    'KCL check: I(R1) = I(R2) + I(R3)',
    'I1 vs I2+I3',
    dcMixed.componentReadings[1].current + dcMixed.componentReadings[2].current,
    dcMixed.totalCurrent,
    1e-6
  );
  checkNumeric(
    'DC-04',
    'DC Circuits',
    'KVL check: U_AB = U(R1) + U(R2||R3)',
    'U1 + U2 vs U_AB',
    dcMixed.componentReadings[0].voltage + dcMixed.componentReadings[1].voltage,
    dcMixed.terminalVoltage,
    1e-6
  );

  // Case 7B: Open switch circuit yields I = 0 A and U_terminal = E
  const dcOpen = solveDCCircuit({
    topology: 'series',
    sourceVoltage: 24,
    internalResistance: 2,
    mainSwitchClosed: false,
    components: [{ id: 'R1', label: 'R1', type: 'resistor', resistance: 10 }],
  });
  checkNumeric('DC-05', 'DC Circuits', 'Open main switch current = 0 A', 'E=24V, switch=open', dcOpen.totalCurrent, 0, 1e-9);
  checkNumeric('DC-06', 'DC Circuits', 'Open main switch terminal voltage = E', 'E=24V, switch=open', dcOpen.terminalVoltage, 24, 1e-6);

  // =========================================================================
  // 8. THERMAL PHYSICS & IDEAL GASES (Exp 11 – Exp 17)
  // =========================================================================
  // Case 8A: Calorimetry thermal equilibrium (m1=0.5 kg Cu c1=380 at 100°C + m2=1.0 kg H2O c2=4180 at 20°C)
  // Analytical: C1=190, C2=4180 -> T_cb = (19000 + 83600) / 4370 = 102600 / 4370 = 23.478261 °C
  const cal = calculateThermalEquilibrium({ m1: 0.5, c1: 380, T1: 100, m2: 1.0, c2: 4180, T2: 20, t: 0 });
  checkNumeric('TH-01', 'Thermal Physics', 'Calorimetry equilibrium temperature T_cb', '0.5kg Cu(100°C) + 1kg H2O(20°C)', cal.equilibriumTemp, 23.478261, 1e-4);

  // Case 8B: Linear thermal expansion of Aluminum (L0=2 m, T0=20°C, T=120°C, α=23e-6 K^-1)
  // Analytical: ΔL = 23e-6 * 2 * 100 = 0.0046 m = 4.6 mm
  const expAl = calculateThermalExpansion({ L0: 2, T0: 20, TFinal: 120, alpha: 23e-6 });
  checkNumeric('TH-02', 'Thermal Physics', 'Linear thermal expansion ΔL (mm)', 'L0=2m, ΔT=100K, α=23e-6', expAl.deltaLMillimeters, 4.6, 1e-6);

  // Case 8C: Water 1 kg from -20°C: ice warming ends at Q1 = 42 kJ, melting plateau [42, 376] kJ
  // At P=1000 W, t=200 s -> Q = 200 kJ -> T = 0°C, phase = 'melting'
  const thWater = calculatePhaseChangeState({ substanceId: 'water', massKg: 1, powerWatts: 1000, timeSeconds: 200, mode: 'heating' });
  checkNumeric('TH-03', 'Thermal Physics', 'Water melting plateau stays at 0°C at Q=200 kJ', 'm=1kg, Water, Q=200kJ', thWater.currentTempC, 0, 1e-6);
  checkExact('TH-04', 'Thermal Physics', 'Water phase at Q=200 kJ is melting', 'm=1kg, Water, Q=200kJ', thWater.phase, 'melting');

  // Case 8D: Ethanol 1 kg boiling plateau at 78°C
  // Ethanol T0=-135°C, T_melt=-114°C (q1=25.2 kJ), q2=108 kJ (sum=133.2 kJ),
  // q3 = 2440 * 192 = 468.48 kJ (sum=601.68 kJ), boiling plateau [601.68, 1447.68] kJ at 78°C
  const thEthanol = calculatePhaseChangeState({ substanceId: 'ethanol', massKg: 1, powerWatts: 1000, timeSeconds: 900, mode: 'heating' });
  checkNumeric('TH-05', 'Thermal Physics', 'Ethanol boiling plateau stays at 78°C at Q=900 kJ', 'm=1kg, Ethanol, Q=900kJ', thEthanol.currentTempC, 78, 1e-5);
  checkExact('TH-06', 'Thermal Physics', 'Ethanol phase at Q=900 kJ is boiling', 'm=1kg, Ethanol, Q=900kJ', thEthanol.phase, 'boiling');

  // Case 8E: Ideal Gas Law PV = nRT at STP (n=1 mol, T=273.15 K, V=22.414 L)
  // Analytical: P = (1 * 8.314462618 * 273.15) / 22.414 = 101.324998 kPa = 1.000000 atm
  const gasSTP = calculateIdealGasState({ solveFor: 'P', n_mol: 1, T_K: 273.15, V_L: 22.414, molarMassKgPerMol: 0.028 });
  checkNumeric('IG-01', 'Ideal Gases', 'Ideal gas pressure at STP (1 mol, 273.15 K, 22.414 L)', 'n=1, T=273.15K, V=22.414L', gasSTP.P_atm, 1.0, 1e-4);
  // N2 RMS speed at 273.15 K: v_rms = sqrt(3 * 8.314462618 * 273.15 / 0.028) = 493.30 m/s
  checkNumeric('IG-02', 'Ideal Gases', 'Nitrogen (M=0.028 kg/mol) v_rms at 273.15 K', 'T=273.15K, M=0.028kg/mol', gasSTP.vRms, 493.3, 0.1);

  // =========================================================================
  // 9. MAGNETISM (Exp 18 – Exp 20)
  // =========================================================================
  // Case 9A: Bar magnet internal field points South -> North (+x) while external equatorial field points North -> South (-x)
  const magInside = calculateBarMagnetField({ magnetX: 0, magnetY: 0, magnetAngleRad: 0, dipoleMoment: 5, halfLength: 0.1, probeX: 0, probeY: 0 });
  const magEquat = calculateBarMagnetField({ magnetX: 0, magnetY: 0, magnetAngleRad: 0, dipoleMoment: 5, halfLength: 0.1, probeX: 0, probeY: 0.2 });
  checkExact('MG-01', 'Magnetism', 'Bar magnet internal point detection', 'probe=(0,0)', magInside.isInsideMagnet, true);
  checkExact('MG-02', 'Magnetism', 'Internal B_x > 0 (S -> N) while equatorial external B_x < 0 (N -> S)', 'inside vs equatorial', magInside.Bx > 0 && magEquat.Bx < 0, true);

  // Case 9B: Straight wire B = 2e-7 * I / r (I=10 A, r=0.05 m -> B = 4e-5 T = 40 μT)
  const wire = calculateStraightWireField({ currentAmps: 10, directionOutOfPage: true, distanceMeters: 0.05 });
  checkNumeric('MG-03', 'Magnetism', 'Straight wire magnetic field B (μT)', 'I=10A, r=0.05m', wire.B_microTesla, 40, 1e-5);

  // Case 9C: Circular loop on-axis vs center field (N=100, I=2 A, R=0.10 m)
  // At center x=0: B(0) = μ0*N*I/(2R) = 4π*1e-7 * 200 / 0.20 = 1.256637 mT
  // At x=R=0.10 m: B(R) = B(0) / 2^(1.5) = 1.256637 / 2.828427 = 0.444288 mT
  const loopCenter = calculateLoopOrSolenoidField({ mode: 'circular_loop', currentAmps: 2, turnsN: 100, radiusMeters: 0.1, axialX: 0 });
  const loopAtR = calculateLoopOrSolenoidField({ mode: 'circular_loop', currentAmps: 2, turnsN: 100, radiusMeters: 0.1, axialX: 0.1 });
  checkNumeric('MG-04', 'Magnetism', 'Circular loop center magnetic field B(0) (mT)', 'N=100, I=2A, R=0.1m, x=0', loopCenter.B_milliTesla, 1.256637, 1e-4);
  checkNumeric('MG-05', 'Magnetism', 'Circular loop axial field at x=R equals B(0)/2^(3/2)', 'N=100, I=2A, R=0.1m, x=0.1m', loopAtR.B_axialMilliTesla, 0.444288, 1e-4);

  return results;
}

if (typeof process !== 'undefined' && process.argv?.[1]?.includes('physicsEngine.test')) {
  const records = runAllPhysicsReferenceTests();
  console.log(`ALL ${records.length} REFERENCE PHYSICS TESTS PASSED.`);
  for (const r of records) {
    console.log(
      `${r.id} | ${r.domain} | ${r.scenario} | Inputs: [${r.inputs}] | Expected: ${r.expected} | Actual: ${r.actual} | Tol: ${r.tolerance} | ${r.passed ? 'PASS' : 'FAIL'}`
    );
  }
}
